// Real, navigable map of the Line 87 trail (MapLibre GL + OpenFreeMap tiles).
// journey.js owns the position along the trail ("distance" in GPX metres) and
// calls update() on every frame, so rides, the driving demo and GPS all move
// the train here. Trail coordinates are the local metres used by TrailRoute.
const STYLE = "https://tiles.openfreemap.org/styles/liberty";
const toLngLat = ([x, y]) => [x / 70600 + 3.6745, 50.745 - y / 111200];
const french = () => (document.querySelector("main.journey")?.lang || document.documentElement.lang) !== "en";
const T = (en, fr) => french() ? fr : en;

let el, map, ready, routeFeature, landmarksApi, sample, stations, names, select, stationsApi, train, ownTrain;
let distance = 0, direction = 1, follow = true, lastLeg = -1, gpsFix = null, hud, recenter, gpsDot;
let idleTimer, lastCamera = 0, heading = 0, tilt = 50, tiltButton, languageObserver;

// "Like Google Maps but less detail" (Jelle): keep streets, street names, water
// and their names, woods and parks; drop POIs, house numbers and 3D buildings.
async function simplifiedStyle() {
    const style = await (await fetch(STYLE)).json();
    const drop = new Set(["poi", "aerodrome_label", "mountain_peak", "housenumber", "aeroway", "park_label"]);
    const paint = (l, k, v) => { l.paint = { ...(l.paint || {}), [k]: v }; };
    style.layers = style.layers.filter(l => {
        const src = l["source-layer"];
        if (drop.has(src)) return false;
        if (l.type === "fill-extrusion") return false;
        if (src === "transportation" && /rail|transit|ferry|cablecar|aerialway/.test(l.id)) return false;
        return true;
    });
    for (const l of style.layers) {
        const src = l["source-layer"];
        if (l.type === "background") paint(l, "background-color", "#f3f1ea");
        else if (src === "building" && l.type === "fill") { paint(l, "fill-color", "#dcdcdc"); paint(l, "fill-outline-color", "#c8c8c8"); paint(l, "fill-opacity", 1); }
        else if (src === "water" && l.type === "fill") paint(l, "fill-color", "#9fcbe8");
        else if (src === "waterway" && l.type === "line") paint(l, "line-color", "#8cc0e3");
        else if (src === "park" && l.type === "fill") { paint(l, "fill-color", "#cfe5b4"); paint(l, "fill-opacity", .9); }
        else if (src === "landcover" && l.type === "fill") {
            const wood = /wood|forest|tree/.test(l.id);
            paint(l, "fill-color", wood ? "#b5d69b" : "#e3ecd0");
            paint(l, "fill-opacity", wood ? .9 : .6);
        }
        else if (src === "landuse" && l.type === "fill") paint(l, "fill-opacity", .35);
        else if ((src === "water_name" || src === "waterway") && l.type === "symbol") {
            paint(l, "text-color", "#2f6f9f"); paint(l, "text-halo-color", "#ffffff");
        }
    }
    return style;
}

function loadMapLibre() {
    if (window.maplibregl) return Promise.resolve(window.maplibregl);
    if (!document.querySelector("link[data-maplibre]")) {
        const css = document.createElement("link");
        css.rel = "stylesheet";
        css.href = "lib/maplibre/maplibre-gl.css";
        css.dataset.maplibre = "";
        document.head.append(css);
    }
    return new Promise((resolve, reject) => {
        const script = document.createElement("script");
        script.src = "lib/maplibre/maplibre-gl.js";
        script.onload = () => resolve(window.maplibregl);
        script.onerror = reject;
        document.head.append(script);
    });
}

const at = d => toLngLat(sample(Math.max(0, Math.min(stations.at(-1), d))));

