// Paths follow the original Comparison scans in StationViews.cs, in source
// pixels. x and y place the bottom centre on the sample street photo by eye.
// These placements are illustrative, especially where the station is gone.
const stations = {
    ellezelles: {
        track:{vanishX:.49, vanishY:.49, nearX:.48, gauge:.42},
        x:.78, y:.72, width:.45, centre:1171, base:939, span:882,
        outline:`M731 725 L841 649 984 640 985 446 970 429 1131 259 1167 260
            1185 246 1185 212 1182 208 1193 196 1242 198 1237 211
            1279 186 1279 120 1272 115 1289 96 1366 99 1359 111 1359 135
            1399 112 1612 269 1612 940 1520 935 1277 902 1142 891
            1030 874 990 878 902 879 900 728 847 727 847 867 843 867
            843 727 807 727 807 746 803 746 803 727 793 751 792 866
            788 866 789 751 776 727 Z`
    },
    flobecq: {
        track:{vanishX:.52, vanishY:.68, nearX:.43, gauge:.37, bend:.16},
        x:.187, y:.82, width:.40, centre:167, base:427, span:308,
        outline:`M14 285 L25 284 109 227 119 232 119 213 111 205 121 205
            196 153 272 203 281 203 321 229 315 235 315 303 321 303
            321 398 218 418 215 438 185 443 163 446 165 419 118 425
            116 452 87 455 85 429 20 432 20 295 Z`
    },
    ogy: {
        track:{vanishX:.50, vanishY:.54, nearX:.37, gauge:.46},
        x:.74, y:.65, width:.59, centre:403, base:647, span:625,
        outline:`M91 503 L191 451 221 449 219 345 209 335 276 280 289 280
            289 258 287 257 292 254 328 256 329 234 326 233 330 230
            356 233 355 242 417 203 529 289 552 292 545 304 536 307
            537 327 596 301 715 392 711 398 708 412 716 411 716 646
            579 630 465 625 210 610 210 509 195 508 195 607 192 607
            192 508 177 507 177 614 173 614 173 507 166 526 165 613
            142 616 144 526 134 506 Z`
    }
};

// Perspective guides for today's paths. The scans end before the foreground
// and have different viewpoints, so the rails are illustrative extensions.
function drawTrack(ctx, site, x, y, size) {
    const {width:w, height:h} = ctx.canvas;
    const {vanishX, vanishY, nearX, gauge, bend = 0} = site.track;
    const scale = size / 100;
    const horizon = h * (y + (vanishY - site.y) * scale);
    const depth = h * (1 - vanishY) * scale;
    const end = (h - horizon) / depth + .02;
    // t is proportional to inverse distance. Offsets are in track gauges.
    function point(t, offset) {
        const centre = vanishX + t * (nearX - vanishX + bend * (1 - t));
        return [w * (x + (centre - site.x + t * gauge * offset) * scale), horizon + depth * t];
    }
    function strip(from, to, left, right, colour) {
        ctx.beginPath();
        ctx.moveTo(...point(from, left));
        const steps = bend ? 24 : 1;
        for (let i=1; i<=steps; i++) ctx.lineTo(...point(from + (to-from)*i/steps, left));
        for (let i=steps; i>=0; i--) ctx.lineTo(...point(from + (to-from)*i/steps, right));
        ctx.fillStyle = colour;
        ctx.fill();
    }
    // The square at Flobecq had rails set into the cobbles.
    if (!bend) {
        for (let i=0; i<32; i++) {
            const distance = .45 + i * .24;
            const t = 1 / distance;
            if (t > end + .25) continue;
            strip(t, 1/(distance+.09), -.75, .75, "#382c24a6");
            strip(t, 1/(distance+.065), -.75, .75, "#84735caa");
            strip(t, 1/(distance+.012), -.75, .75, "#d6c6a69c");
        }
    }
    for (const rail of [-.5,.5]) {
        strip(.075, end, rail-.036, rail+.036, "#251d19b8");
        strip(.075, end, rail-.023, rail+.023, "#786050");
        strip(.075, end, rail-.018, rail+.009, "#efe5c9");
    }
}

export function stationCutout(canvas, scan, slug, signal) {
    const site = stations[slug];
    const shape = new Path2D(site.outline);
    const ctx = canvas.getContext("2d");
    let x, y, size, demo, drag;
    const clamp = value => Math.max(0, Math.min(1, value));
    function start(isDemo) {
        demo = isDemo;
        x = site.x + (demo ? (site.x < .5 ? .16 : -.16) : 0);
        y = site.y;
        size = 100;
    }
    function aligned() {
        return Math.abs(x-site.x) <= .035 && Math.abs(y-site.y) <= .035 && Math.abs(size-100) <= 8;
    }
    function draw(aiming = true) {
        const w = canvas.width, h = canvas.height;
        ctx.clearRect(0, 0, w, h);
        drawTrack(ctx, site, x, y, size);
        function place(cx, cy, percent) {
            const scale = Math.min(w, h * 1.54) * site.width / site.span * percent / 100;
            ctx.translate(w * cx, h * cy);
            ctx.scale(scale, scale);
            ctx.translate(-site.centre, -site.base);
            return scale;
        }
        ctx.save();
        place(x, y, size);
        ctx.clip(shape);
        ctx.drawImage(scan, 0, 0);
        ctx.restore();
        if (demo && aiming) {
            ctx.save();
            const unit = w / canvas.clientWidth / place(site.x, site.y, 100);
            ctx.lineJoin = "round";
            ctx.lineWidth = 4 * unit;
            ctx.strokeStyle = "#231f20a8";
            ctx.stroke(shape);
            ctx.lineWidth = 2 * unit;
            ctx.strokeStyle = aligned() ? "#9affab" : "#fffdf2";
            if (!aligned()) ctx.setLineDash([6 * unit, 4 * unit]);
            ctx.stroke(shape);
            ctx.restore();
        }
    }
    function move(left, base) {
        x = clamp(left);
        y = Math.max(.15, clamp(base));
        draw();
    }
    canvas.addEventListener("pointerdown", e => {
        if (!e.isPrimary || e.button !== 0) return;
        canvas.setPointerCapture(e.pointerId);
        drag = {id:e.pointerId, x, y, startX:e.clientX, startY:e.clientY};
    }, {signal});
    canvas.addEventListener("pointermove", e => {
        if (drag?.id !== e.pointerId) return;
        move(drag.x + (e.clientX - drag.startX) / canvas.clientWidth,
             drag.y + (e.clientY - drag.startY) / canvas.clientHeight);
    }, {signal});
    canvas.addEventListener("lostpointercapture", () => { drag = null; }, {signal});
    canvas.addEventListener("keydown", e => {
        switch (e.key) {
            case "ArrowLeft": move(x-.02, y); break;
            case "ArrowRight": move(x+.02, y); break;
            case "ArrowUp": move(x, y-.02); break;
            case "ArrowDown": move(x, y+.02); break;
            case "Home": move(site.x, site.y); break;
            default: return;
        }
        e.preventDefault();
    }, {signal});
    return {start, aligned, draw, resize(percent) { size = percent; draw(); }, get size() {return size;}};
}
