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
