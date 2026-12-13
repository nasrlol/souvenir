import { setupArchive } from "./shutter-photos.js";

// The site coordinates identify the station area. No historical photograph
// has a surveyed camera pose, so framing remains under the visitor's control.
const sessions = new WeakMap();

export function close(root) {
    sessions.get(root)?.();
    sessions.delete(root);
}

export function open(root, latitude, longitude) {
    close(root);
    const el = selector => root.querySelector(selector);
    const frame = el(".sh-frame"), video = el("video"), photo = el(".sh-past img");
    const past = el(".sh-past");
    const split = el(".sh-split"), range = el(".sh-split input"), zoom = el(".sh-align input");
    const message = el(".sh-message"), camera = el(".sh-camera"), freeze = el(".sh-freeze");
    const gps = el(".sh-gps"), direction = el(".sh-direction");
    const choose = el(".sh-choose"), file = el(".sh-file");
    const thenTag = el(".sh-then"), nowTag = el(".sh-now");
    const french = root.lang === "fr";
    const t = (en, fr) => french ? fr : en;
    const intro = message.textContent;
    const cameraLabel = camera.textContent, gpsLabel = gps.textContent;
    const liveLabel = nowTag.textContent, freezeLabel = freeze.textContent;
    const events = new AbortController();
    const on = (target, type, fn) => target.addEventListener(type, fn, {signal:events.signal});
    const selected = el(".sh-selected"), original = el(".sh-original");
    const baseLabel = thenTag.textContent, sliderLabel = range.getAttribute("aria-label");
    const zoomLabel = zoom.getAttribute("aria-label");
    let originalPhoto, localImage, sharedYear;
    const add = el(".sh-add"), addLabel = add.textContent;
    on(root, "cancel", e => {
        e.preventDefault();
        el("header button").click();
    });
    let stream, drag, geo, watch, heading, fix, still, noticeTimer, opening = false;
    let x = 0, y = 0, request = 0, gpsSession = 0;
    const clamp = (n, limit) => Math.max(-limit, Math.min(n, limit));
    function reveal() {
        // The prototype places today's view on the left. The slider value is
        // the exposed postcard percentage, increasing from right to left.
        root.style.setProperty("--split",(100 - range.valueAsNumber) + "%");
        range.setAttribute("aria-valuetext", range.value + t("% of the past view", " % de la vue du passé"));
        thenTag.hidden = range.valueAsNumber < (french ? 47 : 36);
        nowTag.hidden = range.valueAsNumber > (french ? 69 : 76);
        if (past.inert !== (range.valueAsNumber === 0)) past.inert = range.valueAsNumber === 0;
    }
    function align() {
        const scale = zoom.valueAsNumber / 100;
        const zoomText = zoom.value + "%";
        if (zoom.getAttribute("aria-valuetext") !== zoomText) zoom.setAttribute("aria-valuetext", zoomText);
        const width = frame.clientWidth, height = frame.clientHeight;
        if (!width || !height || !photo.naturalWidth) return;
        const fit = (split.hidden ? Math.min : Math.max)(width / photo.naturalWidth, height / photo.naturalHeight);
        const dx = fit * photo.naturalWidth - width, dy = fit * photo.naturalHeight - height;
        // object-fit clips a wide postcard within a narrow phone. Use
        // object-position for the crop and transform for additional zoom.
        const maxX = width * (scale - 1) / 2, maxY = height * (scale - 1) / 2;
        const tabIndex = scale > 1 || dx > .01 || dy > .01 ? 0 : -1;
        if (past.tabIndex !== tabIndex) past.tabIndex = tabIndex;
        if (x == null) x = width * .24 - (width + dx) * (Number(photo.dataset.focus) / 100 - .5);
        x = clamp(x, Math.max(0, maxX + dx * scale / 2));
        y = clamp(y, Math.max(0, maxY + dy * scale / 2));
        const tx = clamp(x, maxX), ty = clamp(y, maxY);
        const left = dx > .01 ? 50 - (x - tx) * 100 / (scale * dx) : 50;
        const top = dy > .01 ? 50 - (y - ty) * 100 / (scale * dy) : 50;
        photo.style.objectPosition = left + "% " + top + "%";
        photo.style.transform = "translate(" + tx + "px," + ty + "px) scale(" + scale + ")";
    }
    function reset() {
        zoom.value = 100;
        range.value = 50;
        x = split.hidden ? 0 : null;
        y = 0;
        reveal();
        align();
    }
    on(el(".sh-reset"), "click", reset);
    on(range, "input", reveal);
    on(zoom, "input", align);
    // A different postcard needs its own crop. Keep the camera, freeze state
    // and divider in place so the visitor can line up a second viewpoint.
    on(photo, "load", () => {
        zoom.value = 100;
        x = split.hidden ? 0 : null;
        y = 0;
        align();
    });
    on(past, "keydown", e => {
        const step = e.shiftKey ? 40 : 10;
        switch (e.key) {
            case "ArrowLeft": x -= step; break;
            case "ArrowRight": x += step; break;
            case "ArrowUp": y -= step; break;
            case "ArrowDown": y += step; break;
            default: return;
        }
        e.preventDefault();
        align();
    });
    const resize = new ResizeObserver(align);
    resize.observe(frame);
    on(frame, "pointerdown", e => {
        if (!e.isPrimary || e.button !== 0) return;
        e.preventDefault();
        const sliding = !split.hidden && (split.contains(e.target) || e.target === video);
        if (sliding) range.focus({preventScroll:true});
        drag = { id:e.pointerId, sliding, mx:e.clientX, my:e.clientY, x, y, width:frame.clientWidth, value:range.valueAsNumber };
        frame.setPointerCapture(e.pointerId);
    });
    on(frame, "pointermove", e => {
        if (drag?.id !== e.pointerId) return;
        if (drag.sliding) {
            range.value = drag.value - (e.clientX - drag.mx) * 100 / drag.width;
            reveal();
        } else {
            x = drag.x + e.clientX - drag.mx;
            y = drag.y + e.clientY - drag.my;
            align();
        }
    });
    on(frame, "lostpointercapture", () => { drag = null; });

    function stopCamera() {
        request++;
        stream?.getTracks().forEach(track => track.stop());
        stream = video.srcObject = null;
        if (still) {
            if (still.startsWith("blob:")) URL.revokeObjectURL(still);
            video.removeAttribute("poster");
            still = null;
        }
        localImage = sharedYear = null;
        add.textContent = addLabel;
        frame.classList.remove("sh-live");
        split.hidden = freeze.hidden = el(".sh-tags").hidden = true;
        opening = false;
        choose.hidden = false;
        camera.textContent = cameraLabel;
        message.textContent = intro;
        reset();
    }
    function compare() {
        frame.classList.add("sh-live");
        split.hidden = el(".sh-tags").hidden = false;
        choose.hidden = true;
        freeze.hidden = !stream;
        camera.textContent = stream ? t("Stop camera", "Arrêter") : t("Remove photo", "Retirer la photo");
        opening = false;
        freeze.textContent = freezeLabel;
        nowTag.textContent = stream ? liveLabel : sharedYear || "Photo";
        add.textContent = stream ? t("Share this view", "Partager cette vue")
            : localImage ? t("Share this photo", "Partager la photo") : addLabel;
        message.textContent = t("Slide the red handle to compare. Drag the image to line it up.",
            "Glissez le curseur rouge pour comparer. Déplacez l’image pour l’aligner.");
        reset();
        range.focus({preventScroll:true});
    }
    // A user-selected still works on devices without camera API support. The
    // object URL remains local and is released on close, page hide or removal.
    on(choose, "click", () => file.click());
    on(file, "change", async () => {
        const image = file.files[0];
        file.value = "";
        if (!image) return;
        await useStill(URL.createObjectURL(image));
    });
    async function useStill(src, year) {
        stopCamera();
        const id = request;
        still = src;
        const preview = new Image();
        preview.src = still;
        try {
            await preview.decode();
            if (id !== request) return;
            if (year) sharedYear = year;
            else localImage = preview;
            video.poster = still;
            compare();
        } catch {
            if (id !== request) return;
            stopCamera();
            message.textContent = t("This image could not be opened. Try another photo.",
                "Impossible d’ouvrir cette image. Essayez une autre photo.");
        }
    }

    // Either side can show a contribution. Keep the existing zoom, slider and
    // camera session when replacing only the historical side.
    function setReference(item) {
        if (item) {
            originalPhoto ??= {src:photo.src, focus:photo.dataset.focus, alt:photo.alt};
            const label = item.year + " · " + (item.caption || t("Community photo", "Photo partagée"));
            el(".sh-selected span").textContent = label;
            photo.alt = label;
            photo.dataset.focus = "50";
            photo.src = item.src;
        } else {
            photo.alt = originalPhoto.alt;
            photo.dataset.focus = originalPhoto.focus;
            photo.src = originalPhoto.src;
            originalPhoto = null;
        }
        original.hidden = !!item;
        selected.hidden = !item;
        thenTag.textContent = item ? item.year : baseLabel;
        range.setAttribute("aria-label", item ? t("Reveal photo", "Révéler la photo") : sliderLabel);
        zoom.setAttribute("aria-label", item ? t("Photo zoom", "Zoom sur la photo") : zoomLabel);
        reset();
    }
    on(el(".sh-selected button"), "click", () => { setReference(null); add.focus(); });
    setupArchive(root, events.signal, t, () => stream ? video : localImage,
        setReference, item => useStill(item.src, item.year));
    on(camera, "click", async () => {
        if (opening || stream || still) return stopCamera();
        if (!navigator.mediaDevices?.getUserMedia) {
            message.textContent = window.isSecureContext
                ? t("Camera unavailable. Choose a photo to compare with the postcard.",
                    "Caméra indisponible. Choisissez une photo à comparer avec la carte.")
                : t("Camera access needs HTTPS or localhost. Choose a photo instead.",
                    "La caméra nécessite HTTPS ou localhost. Choisissez une photo.");
            return;
        }
        const id = ++request;
        opening = true;
        camera.textContent = t("Cancel", "Annuler");
        message.textContent = t("Waiting for camera access…", "En attente de l’accès à la caméra…");
        try {
            const feed = await navigator.mediaDevices.getUserMedia({
                video:{ facingMode:{ideal:"environment"} }, audio:false
            });
            if (id !== request) {
                feed.getTracks().forEach(track => track.stop());
                return;
            }
            stream = video.srcObject = feed;
            on(feed.getVideoTracks()[0], "ended", () => {
                if (id !== request) return;
                stopCamera();
                message.textContent = t("Camera disconnected. Open it again or choose a photo.",
                    "Caméra déconnectée. Rouvrez-la ou choisissez une photo.");
                camera.focus({preventScroll:true});
            });
            await video.play();
            if (id !== request) return;
            compare();
        } catch (error) {
            if (id !== request) return;
            stopCamera();
            message.textContent = error.name === "NotAllowedError"
                ? t("Camera blocked. Allow access in settings or choose a photo to compare.",
                    "Caméra bloquée. Autorisez l’accès dans les réglages ou choisissez une photo.")
                : t("Camera unavailable. Close other camera apps or choose a photo.",
                    "Caméra indisponible. Fermez les autres applications photo ou choisissez une image.");
        }
    });
    on(freeze, "click", async () => {
        if (!stream) return;
        const id = request;
        if (video.paused) {
            try { await video.play(); } catch {
                if (id === request) stopCamera();
                return;
            }
        } else video.pause();
        if (id !== request) return;
        freeze.textContent = video.paused ? t("Resume", "Reprendre") : freezeLabel;
        nowTag.textContent = video.paused ? t("Still", "Pause") : liveLabel;
    });

    // Calculate distance and initial bearing once per GPS fix. Orientation
    // events are much more frequent and only need to update the turn angle.
    function destination(coords) {
        const rad = Math.PI / 180;
        const here = coords.latitude * rad, there = latitude * rad;
        const delta = (longitude - coords.longitude) * rad;
        const east = Math.cos(there) * Math.sin(delta);
        const north = Math.cos(here) * Math.sin(there) - Math.sin(here) * Math.cos(there) * Math.cos(delta);
        const dot = Math.sin(here) * Math.sin(there) + Math.cos(here) * Math.cos(there) * Math.cos(delta);
        const d = 6371000 * Math.atan2(Math.hypot(east, north), dot);
        const distance = d >= 1000 ? (d/1000).toFixed(1).replace(".",t(".",",")) + " km" : Math.round(d) + " m";
        const bearing = (Math.atan2(east, north) * 180/Math.PI + 360) % 360;
        const compass = ["N","NE","E","SE","S","SW","W","NW"][Math.round(bearing/45)%8].replace("W",t("W","O"));
        return { d, distance, bearing, compass, accuracy:coords.accuracy };
    }
    function guide() {
        if (!fix) return;
        const {d, distance, bearing, compass, accuracy} = fix;
        let note = distance + " " + compass + t(" · station area", " · environs de la gare");
        if (accuracy > 150 || (d < accuracy && accuracy > 45)) note = t("GPS too imprecise for alignment", "GPS trop imprécis pour le cadrage");
        else if (d <= 50) note = t("Near the station · align by eye", "Près de la gare · ajustez à l’œil");
        else if (heading != null) {
            const turn = (bearing - heading + 540) % 360 - 180;
            note = distance + " · " + (Math.abs(turn) < 15 ? t("Facing station area", "Face à la gare") :
                (turn > 0 ? t("Turn right ", "À droite de ") : t("Turn left ", "À gauche de ")) + Math.round(Math.abs(turn)) + "°");
        }
        if (direction.textContent !== note) direction.textContent = note;
    }
    function orientation(e) {
        if (!fix || fix.d <= 50 || fix.accuracy > 150) return;
        if (Number.isFinite(e.webkitCompassHeading) && e.webkitCompassHeading >= 0) heading = e.webkitCompassHeading;
        else if (e.absolute && [e.alpha,e.beta,e.gamma].every(Number.isFinite)) {
            // Rear camera direction projected onto the local horizontal plane.
            const [a,b,g] = [e.alpha,e.beta,e.gamma].map(n => n * Math.PI / 180);
            const east = -Math.cos(a)*Math.sin(g) - Math.sin(a)*Math.sin(b)*Math.cos(g);
            const north = -Math.sin(a)*Math.sin(g) + Math.cos(a)*Math.sin(b)*Math.cos(g);
            heading = Math.hypot(east,north) > .25 ? (Math.atan2(east,north)*180/Math.PI+360)%360 : null;
        } else return;
        guide();
    }
    function stopGps(reason = "") {
        gpsSession++;
        clearTimeout(noticeTimer);
        if (watch != null) geo.clearWatch(watch);
        watch = fix = heading = null;
        window.removeEventListener("deviceorientationabsolute",orientation);
        window.removeEventListener("deviceorientation",orientation);
        gps.setAttribute("aria-pressed","false");
        gps.textContent = gpsLabel;
        direction.textContent = reason;
        direction.hidden = !reason;
        if (reason) noticeTimer = setTimeout(() => {
            direction.hidden = true;
            direction.textContent = "";
        }, 6000);
    }
    on(gps, "click", () => {
        if (watch != null) return stopGps();
        const unavailable = t("Location unavailable · align by eye", "Position inconnue · ajustez à l’œil");
        try { geo = window.souvenirGPS ?? navigator.geolocation; }
        catch { return stopGps(unavailable); }
        if (!geo) return stopGps(unavailable);
        const id = ++gpsSession;
        clearTimeout(noticeTimer);
        gps.textContent = t("Stop GPS", "Couper le GPS");
        gps.setAttribute("aria-pressed","true");
        direction.hidden = false;
        direction.textContent = t("Locating station…", "Recherche de la gare…");
        try {
            const handle = geo.watchPosition(position => {
                if (id !== gpsSession) return;
                fix = destination(position.coords);
                guide();
            }, error => {
                if (id !== gpsSession) return;
                stopGps(error?.code === 1 ? t("Location blocked · align by eye", "GPS bloqué · ajustez à l’œil") : unavailable);
            }, {enableHighAccuracy:true,maximumAge:5000,timeout:15000});
            if (id !== gpsSession) return geo.clearWatch(handle);
            watch = handle;
        } catch { return stopGps(unavailable); }
        try {
            const orientationApi = window.DeviceOrientationEvent;
            if (orientationApi?.requestPermission) {
                orientationApi.requestPermission().then(result => {
                    if (id === gpsSession && result === "granted") on(window,"deviceorientation",orientation);
                }).catch(() => {});
            } else {
                on(window,"deviceorientationabsolute",orientation);
                on(window,"deviceorientation",orientation);
            }
        } catch { /* The GPS bearing still works without compass access. */ }
    });
    const pause = () => { stopGps(); stopCamera(); };
    on(document,"visibilitychange",() => { if (document.hidden) pause(); });
    on(window,"pagehide",pause);
    on(root,"close",() => {
        if (root.open) return;
        pause();
        el("header button").click();
    });
    // Navigation can remove the element before .NET can send its reference
    // back for disposal. Stop the sensors even when that reference is gone.
    const removal = new MutationObserver(() => {
        if (!root.isConnected) close(root);
    });
    for (let node = root.parentElement; node; node = node.parentElement)
        removal.observe(node, {childList:true});
    sessions.set(root, () => {
        events.abort();
        removal.disconnect();
        resize.disconnect();
        pause();
        if (root.open) root.close();
    });
    root.showModal();
}
