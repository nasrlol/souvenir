// Outlines follow the original Comparison scans in StationViews.cs, in source
// pixels, with the anchor (centre, base) at the bottom of the building.
//
// The rails are measured on the same scans, so the track keeps the angle it
// has on the postcard and moves and scales with the building as one piece.
// Straight track: each rail is [near x, near y, far x, far y]. Their crossing
// is the vanishing point. Curved track: quadratic Béziers [far, control, near].
//
// The live camera starts from the postcard's own framing (object-position as
// in history.css). The demo maps the scan onto the recent photo with
// photo = offset + scale × scan, matching the vanishing point of the path where
// the viewpoints agree. These placements are illustrative where the station
// is gone.
const stations = {
    ellezelles: {
        rails:[[472,975,530,902],[700,975,657,900]],
        demo:{offset:[383,0], scale:.6},
        centre:1171, base:939,
        outline:`M731 725 L841 649 984 640 985 446 970 429 1131 259 1167 260
            1185 246 1185 212 1182 208 1193 196 1242 198 1237 211
            1279 186 1279 120 1272 115 1289 96 1366 99 1359 111 1359 135
            1399 112 1612 269 1612 940 1520 935 1277 902 1142 891
            1030 874 990 878 902 879 900 728 847 727 847 867 843 867
            843 727 807 727 807 746 803 746 803 727 793 751 792 866
            788 866 789 751 776 727 Z`
    },
    // The square photograph was taken from the postcard's viewpoint.
    flobecq: {
        curves:[[455,410,470,462,864,522],[448,414,462,474,864,536]],
        demo:{offset:[0,0], scale:1},
        centre:167, base:427,
        outline:`M14 285 L25 284 109 227 119 232 119 213 111 205 121 205
            196 153 272 203 281 203 321 229 315 235 315 303 321 303
            321 398 218 418 215 438 185 443 163 446 165 419 118 425
            116 452 87 455 85 429 20 432 20 295 Z`
    },
    // The postcard looks across the track, about 20° right of the line.
    ogy: {
        rails:[[715,815,0,611],[715,957,0,622]], position:.33,
        demo:{offset:[845,265], scale:.75},
        centre:403, base:647,
        outline:`M91 503 L191 451 221 449 219 345 209 335 276 280 289 280
            289 258 287 257 292 254 328 256 329 234 326 233 330 230
            356 233 355 242 417 203 529 289 552 292 545 304 536 307
            537 327 596 301 715 392 711 398 708 412 716 411 716 646
            579 630 465 625 210 610 210 509 195 508 195 607 192 607
            192 508 177 507 177 614 173 614 173 507 166 526 165 613
            142 616 144 526 134 506 Z`
    }
};

const GAUGE = 1.435, TIE_GAP = .6, TIE_WIDTH = .25;
// Shadow, web and polished head, as fractions of the gauge either side of the rail.
const RAIL_LAYERS = [[-.036,.036,"#251d19b8"],[-.023,.023,"#786050"],[-.018,.009,"#efe5c9"]];

function crossing([ax,ay,bx,by], [cx,cy,dx,dy]) {
    const rx = bx-ax, ry = by-ay, sx = dx-cx, sy = dy-cy;
    const t = ((cx-ax)*sy - (cy-ay)*sx) / (rx*sy - ry*sx);
    return [ax + t*rx, ay + t*ry];
}

// Geometry in scan pixels, worked out once per scan size.
function straightTrack(site, scan) {
    const [a, b] = site.rails;
    const vanish = crossing(a, b);
    const width = scan.naturalWidth || 1, height = scan.naturalHeight || 1;
    // Assume a level camera with its axis at the centre of the scan. Sleepers
    // run towards the horizon point for the direction at right angles to the track.
    const focal = .95 * Math.max(width, height), offset = vanish[0] - width/2;
    const across = Math.abs(offset) < 1 ? [1, 0]
        : [width/2 - focal*focal/offset - a[0], vanish[1] - a[1]];
    const nearA = [a[0], a[1]];
    const nearB = crossing([...nearA, nearA[0]+across[0], nearA[1]+across[1]], b);
    const gauge = Math.hypot(nearB[0]-nearA[0], nearB[1]-nearA[1]);
    // t is the inverse distance, 1 at the measured near points.
    return {vanish, nearA, nearB, gap: TIE_GAP/GAUGE * gauge/focal, tie: TIE_WIDTH/GAUGE * gauge/focal};
}