function bearingOf([a, b], [c, d]) {
    const r = Math.PI / 180, y = Math.sin((c - a) * r) * Math.cos(d * r);
    const x = Math.cos(b * r) * Math.sin(d * r) - Math.sin(b * r) * Math.cos(d * r) * Math.cos((c - a) * r);
    return (Math.atan2(y, x) / r + 360) % 360;
}
function metres([a, b], [c, d]) {
    const r = Math.PI / 180, x = (c - a) * r * Math.cos((b + d) * r / 2), y = (d - b) * r;
    return 6371000 * Math.hypot(x, y);
}
const km = m => m < 1000 ? `${Math.round(m / 10) * 10} m` : `${(m / 1000).toFixed(1).replace(".", french() ? "," : ".")} km`;
const arrows = ["↑", "↗", "→", "↘", "↓", "↙", "←", "↖"];
const compass = { en: ["N", "NE", "E", "SE", "S", "SW", "W", "NW"], fr: ["N", "NE", "E", "SE", "S", "SO", "O", "NO"] };

function routeCoordinates() {
    const total = stations.at(-1), coords = [];
    for (let d = 0; d < total; d += 15) coords.push(at(d));
    coords.push(at(total));
    return coords;
}
function slice(from, to) {
    const a = Math.min(from, to), b = Math.max(from, to), coords = [];
    for (let d = a; d < b; d += 15) coords.push(at(d));
    coords.push(at(b));
    if (coords.length < 2) coords.push(at(b));
    return { type: "Feature", properties: {}, geometry: { type: "LineString", coordinates: coords } };
}
const empty = { type: "FeatureCollection", features: [] };

function nextIndex() {
    if (direction >= 0) {
        const i = stations.findIndex(s => s > distance + 25);
        return i < 0 ? stations.length - 1 : i;
    }
    for (let i = stations.length - 1; i >= 0; i--) if (stations[i] < distance - 25) return i;
    return 0;
}

function addLayers() {
    routeFeature = { type: "Feature", properties: {}, geometry: { type: "LineString", coordinates: routeCoordinates() } };
    map.addSource("llds-route", { type: "geojson", data: routeFeature });
    map.addSource("llds-leg", { type: "geojson", data: empty });
    map.addSource("llds-gps", { type: "geojson", data: empty });
    const z = (a, b) => ["interpolate", ["exponential", 1.6], ["zoom"], 12, a, 18, b];
    const line = { "line-join": "round", "line-cap": "round" };
    // Soft halo so the old railway reads above the base map.
    map.addLayer({ id: "llds-track-halo", type: "line", source: "llds-route", layout: line,
        paint: { "line-color": "#fffdf2", "line-width": z(8, 40), "line-opacity": .85, "line-blur": 2 } });
    // Glow on the stretch to the next stop.
    map.addLayer({ id: "llds-track-leg", type: "line", source: "llds-leg", layout: line,
        paint: { "line-color": "#e42127", "line-width": z(9, 40), "line-opacity": .35 } });
    // Ballast, sleepers and two rails: the whole line dimmed, then the stretch
    // from the player to the next stop drawn again at full strength (Jelle).
    for (const [src, alpha, tag] of [["llds-route", .4, ""], ["llds-leg", 1, "-leg"]]) {
        map.addLayer({ id: `llds-track-bed${tag}`, type: "line", source: src, layout: line,
            paint: { "line-color": "#b9a98a", "line-width": z(4, 22), "line-opacity": alpha } });
        map.addLayer({ id: `llds-track-sleepers${tag}`, type: "line", source: src, layout: { "line-join": "round", "line-cap": "butt" },
            paint: { "line-color": "#6b4a2b", "line-width": z(4.5, 20), "line-dasharray": [0.22, 0.55], "line-opacity": alpha } });
        for (const side of [-1, 1]) {
            map.addLayer({ id: `llds-track-rail${side}${tag}`, type: "line", source: src, layout: line,
                paint: { "line-color": "#3a3a3c", "line-width": z(.8, 2.6), "line-offset": z(side * 1.3, side * 6.5), "line-opacity": alpha } });
        }
    }
    // Dashed hint from the visitor's GPS to the trail when they are off it.
    map.addLayer({ id: "llds-track-gpslink", type: "line", source: "llds-gps", layout: line,
        paint: { "line-color": "#1a73e8", "line-width": 2.5, "line-dasharray": [1, 1.5] } });
}

