// Puzzle subsystem — pointer & animation helpers.
// Loaded on demand by the puzzle components (import("./puzzles/puzzles.js")).
// Uses Pointer Events only (works for mouse, touch and pen); no HTML5 drag-and-drop.

const TAP_SLOP_PX = 10;
const TAP_MAX_MS = 700;

function normalise(el, clientX, clientY) {
    const r = el.getBoundingClientRect();
    return {
        x: (clientX - r.left) / r.width,
        y: (clientY - r.top) / r.height,
        w: r.width,
        h: r.height,
    };
}

/** Taps (not drags or scrolls) on a photograph, reported in normalised coordinates. */
export function bindTapSurface(el, dotnet) {
    let start = null;
    const down = (e) => {
        if (e.button !== undefined && e.button > 0) return;
        start = { x: e.clientX, y: e.clientY, t: performance.now(), id: e.pointerId };
    };
    const up = (e) => {
        if (!start || e.pointerId !== start.id) return;
        const moved = Math.hypot(e.clientX - start.x, e.clientY - start.y);
        const quick = performance.now() - start.t < TAP_MAX_MS;
        start = null;
        if (moved > TAP_SLOP_PX || !quick) return;
        const p = normalise(el, e.clientX, e.clientY);
        if (p.x < 0 || p.x > 1 || p.y < 0 || p.y > 1) return;
        dotnet.invokeMethodAsync("OnSurfaceTap", p.x, p.y, p.w, p.h);
    };
    const cancel = () => { start = null; };
    el.addEventListener("pointerdown", down);
    el.addEventListener("pointerup", up);
    el.addEventListener("pointercancel", cancel);
    return {
        dispose() {
            el.removeEventListener("pointerdown", down);
            el.removeEventListener("pointerup", up);
            el.removeEventListener("pointercancel", cancel);
        },
    };
}

/** Continuous tracking for the Ogy rail path. Lifting the finger never resets progress (handled in .NET). */
export function bindTrack(el, dotnet) {
    let active = null;
    let pending = null;
    let frame = 0;

    const flush = () => {
        frame = 0;
        if (!pending) return;
        const p = pending;
        pending = null;
        dotnet.invokeMethodAsync("OnTrackPoint", p.x, p.y);
    };
    const queue = (e) => {
        pending = normalise(el, e.clientX, e.clientY);
        if (!frame) frame = requestAnimationFrame(flush);
    };
    const down = (e) => {
        if (e.button !== undefined && e.button > 0) return;
        active = e.pointerId;
        try { el.setPointerCapture(e.pointerId); } catch { /* ignore */ }
        dotnet.invokeMethodAsync("OnTrackStart");
        queue(e);
        e.preventDefault();
    };
    const move = (e) => {
        if (e.pointerId !== active) return;
        queue(e);
        e.preventDefault();
    };
    const end = (e) => {
        if (e.pointerId !== active) return;
        active = null;
        try { el.releasePointerCapture(e.pointerId); } catch { /* ignore */ }
        if (frame) { cancelAnimationFrame(frame); flush(); }
        dotnet.invokeMethodAsync("OnTrackEnd");
    };
    el.addEventListener("pointerdown", down);
    el.addEventListener("pointermove", move);
    el.addEventListener("pointerup", end);
    el.addEventListener("pointercancel", end);
    return {
        dispose() {
            if (frame) cancelAnimationFrame(frame);
            el.removeEventListener("pointerdown", down);
            el.removeEventListener("pointermove", move);
            el.removeEventListener("pointerup", end);
            el.removeEventListener("pointercancel", end);
        },
    };
}

let rememberedRect = null;

/** Records an element's on-screen position so the next placed piece can fly in from there. */
export function rememberRect(el) {
    if (!el) return;
    rememberedRect = el.getBoundingClientRect();
}

