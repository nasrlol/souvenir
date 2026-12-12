// One owner per sheet. Swapping the keyed canvas or leaving the sheet cancels
// in-flight decodes, observers and the pending animation frame together.
const owners = new Map();
export function close(id) {
    owners.get(id)?.abort();
    owners.delete(id);
}

export function open(id, root, slug, photos, heading) {
    if (!root?.isConnected) return;
    close(id);
    const owner = new AbortController();
    const {signal} = owner;
    owners.set(id,owner);
    const frame = root.querySelector(".history-frame");
    const slider = frame.querySelector(".date-slider");
    const canvas = frame.querySelector("canvas");
    let viewer, animation;
    root.scrollTop = 0;
    frame.dataset.state = "loading";

    function draw() {
        animation = 0;
        if (signal.aborted || !viewer) return;
        viewer.draw(slider ? slider.valueAsNumber / 100 : 1);
    }
    function invalidate() {
        if (viewer && !animation && !signal.aborted) animation = requestAnimationFrame(draw);
    }
    if (slider) {
        const [earlier, recent] = frame.querySelectorAll(".date-pair span");
        function update() {
            const value = slider.valueAsNumber;
            frame.style.setProperty("--split",value+"%");
            earlier.hidden = value < 24;
            recent.hidden = value > 78;
            slider.setAttribute("aria-valuetext", earlier.textContent+" "+value+"%, "+recent.textContent+" "+(100-value)+"%");
            invalidate();
        }
        slider.addEventListener("input", update, {signal});
        update();
    }
    function ready() {
        if (!signal.aborted) frame.dataset.state = "ready";
    }
    function failed(error) {
        if (signal.aborted) return;
        frame.dataset.state = "failed";
        console.warn("Station view", error);
    }
    if (!canvas) {
        const images = [...frame.querySelectorAll("img")];
        Promise.all(images.map(image => {
            if (image.complete && !image.naturalWidth) image.src = image.src;
            return image.decode();
        })).then(ready, failed);
        return;
    }

    const observer = new ResizeObserver(resize);
    function resize() {
        const dpr = Math.min(2,window.devicePixelRatio || 1);
        const w = Math.round(canvas.clientWidth*dpr), h = Math.round(canvas.clientHeight*dpr);
        if (!w || !h || canvas.width === w && canvas.height === h) return;
        canvas.width = w;
        canvas.height = h;
        invalidate();
    }
    signal.addEventListener("abort", () => {
        observer.disconnect();
        cancelAnimationFrame(animation);
        viewer?.dispose();
    }, {once:true});

    async function start() {
        resize();
        observer.observe(canvas);
        if (frame.classList.contains("model")) {
            const {station} = await import("./station.js");
            if (signal.aborted) return;
            viewer = await station(canvas,slug,signal);
            canvas.addEventListener("webglcontextlost",failed,{signal});
        } else {
            const {panorama} = await import("./panorama.js");
            if (signal.aborted) return;
            viewer = await panorama(canvas,photos,heading,signal,invalidate);
        }
        if (signal.aborted) { viewer?.dispose(); return; }
        controls(canvas,root,viewer,invalidate,signal);
        draw();
        ready();
    }
    start().catch(failed);
}

function controls(canvas,root,viewer,invalidate,signal) {
    const points = new Map();
    function distance() {
        const [a,b] = points.values();
        return Math.hypot(a.clientX-b.clientX,a.clientY-b.clientY);
    }
    canvas.addEventListener("pointerdown",e => {
        if (e.button !== 0 || points.size >= 2) return;
        canvas.setPointerCapture(e.pointerId);
        points.set(e.pointerId,e);
    }, {signal});
    canvas.addEventListener("pointermove", e => {
        const prev = points.get(e.pointerId);
        if (!prev) return;
        const before = points.size === 2 ? distance() : 0;
        points.set(e.pointerId,e);
        if (before>0) viewer.zoom(distance()/before);
        else viewer.move(e.clientX-prev.clientX,e.clientY-prev.clientY);
        invalidate();
    }, {signal});
    for (const type of ["pointerup","pointercancel","lostpointercapture"])
        canvas.addEventListener(type, e => points.delete(e.pointerId), {signal});
    canvas.addEventListener("wheel", e => {
        e.preventDefault();
        viewer.zoom(Math.exp(-e.deltaY*.0015));
        invalidate();
    }, {signal,passive:false});
    canvas.addEventListener("keydown", e => {
        switch(e.key) {
            case "ArrowLeft": viewer.move(32,0); break;
            case "ArrowRight": viewer.move(-32,0); break;
            case "ArrowUp": viewer.move(0,25); break;
            case "ArrowDown": viewer.move(0,-25); break;
            case "+": case "=": viewer.zoom(1.25); break;
            case "-": viewer.zoom(.8); break;
            case "Home": viewer.reset(); break;
            default: return;
        }
        e.preventDefault();
        invalidate();
    }, {signal});
    for (const button of root.querySelectorAll("[data-command]")) {
        button.addEventListener("click", () => {
            switch(button.dataset.command) {
                case "out": viewer.zoom(.8); break;
                case "in": viewer.zoom(1.25); break;
                case "side": viewer.side(); break;
                case "reset": viewer.reset(); break;
            }
            invalidate();
        }, {signal});
    }
}