function trainElement() {
    const box = document.createElement("div");
    box.className = "llds-train";
    box.innerHTML = `<span class="pulse"></span><span class="arrow"></span><svg viewBox="0 0 24 24" width="22" height="22" aria-hidden="true"><path fill="#fff" d="M7 3h10a3 3 0 0 1 3 3v9a3 3 0 0 1-2 2.8l1.8 2.7h-2.4L15.8 18H8.2l-1.6 2.5H4.2L6 17.8A3 3 0 0 1 4 15V6a3 3 0 0 1 3-3Zm-1 4v4h12V7Zm2 7.5a1.3 1.3 0 1 0 0 2.6 1.3 1.3 0 0 0 0-2.6Zm8 0a1.3 1.3 0 1 0 0 2.6 1.3 1.3 0 0 0 0-2.6Z"/></svg>`;
    return box;
}

// Fallback used until the 3D station module is present.
function simpleStations(lib, stops, onSelect) {
    const markers = stops.map(stop => {
        const b = document.createElement("button");
        b.className = "llds-stop";
        b.innerHTML = `<span>⌂</span><b></b>`;
        b.querySelector("b").textContent = stop.name;
        b.onclick = e => { e.stopPropagation(); onSelect(stop); };
        return new lib.Marker({ element: b, anchor: "bottom" }).setLngLat([stop.lng, stop.lat]).addTo(map);
    });
    return { update() {}, remove() { markers.forEach(m => m.remove()); } };
}

async function addStationModule(lib) {
    const stops = names.map((name, i) => {
        const [lng, lat] = at(stations[i]);
        return { id: name.toLowerCase(), name, lat, lng, order: i };
    });
    window.LLDS.stops = stops;
    const onSelect = stop => select?.(stop.order);
    try {
        const mod = window.LLDS_STATIONS ?? await import("./map-stations.js");
        stationsApi = mod.addStations(map, stops, { maplibregl: lib, route: routeFeature, onSelect, ...state() });
        try {
            window.LLDS.landmarks = await (await fetch("trails/landmarks.json")).json();
            if (mod.addLandmarks) landmarksApi = mod.addLandmarks(map, window.LLDS.landmarks, { maplibregl: lib, route: routeFeature });
        } catch (e) { console.info("No landmarks", e); }
        if (mod.addTrainMarker) {
            const [lng, lat] = at(distance);
            train = mod.addTrainMarker(map, { route: routeFeature, lng, lat, bearing: heading, snapMeters: 30, maplibregl: lib });
            ownTrain?.remove();
            ownTrain = null;
        }
    } catch (e) {
        console.info("map-stations.js not available, using simple station pins", e);
        stationsApi = simpleStations(lib, stops, onSelect);
    }
}

function state() {
    const n = nextIndex(), here = stations.findIndex(s => Math.abs(s - distance) < 60);
    const [lng, lat] = gpsFix ? [gpsFix.longitude, gpsFix.latitude] : at(distance);
    return {
        currentId: here >= 0 ? names[here].toLowerCase() : null,
        nextId: names[n].toLowerCase(),
        visitedIds: [],
        player: { lng, lat }
    };
}

