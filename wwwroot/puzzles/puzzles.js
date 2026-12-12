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
    if (!el || !from || !el.animate || reduceMotion()) return;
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


// ---------------------------------------------------------------------------
// Visibility management (requested hints and stage transitions only).
// Works with the window and with any scrollable ancestor (host app containers),
// and accounts for sticky/fixed bars covering the top of the visible area.
// ---------------------------------------------------------------------------

const reduceMotion = () => !!(window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches);

function scrollParents(el) {
    const list = [];
    const scrollable = /auto|scroll|overlay/;
    for (let p = el.parentElement; p && p !== document.body && p !== document.documentElement; p = p.parentElement) {
        const cs = getComputedStyle(p);
        // Zoomed postcards in tall panels can scroll horizontally only.
        if ((scrollable.test(cs.overflowY) && p.scrollHeight > p.clientHeight + 1) ||
            (scrollable.test(cs.overflowX) && p.scrollWidth > p.clientWidth + 1)) list.push(p);
    }
    return list;
}

/** Bottom edge of anything fixed/sticky covering the top of the visible area (not containing el). */
function topObstruction(el, bounds) {
    let bottom = bounds.top;
    const xs = [bounds.left + 12, (bounds.left + bounds.right) / 2, bounds.right - 12];
    for (const x of xs) {
        for (const hit of document.elementsFromPoint(x, bounds.top + 2)) {
            if (hit === el || hit.contains(el) || el.contains(hit)) continue;
            for (let a = hit; a && a !== document.body; a = a.parentElement) {
                if (a.contains(el)) break;
                const pos = getComputedStyle(a).position;
                // The lens returns below its own header when we reveal that header.
                if (a.matches(".pz-clue") && el.matches(".pz-header") && el.parentElement.contains(a)) break;
                if (pos === "fixed" || pos === "sticky") {
                    const r = a.getBoundingClientRect();
                    if (r.top <= bounds.top + 4 && r.bottom > bottom) bottom = r.bottom;
                    break;
                }
            }
        }
    }
    // never treat more than 45% of the area as covered
    return Math.min(bottom, bounds.top + (bounds.bottom - bounds.top) * 0.45);
}

function visibleBounds(el) {
    let b = { top: 0, left: 0, bottom: window.innerHeight, right: window.innerWidth };
    for (const p of scrollParents(el)) {
        const r = p.getBoundingClientRect();
        // Sticky children can pin just inside the scroll container's padding.
        const contentTop = r.top + p.clientTop + parseFloat(getComputedStyle(p).paddingTop);
        b = { top: Math.max(b.top, contentTop), left: Math.max(b.left, r.left), bottom: Math.min(b.bottom, r.bottom), right: Math.min(b.right, r.right) };
    }
    b.top = topObstruction(el, b);
    return b;
}

function targetRect(t) {
    const r = t.el.getBoundingClientRect();
    if (t.x1 === undefined || t.x1 === null) return r;
    return {
        left: r.left + r.width * t.x1, right: r.left + r.width * t.x2,
        top: r.top + r.height * t.y1, bottom: r.top + r.height * t.y2,
        width: r.width * (t.x2 - t.x1), height: r.height * (t.y2 - t.y1),
    };
}

function isComfortablyVisible(rect, b, margin = 10) {
    return rect.top >= b.top + margin && rect.bottom <= b.bottom - margin &&
        rect.left >= b.left - 1 && rect.right <= b.right + 1;
}

function waitForScrollToSettle(probe, maxMs = 900) {
    return new Promise((resolve) => {
        let last = null, stable = 0;
        const start = performance.now();
        const tick = () => {
            const rect = probe.getBoundingClientRect();
            stable = last && Math.abs(rect.top - last.top) < 0.5 && Math.abs(rect.left - last.left) < 0.5
                ? stable + 1 : 0;
            last = rect;
            if (stable >= 3 || performance.now() - start > maxMs) resolve();
            else requestAnimationFrame(tick);
        };
        requestAnimationFrame(tick);
    });
}

