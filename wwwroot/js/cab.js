// A forward view over the boiler. Distances are in model units from the cab.
// Draw far to near so the jacket and fittings occlude the running boards.
export function drawCab(ctx, w, h, time, moving) {
    if (!w || !h) return;
    const t = time / 1000;
    const focal = Math.min(h * .72, w * 1.06);
    const scale = focal / 390;
    const horizon = h * .34;
    const lens = h * .69;
    const eye = 4.2;
    const bob = moving ? Math.sin(t * 15) * scale * .85 : 0;
    const project = (x, y, z) => [w / 2 + x * focal / z, horizon + (eye - y) * lens / z + bob];
    function path(points, color, width = 0) {
        ctx.beginPath();
        for (const point of points) ctx.lineTo(...point);
        if (width) {
            ctx.lineWidth = width * scale;
            ctx.strokeStyle = color;
            ctx.stroke();
        } else {
            ctx.closePath();
            ctx.fillStyle = color;
            ctx.fill();
        }
    }
    function finish(x, y, z, radius, shades) {
        const [cx] = project(x, y, z);
        const r = radius * focal / z;
        const gradient = ctx.createLinearGradient(cx - r, 0, cx + r, 0);
        for (const [stop, color] of shades) gradient.addColorStop(stop, color);
        return gradient;
    }
    const brass = [[0,'#805031'],[.12,'#dc9c4a'],[.28,'#fff0aa'],[.42,'#edbb63'],[.72,'#b16931'],[.92,'#ffcb71'],[1,'#774127']];
    const steel = [[0,'#142124'],[.16,'#3f5054'],[.3,'#627274'],[.46,'#344449'],[.8,'#102022'],[1,'#324044']];
    const enamel = [[0,'#143734'],[.08,'#265c52'],[.25,'#4e8e75'],[.42,'#31715e'],[.7,'#18483e'],[.95,'#0d2f2c'],[1,'#152e2a']];
    const near = 2.5, far = 5.15;
    function arch(z, radius) {
        const points = [];
        for (let i = 0; i <= 32; i++) {
            const angle = Math.PI * i / 32;
            points.push(project(-Math.cos(angle) * radius, Math.sin(angle) * radius, z));
        }
        return points;
    }
    function hoop(z, thickness, radius, material) {
        path([...arch(z, radius), ...arch(z - thickness, radius).reverse()], finish(0, 0, z, radius, material));
    }
    // A circular rim in the horizontal plane, seen from above.
    function rim(y, z, radius) {
        const points = [];
        for (let i = 0; i <= 32; i++) {
            const angle = 2 * Math.PI * i / 32;
            points.push(project(radius * Math.cos(angle), y, z + radius * Math.sin(angle)));
        }
        return points;
    }
    function pipe(z, y, r, top, upper, material) {
        const base = rim(y, z, r), lip = rim(top, z, upper);
        path([...base.slice(16), ...lip.slice(16).reverse()], finish(0, y, z, Math.max(r, upper), material));
        path(lip, finish(0, y, z, upper, material));
    }

    ctx.save();
    ctx.lineJoin = ctx.lineCap = 'round';
    for (const s of [-1, 1]) {
        path([project(s * .75, .1, far), project(s * 1.58, .1, far),
              project(s * 1.58, .1, near), project(s * .75, .1, near)], '#233635');
        for (let z = far; z > near; z -= .16) {
            path([project(s * .9, .1, z), project(s * 1.56, .1, z)], '#42534e', 1);
        }
        path([project(s * 1.58, .1, far),project(s * 1.58, .1, near)], '#853c2e', 6);
        path([project(s * 1.58, .12, far),project(s * 1.58, .12, near)], '#e88e57', 1.7);
    }

    hoop(far, far - near, 1.06, enamel);
    hoop(far, .55, 1.07, steel);
    for (const z of [4.65, 3.99, 3.35]) {
        hoop(z, .093, 1.09, steel);
        hoop(z, .05, 1.095, brass);
        path(arch(z, 1.095), '#ffe7a9', .85);
        const rivets = arch(z - .035, 1.096);
        for (let i = 2; i < 32; i += 4) {
            const [x,y] = rivets[i];
            ctx.fillStyle = '#724621';
            ctx.beginPath();
            ctx.arc(x, y, scale * 1.25, 0, Math.PI * 2);
            ctx.fill();
        }
    }

    const stack = 4.92;
    pipe(stack, 1.025, .32, 1.16, .2, steel);
    pipe(stack, 1.15, .205, 1.66, .22, steel);
    pipe(stack, 1.58, .235, 1.65, .235, brass);
    pipe(stack, 1.65, .22, 1.89, .325, steel);
    pipe(stack, 1.89, .345, 1.97, .345, brass);
    path(rim(1.97, stack, .29), '#101d20');
    const [cx, cy] = project(0, 1.97, stack);
    for (let i = 0; i < 7; i++) {
        const age = ((t * (moving ? .78 : .39) + i / 7) % 1);
        const x = cx + age * (26 + Math.sin(t * 2 - age * 4) * 17) * scale;
        const y = cy - age * (moving ? 106 : 76) * scale;
        const radius = (8 + 34 * age) * scale;
        const puff = ctx.createRadialGradient(x, y, radius * .4, x, y, radius);
        puff.addColorStop(0, 'rgba(255,251,225,' + .46 * (1 - age) + ')');
        puff.addColorStop(1, 'rgba(255,255,255,0)');
        ctx.fillStyle = puff;
        ctx.fillRect(x - radius, y - radius, 2 * radius, 2 * radius);
    }

    // Brass steam dome and handrails.
    pipe(4.18, 1.01, .31, 1.12, .255, steel);
    pipe(4.18, 1.12, .24, 1.32, .24, brass);
    pipe(4.18, 1.32, .24, 1.4, .16, brass);
    for (const s of [-1,1]) {
        for (const z of [5,4.4,3.8,3.2]) {
            const post = [project(s * 1.37,.1,z), project(s * 1.37,.87,z)];
            path(post,'#1b2b29', 5);
            path(post,'#ac773e', 2);
        }
        const rail = y => [project(s * 1.37,y,5), project(s * 1.37,y,near)];
        path(rail(.87),'#563a27', 8);
        path(rail(.88),'#d49649', 5.5);
        path(rail(.9),'#ffedaa', 1.9);
    }
    ctx.restore();
}
