import { drawAtlas, preloadAtlas } from "./atlas.js";
import { createCab } from "./cab-renderer.js";
import { createExplore } from "./explore.js";
import { locomotive } from "./locomotive.js";
import { unlockRail, startRail, stopRail, updateRail, disposeRail } from "./rail-sound.js";
import { stopVoice } from "./voice.js";
import * as realMap from "./realmap.js";

let host, canvas, viewport, observer, track, stations, cab, explore, overview;
let mode, distance, destination, direction, reverseLine, moving, automatic, sound, frame, watch;
let width, height, density, atlasRequested, demo;
let heldRide;

function sample(d) {
    let lo = 0, hi = track.length - 1;
    while (hi - lo > 1) {
        const mid = (lo + hi) >> 1;
        if (track[mid][2] < d) lo = mid;
        else hi = mid;
    }
    const [x,y,start] = track[lo], [u,v,end] = track[hi];
    const f = Math.max(0, Math.min(1, (d - start) / (end - start)));
    return [x + f*(u-x), y + f*(v-y)];
}

// A train starting at either terminal always looks back along the track.
function facing(at, sign) {
    return at === 0 ? 1 : at === stations.at(-1) ? -1 : sign;
}

export function start(ref, bytes, flobecq, ogy, initial = 0, reverse = false) {
    if (host) dispose();
    host = ref;
    canvas = document.querySelector("#rail");
    viewport = canvas.closest(".viewport");
    viewport.addEventListener("click", unlockSound, true);
    if (bytes.byteOffset % 4) bytes = bytes.slice();
    const points = new Float32Array(bytes.buffer, bytes.byteOffset, bytes.byteLength/4);
    track = [];
    for (let i=0; i<points.length; i+=3) track.push(points.subarray(i,i+3));
    stations = [0, flobecq, ogy, track.at(-1)[2]];
    distance = destination = stations[initial] ?? 0;
    reverseLine = reverse;
    direction = facing(distance, reverseLine ? -1 : 1);
    moving = automatic = sound = atlasRequested = false;
    mode = "map";
    const names = [...document.querySelectorAll(".atlas nav button")].map(b => b.textContent.trim());
    realMap.start(document.querySelector("#realmap"), sample, stations,
        names.length === stations.length ? names : ["Ellezelles", "Flobecq", "Ogy", "Lessines"],
        index => host?.invokeMethodAsync("SelectStation", index), distance);
    cab = createCab(document.querySelector("#cab"), sample, stations.at(-1), stations);
    observer = new ResizeObserver(() => layout());
    observer.observe(canvas);
    document.addEventListener("visibilitychange", visibility);
    layout();
}

// Keep the landscape, compass and labels in a single backing surface. Only the
// engine moves when the visitor opens the route map during an animated ride.
function makeOverview(w, h) {
    const ratio = Math.min(2, devicePixelRatio);
    const paper = document.createElement("canvas");
    paper.width = canvas.width = Math.round(w*ratio);
    paper.height = canvas.height = Math.round(h*ratio);
    const c = paper.getContext("2d");
    c.scale(ratio, ratio);
    const labels = canvas.parentElement.querySelectorAll("nav button");
    const screen = drawAtlas(c, w, h, track, stations, labels);
    const pos = d => screen(sample(d));
    const scale = Math.min(1.25, w/510);
    const ctx = canvas.getContext("2d");
    return () => {
        const [x,y] = pos(distance-190), [u,v] = pos(distance+190);
        const angle = Math.atan2(v-y, u-x) + (direction < 0 ? Math.PI : 0);
        ctx.drawImage(paper, 0, 0);
        ctx.save();
        ctx.scale(ratio, ratio);
        ctx.translate(...pos(distance));
        ctx.scale(scale, scale);
        locomotive(ctx, angle, distance*screen.scale/scale);
        ctx.restore();
    };
}

function draw() {
    realMap.update(distance, direction);
    if (mode === "map") return;
    if (mode === "cab") cab.frame(distance, direction, moving, performance.now());
    else if (mode === "overview") overview?.();
    else explore?.draw(distance, direction);
}

function layout(switched = false) {
    if (!host) return;
    const w = canvas.clientWidth, h = canvas.clientHeight;
    if (!w || !h) {
        width = height = 0;
        return;
    }
    // A cached atlas remains valid when switching views at the same size.
    // Rebuild it on the next visit after a resize or new terrain arrives.
    if (width !== w || height !== h || density !== devicePixelRatio) {
        width = w;
        height = h;
        density = devicePixelRatio;
        overview = null;
    } else if (!switched) return;
    if (mode === "map") realMap.resize();
    else if (mode === "cab") cab.resize();
    else if (mode === "overview") overview ??= makeOverview(w, h);
    else if (explore) explore.resize();
    else {
        const select = index => host.invokeMethodAsync("SelectStation", index);
        explore = createExplore(document.querySelector("#explore"), track, stations, sample, select);
    }
    draw();
}

