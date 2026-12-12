import { surface } from "./scenery.js";

async function loadBoiler() {
    const url = new URL("../train/boiler.png", import.meta.url);
    if (typeof createImageBitmap === "undefined") {
        const image = new Image();
        image.src = url.href;
        await image.decode();
        return image;
    }
    const response = await fetch(url);
    if (!response.ok) throw Error(response.statusText);
    return createImageBitmap(await response.blob());
}

// Match the silhouette of the Blender render during loading or if offline.
function paintFallback(c) {
    c.scale(c.canvas.width / 310, c.canvas.height / 200);
    const jacket = c.createLinearGradient(64, 0, 246, 0);
    for (const [at, color] of [[0,"#102d28"],[.28,"#517c68"],[.52,"#28594d"],[1,"#112b25"]]) {
        jacket.addColorStop(at, color);
    }
    c.fillStyle = "#18362e";
    c.beginPath();
    c.moveTo(77, 114); c.lineTo(233, 114); c.lineTo(280, 200); c.lineTo(30, 200);
    c.fill();
    c.fillStyle = "#252929";
    c.fillRect(139, 10, 32, 54);
    c.fillStyle = "#b47638";
    c.fillRect(134, 9, 42, 8);
    c.strokeStyle = "#c19352";
    c.lineWidth = 5;
    c.beginPath();
    c.moveTo(0, 200); c.lineTo(84, 80);
    c.moveTo(310, 200); c.lineTo(226, 80);
    c.stroke();
    c.fillStyle = jacket;
    c.beginPath();
    c.moveTo(63, 200); c.lineTo(111, 77);
    c.bezierCurveTo(120, 45, 190, 45, 199, 77);
    c.lineTo(247, 200); c.fill();
    for (const y of [81, 132, 181]) {
        const r = 43 + (y - 80) * .38;
        c.beginPath();
        c.ellipse(155, y + 20, r, 30, 0, Math.PI, 2 * Math.PI);
        c.stroke();
    }
}

// One decode and one scaled foreground per viewport. Only steam and suspension
// change during a ride. Pixel-aligned blits avoid resampling the boiler at speed.
export function createCabLayer(invalidate = () => {}) {
    let image, layer;
    loadBoiler().then(result => {
        image = result;
        layer = null;
        invalidate();
    }, () => { /* Keep the painted boiler if fetching or decoding fails. */ });

    const steam = surface(96, 96);
    const c = steam.getContext("2d");
    const gradient = c.createRadialGradient(48, 48, 4, 48, 48, 48);
    gradient.addColorStop(0, "#fffaec");
    gradient.addColorStop(.42, "#fffdf2b3");
    gradient.addColorStop(1, "#ffffff00");
    c.fillStyle = gradient;
    c.fillRect(0, 0, 96, 96);

    return function drawCab(ctx, w, h, ratio, time, moving) {
        const width = Math.max(1, Math.round(Math.min(w * .96, h * .7) * ratio));
        if (layer?.width !== width) {
            layer = surface(width, Math.max(1, Math.round(width * 720 / 1116)));
            const paint = layer.getContext("2d");
            if (image) {
                paint.imageSmoothingQuality = "high";
                paint.drawImage(image, 0, 0, width, layer.height);
            } else paintFallback(paint);
        }
        const t = time / 1000;
        const scale = width / 350;
        const bob = moving ? Math.round((Math.sin(t * 15) + .4 * Math.sin(t * 7)) * scale) : 0;
        const left = Math.round((ctx.canvas.width - width) / 2);
        const top = ctx.canvas.height - layer.height + Math.ceil(2 * scale) + bob;

        ctx.save();
        ctx.resetTransform();
        ctx.drawImage(layer, left, top);
        // The chimney mouth is centred 36px from the top of the 1116 x 720 render.
        const cx = left + width * .5, cy = top + layer.height * .05;
        for (let i = 0; i < 8; i++) {
            const age = (t * (moving ? .83 : .42) + i / 8) % 1;
            const x = cx + age * (42 + Math.sin(t * 2 - age * 4) * 18) * scale;
            const y = cy - age * (moving ? 128 : 85) * scale;
            const r = (17 + 47 * age) * scale;
            ctx.globalAlpha = .52 * (1 - age);
            ctx.drawImage(steam, x - r, y - r, 2 * r, 2 * r);
        }
        ctx.restore();
    };
}