function drawStraight(ctx, track, map) {
    const {width:w, height:h} = ctx.canvas;
    const V = map(track.vanish), A = map(track.nearA), B = map(track.nearB);
    const G = [B[0]-A[0], B[1]-A[1]];
    // u runs across the track, 0 on rail A and 1 on rail B.
    const at = (t, u) => [V[0] + t*(A[0]-V[0] + u*G[0]), V[1] + t*(A[1]-V[1] + u*G[1])];
    function quad(t0, t1, u0, u1, colour) {
        ctx.beginPath();
        ctx.moveTo(...at(t0,u0));
        ctx.lineTo(...at(t1,u0));
        ctx.lineTo(...at(t1,u1));
        ctx.lineTo(...at(t0,u1));
        ctx.fillStyle = colour;
        ctx.fill();
    }
    // Follow both outer edges until they leave the canvas.
    const margin = Math.hypot(...G) + 8;
    let end = 0;
    for (const u of [-.3, 1.3]) {
        const d = [A[0]-V[0] + u*G[0], A[1]-V[1] + u*G[1]];
        let exit = Infinity;
        for (const [p, v, lo, hi] of [[V[0], d[0], -margin, w+margin], [V[1], d[1], -margin, h+margin]]) {
            if (v > 1e-9) exit = Math.min(exit, (hi-p)/v);
            else if (v < -1e-9) exit = Math.min(exit, (lo-p)/v);
        }
        end = Math.max(end, exit);
    }
    if (!isFinite(end) || end <= 0) return;
    const gauge = Math.hypot(...G);
    const start = Math.min(end/2, 1.2 / gauge);
    const reach = Math.hypot(A[0]-V[0], A[1]-V[1]);
    for (let d = 1/end; d < 1/start; d += track.gap) {
        const t = 1/d, next = 1/(d + track.tie);
        // Stop where sleepers would merge into a smudge near the horizon.
        if (reach * (t - 1/(d+track.gap)) < 3) break;
        quad(t, next, -.3, 1.3, "#382c24a6");
        quad(t, 1/(d + track.tie*.7), -.3, 1.3, "#84735caa");
        quad(t, 1/(d + track.tie*.15), -.3, 1.3, "#d6c6a69c");
    }
    for (const rail of [0, 1]) {
        for (const [from, to, colour] of RAIL_LAYERS) {
            quad(start, end, rail + from, rail + to, colour);
        }
    }
}

// Tram rails set into the cobbles of a square, without sleepers.
function drawCurves(ctx, curves, map) {
    const {width:w, height:h} = ctx.canvas;
    const steps = 40, reach = 2 * Math.hypot(w, h);
    const lines = curves.map(([x0,y0,cx,cy,x1,y1]) => {
        const points = [];
        for (let i=0; i<=steps; i++) {
            const t = i/steps, s = 1-t;
            points.push(map([s*s*x0 + 2*s*t*cx + t*t*x1, s*s*y0 + 2*s*t*cy + t*t*y1]));
        }
        // Continue straight past the near edge of the scan.
        const [px, py] = points[steps-1], [qx, qy] = points[steps];
        const length = Math.hypot(qx-px, qy-py) || 1;
        points.push([qx + (qx-px)/length*reach, qy + (qy-py)/length*reach]);
        return points;
    });
    // Grooved rails read wider than their gauge suggests, and the square is
    // far enough away that they would otherwise vanish.
    const gauges = lines[0].map((p, i) => Math.max(w/12, 3 * Math.hypot(p[0]-lines[1][i][0], p[1]-lines[1][i][1])));
    for (const line of lines) {
        const normals = line.map((p, i) => {
            const [ax, ay] = line[Math.max(0, i-1)], [bx, by] = line[Math.min(line.length-1, i+1)];
            const length = Math.hypot(bx-ax, by-ay) || 1;
            return [(ay-by)/length, (bx-ax)/length];
        });
        for (const [from, to, colour] of RAIL_LAYERS) {
            ctx.beginPath();
            line.forEach((p, i) => ctx.lineTo(p[0] + normals[i][0]*from*gauges[i], p[1] + normals[i][1]*from*gauges[i]));
            for (let i=line.length-1; i>=0; i--) {
                ctx.lineTo(line[i][0] + normals[i][0]*to*gauges[i], line[i][1] + normals[i][1]*to*gauges[i]);
            }
            ctx.fillStyle = colour;
            ctx.fill();
        }
    }
}

