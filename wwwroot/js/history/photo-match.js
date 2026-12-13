import { stationCutout } from "./station-cutouts.js";

// Keep the postcard on its own layer. Compare only the camera pixels with the
// dated modern view, even when the station is visible in the viewfinder.
function drawCover(canvas, source, zoom = 1, shift = 0) {
    const w = source.videoWidth || source.naturalWidth;
    const h = source.videoHeight || source.naturalHeight;
    const ratio = Math.max(canvas.width / w, canvas.height / h) * zoom;
    const width = w * ratio, height = h * ratio;
    canvas.getContext("2d").drawImage(source,
        (canvas.width - width) / 2 + canvas.width * shift, (canvas.height - height) / 2, width, height);
}

// A rough framing cue, not station identification. Compare the direction and
// strength of large outlines, ignoring an overall change in illumination.
function similarFraming(shot, guide) {
    const sample = document.createElement("canvas");
    sample.width = 24;
    sample.height = 18;
    const ctx = sample.getContext("2d", {willReadFrequently:true});
    function outlines(source) {
        ctx.drawImage(source, 0, 0, sample.width, sample.height);
        const pixels = ctx.getImageData(0, 0, sample.width, sample.height).data;
        const light = i => (pixels[i] + 2 * pixels[i+1] + pixels[i+2]) / 4;
        const edges = [], row = 4 * sample.width;
        for (let y = 1; y < sample.height - 1; y++) {
            for (let x = 1; x < sample.width - 1; x++) {
                const i = 4 * (y * sample.width + x);
                edges.push(light(i+4) - light(i-4), light(i+row) - light(i-row));
            }
        }
        return edges;
    }
    const a = outlines(shot), b = outlines(guide);
    let dot = 0, aa = 0, bb = 0;
    for (let i = 0; i < a.length; i++) {
        dot += a[i]*b[i];
        aa += a[i]*a[i];
        bb += b[i]*b[i];
    }
    return aa > a.length * 25 && bb > b.length * 25 && dot > .5 * Math.sqrt(aa * bb);
}

