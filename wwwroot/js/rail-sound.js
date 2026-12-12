// Opt-in steam and wheel sounds. No clock runs outside the existing ride ticks.
const hz = 24000;
const tau = 2 * Math.PI;
let context, samples, bus, active = false, release;
let nextPuff, nextJoint, stroke;

// Synthesize the short mono samples once. The browser handles resampling and
// mixing on the audio thread, including when a rendering frame is late.
function makeSamples(ctx) {
    function sound(seconds, synth) {
        const clip = ctx.createBuffer(1, Math.ceil(hz * seconds), hz);
        const data = clip.getChannelData(0);
        for (let i = 0; i < data.length; i++) data[i] = synth(i / hz);
        return clip;
    }

    let low = 0, mid = 0, high = 0;
    const puff = sound(.38, t => {
        const white = 2 * Math.random() - 1;
        high += .44 * (white - high);
        mid += .13 * (white - mid);
        low += .027 * (white - low);
        const steam = .32 * (high - mid) + .75 * (mid - low);
        const thump = Math.sin(tau * (83 - 70 * t) * t) * Math.exp(-34 * t);
        return (1 - Math.exp(-210 * t)) * (steam * Math.exp(-14 * t) + .22 * thump);
    });

    function impact(t) {
        if (t < 0) return 0;
        const knock = .25 * Math.sin(tau * 164 * t) * Math.exp(-85 * t);
        const ring = (.095 * Math.sin(tau * 638 * t) + .05 * Math.sin(tau * 1403 * t)) * Math.exp(-48 * t);
        return knock + ring + .25 * (Math.random() - .5) * Math.exp(-430 * t);
    }
    const wheels = sound(.29, t => impact(t) + .72 * impact(t - .105));
    const bell = sound(1.2, t => {
        const body = Math.sin(tau * 645 * t) + .52 * Math.sin(tau * 648 * t);
        const rim = .42 * Math.sin(tau * 1584 * t) + .28 * Math.sin(tau * 2214 * t);
        return .105 * (1 - Math.exp(-600 * t)) *
            (body * Math.exp(-5 * t) + rim * Math.exp(-10 * t));
    });
    return { puff, wheels, bell };
}

function play(clip, when, rate) {
    const source = context.createBufferSource();
    source.buffer = clip;
    source.playbackRate.value = rate;
    source.connect(bus);
    source.start(when);
}

function hide() {
    if (document.hidden) stopRail();
}

// Called only by the host after the player enables sound.
export function startRail() {
    const Audio = window.AudioContext || window.webkitAudioContext;
    if (!Audio || document.hidden) return false;
    try {
        if (!context) {
            context = new Audio();
            samples = makeSamples(context);
            document.addEventListener("visibilitychange", hide);
        }
        clearTimeout(release);
        bus?.disconnect();
        bus = context.createGain();
        bus.gain.value = .52;
        bus.connect(context.destination);
        const current = context;
        current.resume().catch(() => {
            if (context === current) disposeRail();
        });
        nextPuff = context.currentTime;
        nextJoint = nextPuff + .22;
        stroke = 0;
        active = true;
        return true;
    } catch {
        disposeRail();
        return false;
    }
}

export function updateRail(progress, speed) {
    if (!active || speed < .015 || progress >= 1 || context.state !== "running") return;
    const now = context.currentTime;
    // A small lookahead keeps the cadence steady. Skip missed beats on stalls.
    if (nextPuff <= now + .04) {
        const at = Math.max(now, nextPuff);
        play(samples.puff, at, .81 + .31 * speed + .065 * (stroke++ % 2));
        nextPuff = at + 1 / (1.7 + 4.7 * speed);
    }
    if (nextJoint <= now + .04) {
        const at = Math.max(now, nextJoint);
        play(samples.wheels, at, .76 + .42 * speed);
        nextJoint = at + 1 / (.63 + 1.48 * speed);
    }
}

export function stopRail(arrived = false) {
    if (!context || !bus) return;
    clearTimeout(release);
    const ring = arrived && active && !document.hidden;
    active = false;
    if (ring) play(samples.bell, context.currentTime + .07, 1);
    else bus.gain.setTargetAtTime(0, context.currentTime, .008);
    release = setTimeout(() => {
        bus.disconnect();
        bus = null;
        context.suspend().catch(() => {});
    }, ring ? 1300 : 45);
}

export function disposeRail() {
    clearTimeout(release);
    document.removeEventListener("visibilitychange", hide);
    active = false;
    bus?.disconnect();
    context?.close().catch(() => {});
    context = samples = bus = null;
}