function buildHud() {
    hud = document.createElement("div");
    hud.className = "llds-hud";
    hud.setAttribute("role", "status");
    recenter = document.createElement("button");
    recenter.className = "llds-recenter";
    recenter.type = "button";
    recenter.innerHTML = `<svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><circle cx="12" cy="12" r="4"/><path d="M12 2v3M12 19v3M2 12h3M19 12h3"/></svg>`;
    recenter.onclick = () => { follow = true; recenter.hidden = true; camera(true); };
    recenter.hidden = true;
    tiltButton = document.createElement("button");
    tiltButton.className = "llds-tilt";
    tiltButton.type = "button";
    const label = () => {
        tiltButton.textContent = tilt ? T("Top down", "Vue de dessus") : T("Angled view", "Vue inclinée");
    };
    tiltButton.onclick = () => {
        map.easeTo({ pitch: map.getPitch() > 0 ? 0 : 50, duration: 600 });
    };
    label();
    map.on("pitchend", () => { tilt = Math.round(map.getPitch()); label(); });
    languageObserver = new MutationObserver(() => { label(); renderHud(); });
    languageObserver.observe(el.closest("main.journey"), {attributeFilter: ["lang"]});
    el.append(hud, recenter, tiltButton);
}

function renderHud() {
    if (!hud) return;
    const n = nextIndex();
    const target = at(stations[n]);
    const from = gpsFix ? [gpsFix.longitude, gpsFix.latitude] : at(distance);
    const along = Math.abs(stations[n] - distance);
    const straight = metres(from, target);
    const b = bearingOf(from, target), sector = Math.round(b / 45) % 8;
    const there = along < 40;
    hud.innerHTML = "";
    const small = document.createElement("small");
    small.textContent = there ? T("You are at", "Vous êtes à") : T("Next stop", "Prochain arrêt");
    const strong = document.createElement("strong");
    const info = document.createElement("span");
    info.className = "dist";
    if (there) strong.textContent = names[n];
    else {
        const arrow = document.createElement("i");
        // Points from the player to the stop, relative to the rotated map.
        arrow.style.transform = `rotate(${b - map.getBearing()}deg)`;
        arrow.textContent = "↑";
        arrow.title = compass[french() ? "fr" : "en"][sector];
        strong.append(arrow, ` ${names[n]} · ${km(along)}`);
        if (gpsFix && Math.abs(straight - along) > 150) info.textContent = `${km(straight)} ${T("as the crow flies", "à vol d’oiseau")} (${compass[french() ? "fr" : "en"][sector]})`;
    }
    hud.append(small, strong, info);
    if (n !== lastLeg) lastLeg = n;
}

function camera(animate) {
    if (!map || !follow) return;
    const center = gpsFix && gpsFix.off > 40 ? [gpsFix.longitude, gpsFix.latitude] : at(distance);
    const now = performance.now();
    if (animate) map.easeTo({ center, bearing: heading, pitch: tilt, zoom: Math.max(map.getZoom(), 15), duration: 800 });
    else if (!map.isEasing() && now - lastCamera > 30) { lastCamera = now; map.jumpTo({ center, bearing: heading }); }
}

export async function start(container, sampleFn, stationDistances, stationNames, onSelect, initial = 0) {
    dispose();
    el = container;
    sample = sampleFn;
    stations = stationDistances;
    names = stationNames;
    select = onSelect;
    distance = initial;
    window.LLDS = { map: null, stops: [], route: null, onMapReady(cb) { ready ? cb(map) : (this._queue ??= []).push(cb); } };
    let lib;
    try { lib = await loadMapLibre(); }
    catch (e) { console.error("MapLibre failed to load", e); el.classList.add("failed"); return; }
    if (el !== container) return;
    let style = STYLE;
    try { style = await simplifiedStyle(); } catch (e) { console.warn("Using the full map style", e); }
    if (el !== container) return;
    heading = bearingOf(at(distance), at(distance + 120 * direction));
    map = new lib.Map({
        container: el, style, center: at(distance), zoom: 15.2, pitch: tilt, bearing: heading,
        maxPitch: 70, attributionControl: { compact: true }, dragRotate: true, touchPitch: true
    });
    buildHud();
    const own = trainElement();
    ownTrain = new lib.Marker({ element: own, rotationAlignment: "map", pitchAlignment: "map" }).setLngLat(at(distance)).addTo(map);
    gpsDot = new lib.Marker({ element: Object.assign(document.createElement("div"), { className: "llds-gps" }) }).setLngLat(at(distance));
    // Panning, rotating or tilting leaves follow mode; 10 s without touching
    // the map (or the Position button) eases back into it.
    const manual = () => {
        if (follow) { follow = false; recenter.hidden = false; }
        clearTimeout(idleTimer);
        idleTimer = setTimeout(() => { follow = true; if (recenter) recenter.hidden = true; camera(true); }, 10000);
    };
    map.on("zoomstart", e => e.originalEvent && manual());
    map.on("pitchstart", e => e.originalEvent && manual());
    map.on("dragstart", manual);
    map.on("rotatestart", e => e.originalEvent && manual());
    map.on("rotate", renderHud);
    map.on("load", async () => {
        if (map?.getContainer() !== el) return;
        addLayers();
        window.LLDS.map = map;
        window.LLDS.route = routeFeature;
        ready = true;
        update(distance, direction, false);
        await addStationModule(lib);
        for (const cb of window.LLDS._queue ?? []) cb(map);
        window.LLDS._queue = [];
    });
    renderHud();
}