/**
 * Requested visual hint: make sure at least one target is comfortably visible
 * before the highlight starts. targets: [{ el, x1?, y1?, x2?, y2? }] (normalised
 * region inside el, or the whole element). Returns true if it had to scroll.
 */
export async function revealTargets(targets) {
    const list = (targets || []).filter((t) => t && t.el && t.el.isConnected);
    if (!list.length) return false;
    const bounds = visibleBounds(list[0].el);
    if (list.some((t) => isComfortablyVisible(targetRect(t), visibleBounds(t.el)))) return false;

    // Nearest target to the visible area
    const mid = (bounds.top + bounds.bottom) / 2;
    list.sort((a, b) => Math.abs((targetRect(a).top + targetRect(a).bottom) / 2 - mid) - Math.abs((targetRect(b).top + targetRect(b).bottom) / 2 - mid));
    const t = list[0];

    // A temporary probe positioned over the region lets the browser scroll every container.
    let probe = t.el;
    let temp = null;
    if (t.x1 !== undefined && t.x1 !== null) {
        temp = document.createElement("span");
        temp.setAttribute("aria-hidden", "true");
        Object.assign(temp.style, {
            position: "absolute", pointerEvents: "none", visibility: "hidden",
            left: `${t.x1 * 100}%`, top: `${t.y1 * 100}%`,
            width: `${(t.x2 - t.x1) * 100}%`, height: `${(t.y2 - t.y1) * 100}%`,
        });
        if (getComputedStyle(t.el).position === "static") t.el.style.position = "relative";
        t.el.appendChild(temp);
        probe = temp;
    }
    const covered = Math.max(0, visibleBounds(t.el).top - Math.max(0, scrollParents(t.el)[0]?.getBoundingClientRect().top ?? 0));
    probe.style.scrollMarginTop = `${covered + 16}px`;
    probe.scrollIntoView({ block: "center", inline: "nearest", behavior: reduceMotion() ? "auto" : "smooth" });
    await waitForScrollToSettle(probe);
    probe.style.scrollMarginTop = "";
    temp?.remove();
    return true;
}

/**
 * Stage transition: if the new objective's anchor (heading area) isn't in a
 * comfortable position, bring it to the top of the visible area; then move
 * keyboard focus to it without any further scrolling.
 */
export async function revealStage(anchor, focusEl, entering = false) {
    // Let the host swap its content and apply scoped layout before measuring.
    if (entering) await new Promise(requestAnimationFrame);
    if (!anchor || !anchor.isConnected) return false;
    const b = visibleBounds(anchor);
    const r = anchor.getBoundingClientRect();
    const comfortable = r.top >= b.top + 4 && r.top <= b.top + (b.bottom - b.top) * 0.35;
    let scrolled = false;
    if (!comfortable) {
        const containerTop = scrollParents(anchor)[0]?.getBoundingClientRect().top ?? 0;
        anchor.style.scrollMarginTop = `${Math.max(0, b.top - Math.max(0, containerTop)) + 12}px`;
        anchor.scrollIntoView({ block: "start", inline: "nearest", behavior: entering || reduceMotion() ? "instant" : "smooth" });
        await waitForScrollToSettle(anchor);
        anchor.style.scrollMarginTop = "";
        scrolled = true;
    }
    if (focusEl && focusEl.isConnected) {
        try { focusEl.focus({ preventScroll: true }); } catch { /* ignore */ }
    }
    return scrolled;
}

// Keep the viewed point local to this photograph, even across viewport changes.
const zoomCentres = new WeakMap();

export function rememberZoom(el) {
    zoomCentres.set(el, {
        x: (el.scrollLeft + el.clientWidth / 2) / el.scrollWidth,
        y: (el.scrollTop + el.clientHeight / 2) / el.scrollHeight,
    });
}

export function restoreZoom(el) {
    const { x, y } = zoomCentres.get(el) ?? { x: 0.5, y: 0.5 };
    el.scrollLeft = x * el.scrollWidth - el.clientWidth / 2;
    el.scrollTop = y * el.scrollHeight - el.clientHeight / 2;
}