export function view(next) {
    mode = next;
    if (mode === "overview" && !atlasRequested) {
        atlasRequested = true;
        const ref = host;
        preloadAtlas().then(() => {
            if (host !== ref) return;
            overview = null;
            if (mode === "overview") layout(true);
        });
    }
    layout(true);
}

// Capture the original tap synchronously, including in the native WebView.
function unlockSound(event) {
    if (event.target.closest(".sound[aria-pressed=false]")) unlockRail();
}

export function audio(enabled) {
    if (enabled === sound) return;
    sound = enabled;
    if (!sound) stopRail();
    else if (automatic || demo?.level) startRail();
}

// Demonstration time runs at 24×. The speedometer shows the train's km/h,
// while distance and station boundaries remain in real GPX metres.
const cruising = [0, 18, 36, 60];
const metresPerSecond = 24 / 3.6;

function driving(now, arrived = -1) {
    demo.reported = now;
    const remaining = Math.round(Math.abs(stations[demo.next] - distance));
    host.invokeMethodAsync("Driving", demo.level, Math.round(demo.speed),
        remaining, demo.next, arrived, reverseLine);
}

export function manual(enabled, stationIndex, reverse = false) {
    stopWatch();
    stopVoice();
    cancelAnimationFrame(frame);
    stopRail();
    viewport.classList.remove("riding");
    moving = automatic = false;
    distance = destination = stations[stationIndex];
    direction = facing(distance, reverse ? -1 : 1);
    reverseLine = enabled ? direction < 0 : reverse;
    demo = enabled ? { level: 0, speed: 0, next: stationIndex + direction } : null;
    layout(true);
    if (demo) driving(performance.now());
}

function brake(arrived = -1, applied = false) {
    cancelAnimationFrame(frame);
    moving = false;
    demo.level = demo.speed = 0;
    destination = distance;
    if (arrived >= 0) {
        direction = facing(distance, direction);
        reverseLine = direction < 0;
        demo.next = arrived + direction;
    }
    stopRail(arrived >= 0, applied);
    draw();
    driving(performance.now(), arrived);
}

function driveFrame(now) {
    if (!demo?.level) return;
    if (document.hidden) return brake();
    const dt = Math.min(.1, Math.max(0, now - demo.last) / 1000);
    demo.last = now;
    const target = stations[demo.next];
    const remaining = Math.abs(target - distance);
    // Limit speed by the braking distance on approach to the next platform.
    const limit = Math.min(cruising[demo.level], Math.sqrt(2 * 60 * remaining / metresPerSecond));
    const previous = demo.speed;
    demo.speed += Math.min(40 * dt, Math.max(-60 * dt, limit - previous));
    const step = (previous + demo.speed) * .5 * dt * metresPerSecond;
    if (step >= remaining) {
        distance = target;
        return brake(demo.next);
    }
    distance += direction * step;
    if (sound) updateRail(0, demo.speed / cruising[3], limit < cruising[demo.level]);
    draw();
    frame = requestAnimationFrame(driveFrame);
    if (now - demo.reported >= 250) driving(now);
}

export function drive(level) {
    if (!demo || !Number.isInteger(level) || level < 0 || level > 3 || level === demo.level) return;
    if (!level || document.hidden) return brake(-1, !document.hidden);
    if (!moving) {
        stopVoice();
        moving = true;
        demo.last = performance.now();
        if (sound) startRail();
        frame = requestAnimationFrame(driveFrame);
    }
    demo.level = level;
    driving(performance.now());
}

function ride(target, duration, byTrain) {
    cancelAnimationFrame(frame);
    destination = target;
    const from = distance, start = performance.now();
    if (Math.abs(target-from) > 3) direction = Math.sign(target-from);
    else if (byTrain) direction = reverseLine ? -1 : 1;
    if (matchMedia("(prefers-reduced-motion: reduce)").matches) duration = 0;
    moving = duration > 0;
    automatic = moving && byTrain;
    viewport.classList.toggle("riding", automatic);
    if (automatic && sound) startRail();
    else stopRail();

    function tick(now) {
        const t = duration ? Math.min(1, Math.max(0, (now-start)/duration)) : 1;
        distance = from + (target-from)*t*t*(3-2*t);
        if (t < 1) {
            if (automatic && sound) updateRail(t, 4*t*(1-t));
            frame = requestAnimationFrame(tick);
            draw();
        } else {
            if (automatic && sound) stopRail(true);
            finishRide(byTrain);
        }
    }
    tick(start);
}

// Report the actual stop, including instant travel with reduced motion. A GPS
// interpolation ends at a position on the trail, not necessarily a station.
function finishRide(byTrain) {
    distance = destination;
    direction = facing(distance, direction);
    moving = automatic = false;
    viewport.classList.remove("riding");
    draw();
    if (byTrain) host.invokeMethodAsync("Arrived", stations.indexOf(distance));
}

function stopWatch() {
    const current = watch;
    watch = null;
    if (current) realMap.gps(null);
    if (current?.id != null) current.provider.clearWatch(current.id);
}

