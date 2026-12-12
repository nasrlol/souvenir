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
    const frame = el(".sh-frame"), video = el("video"), photo = el("img");
    const split = el(".sh-split"), range = el(".sh-split input"), zoom = el(".sh-align input");
    const message = el(".sh-message"), camera = el(".sh-camera"), freeze = el(".sh-freeze");
    const gps = el(".sh-gps"), direction = el(".sh-direction");
    const choose = el(".sh-choose"), file = el(".sh-file");
    const thenTag = el(".sh-tags span"), nowTag = el(".sh-now");
    const events = new AbortController();
    const on = (target, type, fn) => target.addEventListener(type, fn, {signal:events.signal});
    const geo = window.souvenirGPS ?? navigator.geolocation;
    let stream, drag, watch, heading, fix, still;
    let x = 0, y = 0, request = 0, gpsSession = 0;
    // Keep each station's gable visible on the postcard side of a portrait phone.
    const gable = photo.src.includes("ellezelles-") ? .79 : photo.src.includes("flobecq-") ? .55 : .45;
    const clamp = (n, limit) => Math.max(-limit, Math.min(n, limit));
    function reveal() {
        root.style.setProperty("--split",range.value + "%");
        range.setAttribute("aria-valuetext", range.value + "% postcard");
        thenTag.hidden = range.valueAsNumber < 27;
        nowTag.hidden = range.valueAsNumber > 78;
    }
    function align() {
        const scale = zoom.valueAsNumber / 100;
        const width = frame.clientWidth, height = frame.clientHeight;
        if (!width || !height || !photo.naturalWidth) return;
        const fit = (split.hidden ? Math.min : Math.max)(width / photo.naturalWidth, height / photo.naturalHeight);
        const dx = fit * photo.naturalWidth - width, dy = fit * photo.naturalHeight - height;
        // object-fit clips a wide postcard within a narrow phone. Use
        // object-position for the crop and transform for additional zoom.
        const maxX = width * (scale - 1) / 2, maxY = height * (scale - 1) / 2;
        if (x == null) x = width * .32 - (width + dx) * gable;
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
    on(photo, "load", align);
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
            range.value = drag.value + (e.clientX - drag.mx) * 100 / drag.width;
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
            URL.revokeObjectURL(still);
            video.removeAttribute("poster");
            still = null;
        }
        frame.classList.remove("sh-live");
        split.hidden = freeze.hidden = el(".sh-tags").hidden = true;
        camera.disabled = false;
        camera.textContent = "Open camera";
        message.textContent = "Postcard only. Zoom and drag to explore the details.";
        reset();
    }
    function compare() {
        frame.classList.add("sh-live");
        split.hidden = el(".sh-tags").hidden = false;
        choose.hidden = true;
        freeze.hidden = !stream;
        camera.textContent = stream ? "Stop camera" : "Remove photo";
        camera.disabled = false;
        freeze.textContent = "Freeze";
        nowTag.textContent = stream ? "Live" : "Photo";
        message.textContent = "Slide the brass handle between past and present. Drag the postcard to line it up.";
        reset();
    }
    // A user-selected still works on devices without camera API support. The
    // object URL remains local and is released on close, page hide or removal.
    on(choose, "click", () => file.click());
    on(file, "change", async () => {
        const image = file.files[0];
        file.value = "";
        if (!image) return;
        stopCamera();
        const id = request;
        still = URL.createObjectURL(image);
        const preview = new Image();
        preview.src = still;
        try {
            await preview.decode();
            if (id !== request) return;
            video.poster = still;
            compare();
        } catch {
            if (id !== request) return;
            stopCamera();
            message.textContent = "This image could not be opened. Try another photo.";
        }
    });
    on(camera, "click", async () => {
        if (stream || still) {
            choose.hidden = !still;
            return stopCamera();
        }
        if (!navigator.mediaDevices?.getUserMedia) {
            choose.hidden = false;
            message.textContent = window.isSecureContext
                ? "Camera unavailable. Choose a photo to compare with the postcard."
                : "Camera access needs HTTPS or localhost. Choose a photo instead.";
            return;
        }
        const id = ++request;
        camera.disabled = true;
        message.textContent = "Waiting for camera access…";
        try {
            const feed = await navigator.mediaDevices.getUserMedia({
                video:{ facingMode:{ideal:"environment"} }, audio:false
            });
            if (id !== request) {
                feed.getTracks().forEach(track => track.stop());
                return;
            }
            stream = video.srcObject = feed;
            on(feed.getVideoTracks()[0], "ended", stopCamera);
            await video.play();
            if (id !== request) return;
            compare();
        } catch (error) {
            if (id !== request) return;
            stopCamera();
            choose.hidden = false;
            message.textContent = error.name === "NotAllowedError"
                ? "Camera blocked. Allow access in settings or choose a photo to compare."
                : "Camera unavailable. Close other camera apps or choose a photo.";
        }
    });
    on(freeze, "click", async () => {
        if (!stream) return;
        if (video.paused) {
            try { await video.play(); } catch { stopCamera(); return; }
        } else video.pause();
        freeze.textContent = video.paused ? "Resume" : "Freeze";
        nowTag.textContent = video.paused ? "Still" : "Live";
    });

    function guide() {
        if (!fix) return;
        const east = (longitude - fix.longitude) * 70600;
        const north = (latitude - fix.latitude) * 111200;
        const d = Math.hypot(north, east);
        const distance = d >= 1000 ? (d/1000).toFixed(1) + " km" : Math.round(d) + " m";
        const bearing = (Math.atan2(east, north) * 180/Math.PI + 360) % 360;
        const compass = ["N","NE","E","SE","S","SW","W","NW"][Math.round(bearing/45)%8];
        let note = distance + " " + compass + " · station area";
        if (fix.accuracy > 150 || (d < fix.accuracy && fix.accuracy > 45)) note = "GPS too imprecise for alignment";
        else if (d <= 50) note = "Near the station · align by eye";
        else if (heading != null) {
            const turn = (bearing - heading + 540) % 360 - 180;
            note = distance + " · " + (Math.abs(turn) < 15 ? "Facing station area" :
                "Turn " + (turn > 0 ? "right " : "left ") + Math.round(Math.abs(turn)) + "°");
        }
        if (direction.textContent !== note) direction.textContent = note;
    }
    function orientation(e) {
        if (Number.isFinite(e.webkitCompassHeading)) heading = e.webkitCompassHeading;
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
        if (watch != null) geo.clearWatch(watch);
        watch = fix = heading = null;
        window.removeEventListener("deviceorientationabsolute",orientation);
        window.removeEventListener("deviceorientation",orientation);
        gps.setAttribute("aria-pressed","false");
        gps.textContent = "Find station";
        direction.textContent = reason;
        direction.hidden = !reason;
    }
    on(gps, "click", () => {
        if (watch != null) return stopGps();
        if (!geo) return stopGps("Location unavailable · align by eye");
        const id = ++gpsSession;
        gps.textContent = "Stop GPS";
        gps.setAttribute("aria-pressed","true");
        direction.hidden = false;
        direction.textContent = "Locating station…";
        const orientationApi = window.DeviceOrientationEvent;
        if (orientationApi?.requestPermission) {
            orientationApi.requestPermission().then(result => {
                if (id === gpsSession && result === "granted") on(window,"deviceorientation",orientation);
            }).catch(() => {});
        } else {
            on(window,"deviceorientationabsolute",orientation);
            on(window,"deviceorientation",orientation);
        }
        watch = geo.watchPosition(position => {
            if (id !== gpsSession) return;
            fix = position.coords;
            guide();
        }, () => {
            if (id === gpsSession) stopGps("Location unavailable · align by eye");
        }, {enableHighAccuracy:true,maximumAge:5000,timeout:15000});
    });
    const pause = () => { stopGps(); stopCamera(); };
    on(document,"visibilitychange",() => { if (document.hidden) pause(); });
    on(window,"pagehide",pause);
    on(root,"close",pause);
    sessions.set(root, () => {
        events.abort();
        resize.disconnect();
        pause();
        if (root.open) root.close();
    });
    root.showModal();
}