export function stationCutout(canvas, scan, photo, slug, signal) {
    const site = stations[slug];
    const shape = new Path2D(site.outline);
    const ctx = canvas.getContext("2d");
    let track, dx, dy, size, demo, drag;
    const clamp = value => Math.max(0, Math.min(1, value));
    // Where the anchor sits, in canvas fractions, and canvas pixels per scan pixel.
    function reference() {
        const w = canvas.width, h = canvas.height;
        const cover = (iw, ih) => Math.max(w/iw, h/ih);
        if (demo && photo.naturalWidth) {
            const {offset:[ox, oy], scale} = site.demo;
            const k = cover(photo.naturalWidth, photo.naturalHeight);
            const left = (w - photo.naturalWidth*k)/2, top = (h - photo.naturalHeight*k)/2;
            return {x:(left + (ox + site.centre*scale)*k)/w, y:(top + (oy + site.base*scale)*k)/h, scale:scale*k};
        }
        const k = cover(scan.naturalWidth, scan.naturalHeight);
        const left = (w - scan.naturalWidth*k)/2, top = (h - scan.naturalHeight*k)*(site.position ?? .5);
        return {x:(left + site.centre*k)/w, y:(top + site.base*k)/h, scale:k};
    }
    function start(isDemo) {
        demo = isDemo;
        // The demo starts beside the outline, towards the middle, once the
        // canvas has a size.
        dx = demo ? NaN : 0;
        dy = 0;
        size = 100;
    }
    function aligned() {
        return Math.abs(dx) <= .035 && Math.abs(dy) <= .035 && Math.abs(size-100) <= 8;
    }
    function draw(aiming = true) {
        const w = canvas.width, h = canvas.height;
        ctx.clearRect(0, 0, w, h);
        if (!w || !h) return;
        const ref = reference();
        if (isNaN(dx)) dx = ref.x > .5 ? -.16 : .16;
        const x = ref.x + dx, y = ref.y + dy, scale = ref.scale * size / 100;
        const map = ([sx, sy]) => [w*x + (sx - site.centre)*scale, h*y + (sy - site.base)*scale];
        if (site.rails) drawStraight(ctx, track ??= straightTrack(site, scan), map);
        else drawCurves(ctx, site.curves, map);
        function place(cx, cy, s) {
            ctx.translate(w * cx, h * cy);
            ctx.scale(s, s);
            ctx.translate(-site.centre, -site.base);
        }
        ctx.save();
        place(x, y, scale);
        ctx.clip(shape);
        ctx.drawImage(scan, 0, 0);
        ctx.restore();
        if (demo && aiming) {
            ctx.save();
            place(ref.x, ref.y, ref.scale);
            const unit = w / canvas.clientWidth / ref.scale;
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
    // Keep the anchor on the canvas, whatever the reference.
    function move(nx, ny) {
        const ref = reference();
        dx = clamp(ref.x + nx) - ref.x;
        dy = Math.max(.15, clamp(ref.y + ny)) - ref.y;
        draw();
    }
    canvas.addEventListener("pointerdown", e => {
        if (!e.isPrimary || e.button !== 0) return;
        canvas.setPointerCapture(e.pointerId);
        drag = {id:e.pointerId, dx, dy, startX:e.clientX, startY:e.clientY};
    }, {signal});
    canvas.addEventListener("pointermove", e => {
        if (drag?.id !== e.pointerId) return;
        move(drag.dx + (e.clientX - drag.startX) / canvas.clientWidth,
             drag.dy + (e.clientY - drag.startY) / canvas.clientHeight);
    }, {signal});
    canvas.addEventListener("lostpointercapture", () => { drag = null; }, {signal});
    canvas.addEventListener("keydown", e => {
        switch (e.key) {
            case "ArrowLeft": move(dx-.02, dy); break;
            case "ArrowRight": move(dx+.02, dy); break;
            case "ArrowUp": move(dx, dy-.02); break;
            case "ArrowDown": move(dx, dy+.02); break;
            case "Home": move(0, 0); break;
            default: return;
        }
        e.preventDefault();
    }, {signal});
    return {start, aligned, draw, resize(percent) { size = percent; draw(); }, get size() {return size;}};
}