function report(active, text, index = -1, nearStation = false) {
    return host.invokeMethodAsync("Position", active, text, index, nearStation);
}

function message(en, fr) {
    return document.documentElement.lang === "fr" ? fr : en;
}

export function locate(enable) {
    stopWatch();
    if (!enable || demo) return report(false, "");
    const provider = window.souvenirGPS ?? navigator.geolocation;
    if (!provider) return report(false, message("GPS unavailable. Choose a station.",
        "GPS indisponible. Choisissez un arrêt."));
    const current = watch = { provider, sequence: 0 };
    report(true, message("Finding your position…", "Recherche de votre position…"));
    function fail(text = message("Location unavailable. Choose a station to continue.",
        "Localisation indisponible. Choisissez un arrêt pour continuer.")) {
        if (watch !== current) return;
        stopWatch();
        return report(false, text);
    }
    async function update({coords}) {
        if (watch !== current) return;
        // A previous fix may still be in the native or WebAssembly host when
        // another fix arrives, the user selects a station or a sheet opens.
        const sequence = ++current.sequence;
        let result;
        try {
            result = await host.invokeMethodAsync("Snap", coords.latitude, coords.longitude);
        } catch {
            if (sequence === current.sequence) return fail();
            return;
        }
        if (watch !== current || sequence !== current.sequence) return;
        realMap.gps(coords);
        const [at, error] = result;
        if (error > 350) return fail(message("Outside the trail area. Choose a station to explore.",
            "Vous êtes loin du parcours. Choisissez un arrêt à explorer."));
        if (coords.accuracy > 350) return fail(message("GPS too imprecise. Choose a station or retry.",
            "Position trop imprécise. Réessayez ou choisissez un arrêt."));
        const index = stations.reduce((best,d,i) => Math.abs(at-d) < Math.abs(at-stations[best]) ? i : best, 0);
        // The nearest chapter can be kilometres away. Use both the distance along
        // the route and the offset from it, with a wider exit radius for GPS drift.
        const offset = Math.hypot(at-stations[index], error);
        const nearStation = current.platform === index
            ? offset <= 160
            : coords.accuracy <= 100 && offset <= 100;
        current.platform = nearStation ? index : -1;
        if (Math.abs(at-destination) > 2) ride(at, 900, false);
        const km = ((reverseLine ? stations.at(-1) - at : at) / 1000).toFixed(1);
        return report(true, message(
            "Following GPS · " + km + " km along the trail · nearest stop selected",
            "Suivi GPS · " + km.replace(".", ",") + " km sur le parcours · arrêt le plus proche sélectionné"
        ), index, nearStation);
    }
    try {
        current.id = provider.watchPosition(update, () => fail(), {
            enableHighAccuracy: true, maximumAge: 5000, timeout: 15000
        });
    } catch {
        return fail();
    }
}

export function travel(index, reverse = reverseLine) {
    heldRide = null;
    demo = null;
    stopWatch();
    stopVoice();
    mode = "map";
    reverseLine = reverse;
    layout(true);
    const target = stations[index];
    ride(target, Math.min(9400, Math.abs(distance-target)*1.5), true);
}

// Unlike a sheet that skips the animation, Gaston's questions freeze a ride
// at the current chainage. Never infer the player's location from the ticket.
export function stopHere() {
    if (heldRide) return Math.round(distance);
    heldRide = { automatic, target: destination, gps: !!watch, platform: watch?.platform };
    stopWatch();
    stopVoice();
    if (demo?.level) brake();
    else if (moving) {
        cancelAnimationFrame(frame);
        stopRail();
        if (heldRide.gps) distance = destination;
        moving = automatic = false;
        viewport.classList.remove("riding");
        draw();
    }
    return Math.round(distance);
}

export function continueRide() {
    const saved = heldRide;
    heldRide = null;
    if (!saved) return;
    if (saved.gps) {
        locate(true);
        if (watch) watch.platform = saved.platform;
    } else if (saved.automatic) {
        ride(saved.target, Math.min(9400, Math.abs(distance-saved.target)*1.5), true);
    }
    // In the manual demo only the driver may release the brake.
}

function stopMotion() {
    if (demo?.level) return brake();
    cancelAnimationFrame(frame);
    stopRail();
    if (!moving) return;
    finishRide(automatic);
}

function visibility() {
    if (!document.hidden) return;
    stopMotion();
    if (watch) {
        stopWatch();
        report(false, "");
    }
}

export function pause(keepStory = false) {
    stopWatch();
    if (!keepStory) stopVoice();
    stopMotion();
}

export function dispose() {
    heldRide = null;
    viewport?.removeEventListener("click", unlockSound, true);
    demo = null;
    document.removeEventListener("visibilitychange", visibility);
    stopWatch();
    stopVoice();
    cancelAnimationFrame(frame);
    disposeRail();
    observer?.disconnect();
    cab?.dispose();
    explore?.dispose();
    realMap.dispose();
    viewport?.classList.remove("riding");
    host = canvas = viewport = observer = track = stations = cab = explore = overview = null;
    width = height = density = 0;
}