export function setupPhotoMatch(frame, divider, signal) {
    const panel = frame.closest(".photos");
    const sheet = panel.closest(".station-history");
    const find = name => panel.querySelector(".match-" + name);
    const video = find("live"), shot = find("shot"), badge = find("badge");
    const layer = find("station"), compare = find("split");
    const image = frame.querySelector(".view-new img");
    const building = layer && stationCutout(layer, frame.querySelector(".view-old"), image, sheet.dataset.place, signal);
    const [past, present] = frame.querySelectorAll(".date-pair span");
    const hint = panel.querySelector("#views-hint");
    const open = find("open"), demo = find("demo"), take = find("take");
    const retry = find("retry"), exit = find("exit"), overlay = find("overlay");
    const status = find("status"), note = find("note"), adjust = find("adjust");
    const dial = adjust.querySelector("input");
    const french = panel.closest("[lang]")?.lang === "fr";
    const t = (en, fr) => french ? fr : en;
    const on = (el, type, fn) => el.addEventListener(type, fn, {signal});
    const year = present.textContent, cancel = exit.textContent;
    const label = divider.getAttribute("aria-label");
    let previous, scrollTop, session = 0, simulated = false, pointer;

    function stop() {
        session++;
        video.srcObject?.getTracks().forEach(track => track.stop());
        video.srcObject = null;
        pointer = null;
    }
    function clear() {
        stop();
        shot.width = shot.height = 0;
        if (layer) layer.width = layer.height = 0;
    }
    function split(value, title = year) {
        present.textContent = title;
        divider.setAttribute("aria-label", title === year ? label :
            t("Compare " + past.textContent + " and " + title, "Comparer " + past.textContent + " et " + title));
        divider.value = value;
        divider.dispatchEvent(new Event("input"));
    }
    function setOverlay(enabled) {
        panel.classList.toggle("blended", enabled);
        overlay.setAttribute("aria-pressed", String(enabled));
        if (!building || panel.dataset.match !== "review") return;
        layer.hidden = compare.hidden = adjust.hidden = !enabled;
        overlay.hidden = enabled;
        if (enabled) {
            dialSettings(t("Station opacity","Opacité de la gare"), 0, 100, 100);
            layer.style.opacity = 1;
        }
    }
    function dialSettings(name, min, max, value) {
        adjust.querySelector("span").textContent = name;
        dial.min = min;
        dial.max = max;
        dial.value = value;
    }
    // On a short phone, keep the frame and the shutter button together.
    function showControls() {
        const top = panel.getBoundingClientRect().top;
        const bottom = Math.max(frame.getBoundingClientRect().bottom, note.getBoundingClientRect().bottom) + 8;
        if (top < 0 || bottom > sheet.clientHeight) {
            sheet.scrollTop += Math.min(top, bottom - sheet.clientHeight);
        }
    }
    function display(state, text = "") {
        const idle = state === "idle", aiming = state === "aim", review = state === "review";
        panel.dataset.match = state;
        panel.classList.toggle("is-demo", simulated && !idle);
        hint.hidden = !idle;
        open.hidden = demo.hidden = !idle;
        exit.hidden = idle;
        exit.textContent = review ? t("Done","Terminer") : cancel;
        retry.hidden = overlay.hidden = !review;
        compare.hidden = true;
        if (layer) {
            layer.hidden = !aiming;
            layer.tabIndex = aiming ? 0 : -1;
            layer.setAttribute("aria-hidden", String(!aiming));
            layer.style.removeProperty("opacity");
        }
        adjust.hidden = take.hidden = !aiming;
        video.hidden = !(aiming && !simulated);
        shot.hidden = !(review || aiming && simulated && !building);
        badge.hidden = !aiming;
        badge.textContent = simulated ? t("Demo","Démo") : t("Live","En direct");
        status.textContent = text;
        delete status.dataset.result;
        note.hidden = idle;
        note.textContent = simulated
            ? t("Demo with the " + year + " photo. No camera needed.", "Démo avec la photo de " + year + ". Sans caméra.")
            : t("Framing estimate only. Your shot stays on this device.",
                "Cadrage estimé. La photo reste sur cet appareil.");
        setOverlay(review && !!building);
    }
    function reset(text = "") {
        clear();
        display("idle", text);
        split(previous);
        sheet.scrollTop = scrollTop;
        if (text) open.scrollIntoView({block:"nearest"});
        (simulated ? demo : open).focus({preventScroll:true});
    }
    function prepareCanvas(canvas) {
        const scale = Math.min(2, 1280 / Math.max(frame.clientWidth, frame.clientHeight));
        canvas.width = Math.round(frame.clientWidth * scale);
        canvas.height = Math.round(frame.clientHeight * scale);
    }
    function adjustGuide() {
        if (building) {
            if (panel.dataset.match === "aim") building.resize(dial.valueAsNumber);
            else layer.style.opacity = dial.valueAsNumber / 100;
        } else if (simulated) {
            // Extra width leaves room to pan without showing empty borders.
            drawCover(shot, image, 1.32, dial.valueAsNumber / 100);
        } else {
            video.style.opacity = 1 - dial.valueAsNumber / 100;
        }
    }
    function layout() {
        if (panel.dataset.match === "aim") {
            if (layer) prepareCanvas(layer);
            else if (simulated) prepareCanvas(shot);
            adjustGuide();
        }
        if (["aim","review"].includes(panel.dataset.match)) showControls();
    }
    const observer = new ResizeObserver(layout);
    observer.observe(frame);
    signal.addEventListener("abort", () => observer.disconnect(), {once:true});
    function aim(offset) {
        if (building) {
            display("aim", simulated
                ? t("Drag the station onto the dotted outline. Follow the rails to line up the view.",
                    "Glissez la gare sur le contour en pointillés. Suivez les rails pour ajuster le cadrage.")
                : t("Line up the rails with the path. Drag the station and adjust its size.",
                    "Alignez les rails sur le chemin. Déplacez la gare et ajustez sa taille."));
            dialSettings(t("Station size","Taille de la gare"), 40, 160, building.size);
        } else {
            display("aim", simulated
                ? t("Slide the photo until the outlines line up, then take your shot.",
                    "Faites coïncider les contours en glissant, puis prenez la photo.")
                : t("Line up the live view with the " + year + " photo, then take your shot.",
                    "Alignez la vue en direct sur la photo de " + year + ", puis prenez la photo."));
            if (simulated) dialSettings(t("Framing","Cadrage"), -15, 15, offset);
            else dialSettings(t("Guide","Repère"), 0, 85, 40);
        }
        layout();
        (layer || (simulated ? dial : take)).focus({preventScroll:true});
    }
    async function begin(isDemo) {
        const fresh = panel.dataset.match === "idle";
        if (fresh) {
            previous = divider.value;
            scrollTop = sheet.scrollTop;
        }
        clear();
        simulated = isDemo;
        if (fresh) building?.start(isDemo);
        if (simulated) return aim(fresh ? 11 : dial.valueAsNumber);
        display("waiting", t("Waiting for camera access…", "En attente de l’accès à la caméra…"));
        exit.focus({preventScroll:true});
        const id = session;
        try {
            const stream = await navigator.mediaDevices.getUserMedia({
                video:{ facingMode:{ideal:"environment"} }, audio:false
            });
            if (id !== session) {
                stream.getTracks().forEach(track => track.stop());
                return;
            }
            video.srcObject = stream;
            on(stream.getVideoTracks()[0], "ended", () => {
                if (id === session) reset(t("Camera disconnected. Reopen it or try the demo.",
                    "Caméra déconnectée. Rouvrez-la ou essayez la démo."));
            });
            await video.play();
            if (id === session) aim();
        } catch (error) {
            if (id !== session) return;
            reset(error.name === "NotAllowedError"
                ? t("Camera blocked. Allow access or try the demo.", "Caméra bloquée. Autorisez l’accès ou essayez la démo.")
                : t("Camera unavailable. Try the demo or reopen the camera over HTTPS.",
                    "Caméra indisponible. Essayez la démo ou rouvrez la caméra en HTTPS."));
        }
    }
    function capture() {
        let matched;
        if (simulated) {
            if (building) {
                prepareCanvas(shot);
                drawCover(shot, image);
                matched = building.aligned();
            } else {
                matched = Math.abs(dial.valueAsNumber) <= 2;
            }
        } else {
            if (video.readyState < 2) {
                status.textContent = t("Waiting for a clear frame. Try again.", "Image indisponible. Réessayez.");
                return;
            }
            try {
                prepareCanvas(shot);
                drawCover(shot, video);
                const guide = document.createElement("canvas");
                guide.width = shot.width;
                guide.height = shot.height;
                drawCover(guide, image);
                matched = similarFraming(shot, guide);
            } catch {
                reset(t("Couldn't capture the view. Try again or use the demo.",
                    "Prise de vue impossible. Réessayez ou lancez la démo."));
                return;
            }
        }
        stop();
        let feedback = matched
            ? t("Close to the " + year + " view! Slide to see what changed.",
                "Cadrage proche de la vue de " + year + " ! Glissez pour voir les changements.")
            : t("The outlines differ from the " + year + " view. Try lining up the buildings or path.",
                "Le cadrage diffère de la vue de " + year + ". Essayez d’aligner les bâtiments ou le chemin.");
        if (simulated && building) {
            feedback = matched
                ? t("The station is back! Fade it out to see the site today.",
                    "La gare reprend vie ! Faites-la disparaître pour voir le lieu aujourd’hui.")
                : t("Almost! Retake and fit the station to the dotted outline.",
                    "Presque ! Reprenez la photo en ajustant la gare au contour en pointillés.");
        } else if (simulated && !matched) {
            feedback = dial.valueAsNumber > 0
                ? t("A little too far right. Retake and drag the photo left.", "Un peu trop à droite. Reprenez la photo en la décalant vers la gauche.")
                : t("A little too far left. Retake and drag the photo right.", "Un peu trop à gauche. Reprenez la photo en la décalant vers la droite.");
        }
        building?.draw(false);
        display("review", feedback);
        status.dataset.result = matched ? "close" : "different";
        split(50, simulated ? t("Demo","Démo") : t("Your photo","Votre photo"));
        showControls();
        (building ? dial : divider).focus({preventScroll:true});
    }
    on(open, "click", () => begin(false));
    on(demo, "click", () => begin(true));
    on(take, "click", capture);
    on(retry, "click", () => begin(simulated));
    on(exit, "click", () => reset());
    on(overlay, "click", () => {
        setOverlay(!panel.classList.contains("blended"));
        if (building) dial.focus({preventScroll:true});
    });
    on(compare, "click", () => {
        setOverlay(false);
        divider.focus({preventScroll:true});
    });
    on(dial, "input", adjustGuide);
    on(shot, "pointerdown", e => {
        if (!simulated || panel.dataset.match !== "aim" || !e.isPrimary || e.button !== 0) return;
        pointer = {id:e.pointerId, start:e.clientX, value:dial.valueAsNumber};
        shot.setPointerCapture(e.pointerId);
    });
    on(shot, "pointermove", e => {
        if (pointer?.id !== e.pointerId) return;
        dial.value = pointer.value + (e.clientX - pointer.start) * 100 / shot.clientWidth;
        adjustGuide();
    });
    on(shot, "lostpointercapture", () => { pointer = null; });
    function pause() {
        if (panel.dataset.match !== "idle") reset();
    }
    on(document, "visibilitychange", () => { if (document.hidden) pause(); });
    on(window, "pagehide", pause);
    signal.addEventListener("abort", clear, {once:true});
    display("idle");
}