export function update(d, dir) {
    if (!map) return;
    distance = d;
    if (dir) direction = dir;
    // Trail-up (Jelle): the next 120 m of track always points up the screen.
    const ahead = bearingOf(at(d), at(d + 120 * direction));
    // Smooth the heading so the map does not twitch on tight curves.
    const delta = ((ahead - heading + 540) % 360) - 180;
    heading = (heading + delta * .15 + 360) % 360;
    const pos = at(d);
    ownTrain?.setLngLat(pos).setRotation(heading);
    train?.setPosition({ lng: pos[0], lat: pos[1] }, heading);
    if (ready) {
        const n = nextIndex();
        map.getSource("llds-leg").setData(slice(distance, stations[n]));
        stationsApi?.update?.(state());
        if (gpsFix) {
            gpsFix.off = metres([gpsFix.longitude, gpsFix.latitude], pos);
            gpsDot.getElement().classList.toggle("near", gpsFix.off <= 30);
            map.getSource("llds-gps").setData(gpsFix.off > 30
                ? { type: "Feature", properties: {}, geometry: { type: "LineString", coordinates: [[gpsFix.longitude, gpsFix.latitude], pos] } }
                : empty);
        }
    }
    camera(false);
    renderHud();
}

// Raw GPS fix from journey.locate (null when tracking stops).
export function gps(coords) {
    if (!map) return;
    if (!coords) {
        gpsFix = null;
        gpsDot?.remove();
        if (ready) map.getSource("llds-gps").setData(empty);
        renderHud();
        return;
    }
    const pos = [coords.longitude, coords.latitude];
    gpsFix = { longitude: coords.longitude, latitude: coords.latitude, accuracy: coords.accuracy, off: metres(pos, at(distance)) };
    // Within ~30 m the locomotive on the track is the position; further away
    // the real fix is shown faded so side streets stay truthful (see update).
    gpsDot.setLngLat(pos).addTo(map);
    gpsDot.getElement().style.setProperty("--acc", Math.min(80, Math.max(14, coords.accuracy / 2)) + "px");
    train?.setAccuracy?.(coords.accuracy);
    follow = true;
    if (recenter) recenter.hidden = true;
    update(distance, direction);
}

export function resize() {
    map?.resize();
    camera(true);
}

export function dispose() {
    clearTimeout(idleTimer);
    stationsApi?.remove?.();
    landmarksApi?.remove?.();
    train?.remove?.();
    ownTrain?.remove();
    gpsDot?.remove();
    hud?.remove();
    recenter?.remove();
    languageObserver?.disconnect();
    tiltButton?.remove();
    map?.remove();
    map = stationsApi = landmarksApi = train = ownTrain = gpsDot = hud = recenter = tiltButton = gpsFix = null;
    ready = false;
    follow = true;
    lastLeg = -1;
    if (window.LLDS) window.LLDS.map = null;
}