/** FLIP animation: moves an element from the remembered rect to its new layout position. */
export function animateFromRemembered(el) {
    const from = rememberedRect;
    rememberedRect = null;
    if (!el || !from || !el.animate || prefersReducedMotion()) return;
    const to = el.getBoundingClientRect();
    if (!to.width || !to.height) return;
    const dx = from.left - to.left;
    const dy = from.top - to.top;
    const sx = from.width / to.width;
    const sy = from.height / to.height;
    if (Math.abs(dx) < 1 && Math.abs(dy) < 1 && Math.abs(sx - 1) < 0.01) return;
    el.animate(
        [
            { transformOrigin: "top left", transform: `translate(${dx}px, ${dy}px) scale(${sx}, ${sy})` },
            { transformOrigin: "top left", transform: "translate(0, 0) scale(1, 1)" },
        ],
        { duration: 420, easing: "cubic-bezier(.2,.9,.25,1.15)" }
    );
}

/** Drag a loose piece; reports taps, or the drop position of its centre in board coordinates. */
export function bindDraggable(pieceEl, boardEl, dotnet, index) {
    let drag = null;

    const down = (e) => {
        if (e.button !== undefined && e.button > 0) return;
        const r = pieceEl.getBoundingClientRect();
        drag = { id: e.pointerId, sx: e.clientX, sy: e.clientY, t: performance.now(), rect: r, moved: false };
        try { pieceEl.setPointerCapture(e.pointerId); } catch { /* ignore */ }
        e.preventDefault();
    };
    const move = (e) => {
        if (!drag || e.pointerId !== drag.id) return;
        const dx = e.clientX - drag.sx;
        const dy = e.clientY - drag.sy;
        if (!drag.moved && Math.hypot(dx, dy) > TAP_SLOP_PX) {
            drag.moved = true;
            pieceEl.classList.add("pz-dragging");
        }
        if (drag.moved) {
            pieceEl.style.transform = `translate(${dx}px, ${dy}px) scale(1.05)`;
        }
        e.preventDefault();
    };
    const finish = async (e, cancelled) => {
        if (!drag || e.pointerId !== drag.id) return;
        const d = drag;
        drag = null;
        try { pieceEl.releasePointerCapture(e.pointerId); } catch { /* ignore */ }

        if (!d.moved) {
            pieceEl.style.transform = "";
            if (!cancelled && performance.now() - d.t < TAP_MAX_MS * 2) {
                dotnet.invokeMethodAsync("OnPieceTap", index);
            }
            return;
        }

        const r = pieceEl.getBoundingClientRect();
        rememberedRect = r;
        const b = boardEl.getBoundingClientRect();
        const cx = (r.left + r.width / 2 - b.left) / b.width;
        const cy = (r.top + r.height / 2 - b.top) / b.height;

        let snapped = false;
        if (!cancelled) {
            try { snapped = await dotnet.invokeMethodAsync("OnPieceDrop", index, cx, cy); } catch { snapped = false; }
        }
        pieceEl.classList.remove("pz-dragging");
        if (!snapped) {
            rememberedRect = null;
            // ease back to the tray
            pieceEl.classList.add("pz-returning");
            pieceEl.style.transform = "";
            setTimeout(() => pieceEl.classList.remove("pz-returning"), 350);
        } else {
            pieceEl.style.transform = "";
        }
    };
    const up = (e) => finish(e, false);
    const cancel = (e) => finish(e, true);

    pieceEl.addEventListener("pointerdown", down);
    pieceEl.addEventListener("pointermove", move);
    pieceEl.addEventListener("pointerup", up);
    pieceEl.addEventListener("pointercancel", cancel);
    return {
        dispose() {
            pieceEl.removeEventListener("pointerdown", down);
            pieceEl.removeEventListener("pointermove", move);
            pieceEl.removeEventListener("pointerup", up);
            pieceEl.removeEventListener("pointercancel", cancel);
        },
    };
}

/** Warms the browser cache so the next puzzle's photographs appear instantly. */
export function preload(urls) {
    for (const url of urls || []) {
        const img = new Image();
        img.decoding = "async";
        img.src = url;
    }
}

/** Respect the user's reduced-motion preference for timing decisions made in .NET. */
export function prefersReducedMotion() {
    return !!(window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches);
}
