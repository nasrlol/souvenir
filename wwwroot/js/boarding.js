import { moveFocus } from "./player.js";

export function focusSheet() { moveFocus("sheet"); }

// Request just one fix. Release the native provider even if the player leaves
// the picker with the permission prompt still open.
let finish;
export function cancel() { finish?.(null); }

export function position() {
    cancel();
    const provider = window.souvenirGPS ?? navigator.geolocation;
    if (!provider) return null;
    return new Promise(resolve => {
        let id;
        const timer = setTimeout(() => done(null), 15000);
        const done = result => {
            if (finish !== done) return;
            finish = null;
            clearTimeout(timer);
            if (id != null) provider.clearWatch(id);
            document.removeEventListener("visibilitychange", cancel);
            resolve(result);
        };
        finish = done;
        document.addEventListener("visibilitychange", cancel);
        try {
            id = provider.watchPosition(({coords}) => {
                const fix = [coords.latitude, coords.longitude, coords.accuracy];
                done(fix.every(Number.isFinite) ? fix : null);
            }, () => done(null), {enableHighAccuracy: true, maximumAge: 30000, timeout: 12000});
        } catch { done(null); }
    });
}

// A north-up overview in the same local metre projection as GpxParser.
export async function drawOverview(canvas, bytes, stations, position) {
    try {
        const {preloadAtlas, drawLand} = await import("./atlas.js");
        await preloadAtlas();
        if (!canvas.isConnected) return "cancelled";
        const c = canvas.getContext("2d");
        const track = new Float32Array(bytes.buffer, bytes.byteOffset, bytes.byteLength/4);
        const w = 360, h = 220;
        const scale = (w-92) / (track.at(-3)-track[0]);
        const tx = 46 - track[0]*scale, ty = 80 - track[1]*scale;
        const project = (lat,lon) => [
            tx + (lon-3.6745)*70600*scale, ty + (50.745-lat)*111200*scale
        ];
        c.setTransform(canvas.width/w,0,0,canvas.height/h,0,0);
        drawLand(c,w,h,scale,0,tx,ty,scale);
        const route = new Path2D();
        for (let i=0; i<track.length; i+=3)
            route.lineTo(tx+track[i]*scale,ty+track[i+1]*scale);
        c.strokeStyle = "#fffdf2";
        c.lineWidth = 7;
        c.stroke(route);
        c.strokeStyle = "#bd2027";
        c.lineWidth = 3.5;
        c.stroke(route);

        c.textAlign = "center";
        c.font = "bold 12px Inter, system-ui";
        for (const [i,stop] of stations.entries()) {
            const [x,y] = project(stop.latitude,stop.longitude);
            const color = i === 0 ? "#bd2027" : "#282421";
            c.save();
            c.translate(x,y);
            const pin = new Path2D("M0 0 C-2 -4 -10 -10 -10 -16 A10 10 0 1 1 10 -16 C10 -10 2 -4 0 0Z");
            c.lineWidth = 3;
            c.strokeStyle = "#fffdf2";
            c.stroke(pin);
            c.fillStyle = color;
            c.fill(pin);
            c.fillStyle = "#fffdf2";
            c.beginPath();
            c.arc(0,-16,4,0,Math.PI*2);
            c.fill();
            const top = i < 2 ? -53 : 12;
            const width = c.measureText(stop.name).width+16;
            c.beginPath();
            c.roundRect(-width/2,top,width,22,6);
            c.fillStyle = color;
            c.fill();
            c.fillStyle = "#fffdf2";
            c.fillText(stop.name,0,top+15);
            c.restore();
        }
        c.fillStyle = "#36382b";
        c.font = "bold 11px system-ui";
        c.fillText("N",w-18,18);
        c.fill(new Path2D("M342 21 L348 37 L342 34 L336 37Z"));
        c.fillRect(14,h-14,scale*2000,2);
        c.fillText("2 km",14+scale*1000,h-19);
        if (position) {
            const [x,y] = project(...position);
            if (x<0 || y<0 || x>w || y>h) return "outside";
            c.beginPath();
            c.arc(x,y,13,0,2*Math.PI);
            c.fillStyle = "#1269e24d";
            c.fill();
            c.beginPath();
            c.arc(x,y,6,0,2*Math.PI);
            c.fillStyle = "#095ed1";
            c.fill();
            c.strokeStyle = "white";
            c.lineWidth = 2.5;
            c.stroke();
        }
        return "ready";
    } catch (error) {
        console.warn("Route overview unavailable",error);
        return "failed";
    }
}
