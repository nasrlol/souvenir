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
                // StationFilms maps the original films to their confirmed stops.
                // Only local scans belong in the archive's image carousel.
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

    function focus(archive, target) {
        const selector = target === "Postcards" ? ".sheet .back" : `[data-panel="${target}"]`;
        archive.querySelector(selector)?.focus();
    }

    // Reuse the phone's foreground-only adapter. Dispose the watch after
    // the first fix; never store the coordinates or the GPS-derived selection.
    function position() {
        stop();
        const gps = window.souvenirGPS ?? navigator.geolocation;
        if (!gps) return null;
        return new Promise(resolve => {
            let watch;
            function clear() {
                if (watch == null) return;
                try { gps.clearWatch(watch); } catch { /* The phone may have revoked access. */ }
                watch = null;
            }
            function finish(result) {
                if (cancel !== abort) return;
                cancel = null;
                clear();
                clearTimeout(timer);
                window.removeEventListener("pagehide", abort);
                window.removeEventListener("visibilitychange", onVisibility);
                resolve(result);
            }
            function onVisibility() {
                if (document.hidden) abort();
            }
            const abort = cancel = () => finish(null);
            const timer = setTimeout(abort, 16000);
            window.addEventListener("pagehide", abort);
            window.addEventListener("visibilitychange", onVisibility);
            try {
                watch = gps.watchPosition(({coords}) => {
                    const { latitude, longitude, accuracy } = coords;
                    const fix = [latitude, longitude, accuracy];
                    if (fix.every(Number.isFinite) && Math.abs(latitude) <= 90 &&
                        Math.abs(longitude) <= 180 && accuracy >= 0)
                        finish(fix);
                    else abort();
                }, abort, {enableHighAccuracy:true, maximumAge:2000, timeout:15000});
                // Some phone adapters report permission denial synchronously.
                if (cancel !== abort) clear();
            } catch { abort(); }
        });
    }

    return { initialize, remember, position, stop, focus };
})();
