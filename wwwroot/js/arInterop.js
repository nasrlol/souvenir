// The web and native hosts both serve the same bundled archive.
window.arHistorique = (() => {
    const key = "souvenir.archive.station";
    let cancel;
    function stop() { cancel?.(); }

    async function initialize() {
        let station = "";
        try { station = localStorage.getItem(key) || ""; } catch {}
        try {
            const response = await fetch("data/index-medias.json");
            if (response.ok) {
                const paths = await response.json();
                const media = paths.filter(p => typeof p === "string")
                    .map(p => p.replaceAll("\\", "/"))
                    .filter(p => /^(?:puzzles\/img|trails|gallery)\/[\w-]+\.(?:jpg|png|webp)$/i.test(p));
                return { station, media };
            }
        } catch { /* The core catalogue is available offline. */ }
        return { station, media: [] };
    }

    function remember(slug) {
        stop();
        localStorage.setItem(key, slug);
    }

    // Reuse the phone's foreground-only adapter. Dispose the watch after
    // the first fix; never store the coordinates or the GPS-derived selection.
    function position() {
        stop();
        const gps = window.souvenirGPS ?? navigator.geolocation;
        if (!gps) return null;
        return new Promise(resolve => {
            let watch;
            function finish(result) {
                if (cancel !== abort) return;
                cancel = null;
                if (watch != null) gps.clearWatch(watch);
                clearTimeout(timer);
                window.removeEventListener("pagehide",abort);
                resolve(result);
            }
            const abort = cancel = () => finish(null);
            const timer = setTimeout(abort, 16000);
            window.addEventListener("pagehide",abort);
            try {
                watch = gps.watchPosition(({coords}) =>
                    finish([coords.latitude, coords.longitude, coords.accuracy]), abort,
                    {enableHighAccuracy:true, maximumAge:2000, timeout:15000});
            } catch { abort(); }
        });
    }

    return { initialize, remember, position, stop };
})();
