// Opt-in cab audio. The engine sound is an illustrative reconstruction.
// Belgian Type 15 dimensions in Monographies des Locomotives:
// https://www.tassignon.be/trains/machiniste/005/machiniste_005.htm
const strokeMetres = Math.PI * 1.8 / 4; // Two double-acting cylinders, quartered.
const topSpeed = 60 / 3.6;             // m/s on the dial, independent of map time.
const railLength = 12;                 // Model short jointed track in metres.
const hz = 24000, tau = 2 * Math.PI;
let context, samples, worker, ride, release;

// Pre-render short mono sounds once. The worker transfers the PCM to Web Audio.
function makeSamples() {
    const noise = () => Math.random() * 2 - 1;

    function clip(seconds, sample) {
        const data = new Float32Array(Math.round(hz * seconds));
        let peak = 0;
        for (let i = 0; i < data.length; i++) {
            const t = i / hz;
            data[i] = sample(t) * Math.min(1, t * 1200, (seconds - t) * 90);
            peak = Math.max(peak, Math.abs(data[i]));
        }
        for (let i = 0; i < data.length; i++) data[i] /= peak;
        return data;
    }

    // Damped modes excited by a noisy pressure pulse or a steel impact.
    function mode(frequency, decay) {
        const r = Math.exp(-1 / (hz * decay));
        const a = 2 * r * Math.cos(tau * frequency / hz);
        const b = r * r;
        const scale = Math.sin(tau * frequency / hz) * Math.sqrt(1 - b);
        let x = 0, y = 0;
        return input => {
            const value = input * scale + a * x - b * y;
            y = x;
            x = value;
            return value;
        };
    }

    function exhaust(index) {
        const stack = mode(119 + index * 3, .011);
        const shell = mode(284 - index * 5, .006);
        const jet = mode(795 + index * 23, .002);
        let steam = 0;
        return clip(.36, t => {
            const air = noise();
            steam += .44 * (air - steam);
            const pressure = (1 - Math.exp(-280 * t)) * Math.exp(-(14 + index) * t);
            const blast = stack(air) + .64 * shell(air) + .28 * jet(air) + .56 * steam;
            const knock = Math.sin(tau * (94 - 125 * t) * t) * Math.exp(-48 * t);
            return pressure * blast + .83 * knock;
        });
    }

    function joint(pitch) {
        const wheel = mode(146 * pitch, .024);
        const frame = mode(428 * pitch, .014);
        const steel = mode(1320 * pitch, .036);
        return clip(.18, t => {
            const hit = noise() * Math.exp(-420 * t);
            return wheel(hit) + .58 * frame(hit) + .24 * steel(hit) + .18 * hit;
        });
    }

    const axle = mode(68, .022), deck = mode(177, .008), rail = mode(531, .003);
    let wind = 0;
    const rolling = clip(2.83, t => {
        const vibration = noise();
        wind += .09 * (vibration - wind);
        return (.92 * axle(vibration) + .62 * deck(vibration) + .21 * rail(vibration)
            + .71 * wind + .047 * vibration) * (.9 + .1 * Math.sin(17 * t));
    });

    const valve = mode(1582, .002);
    const vent = clip(.65, t => {
        const air = noise();
        return (.64 * valve(air) + air) * (1 - Math.exp(-64 * t)) * Math.exp(-6 * t);
    });
    const shoe = mode(1023, .013), rim = mode(2502, .009);
    const brake = clip(.54, t => {
        const air = noise();
        const scrape = shoe(air) + .42 * rim(air) + .26 * air;
        return scrape * (1 - Math.exp(-29 * t)) * Math.exp(-4.3 * t);
    });

    // A single steam whistle with breath before the tone, a pressure-dependent
    // pitch and faint reflections. The platform warning sounds on approach.
    let phase = 0, tremor = 0;
    const whistle = clip(.95, t => {
        const air = noise();
        tremor += .008 * (air - tremor);
        const pressure = (1 - Math.exp(-25 * t)) * Math.exp(-11 * Math.max(0, t - .55));
        phase += tau / hz * (508 + 39 * pressure + 37 * tremor + 1.7 * Math.sin(34 * t));
        const tone = Math.sin(phase) + .16 * Math.sin(2 * phase) + .38 * Math.sin(3 * phase)
            + .13 * Math.sin(5 * phase);
        return pressure * (.20 * air + pressure * (1 + tremor) * tone);
    });
    for (let i = 2112; i < whistle.length; i++) whistle[i] += .15 * whistle[i - 2112];

    return { exhaust: [0, 1, 2, 3].map(exhaust), joints: [joint(.97), joint(1.03)],
        rolling, vent, brake, whistle };
}

if (typeof WorkerGlobalScope !== "undefined" && self instanceof WorkerGlobalScope) {
    const clips = makeSamples();
    self.postMessage(clips, Object.values(clips).flat().map(clip => clip.buffer));
    self.close();
}

function loadSamples() {
    if (samples || worker) return;
    function buffer(data) {
        const clip = context.createBuffer(1, data.length, hz);
        clip.getChannelData(0).set(data);
        return clip;
    }
    function ready(clips) {
        worker?.terminate();
        worker = null;
        samples = {};
        for (const [name, data] of Object.entries(clips)) {
            samples[name] = Array.isArray(data) ? data.map(buffer) : buffer(data);
        }
    }
    try {
        const task = worker = new Worker(import.meta.url, {type: "module"});
        task.onmessage = event => {
            if (worker === task) ready(event.data);
        };
        task.onerror = event => {
            event.preventDefault();
            if (worker === task) ready(makeSamples());
        };
    } catch {
        ready(makeSamples()); // Older WebViews can disallow module workers.
    }
}

function play(buffer, at, volume, rate = 1, loop = false) {
    const source = context.createBufferSource(), gain = context.createGain();
    source.buffer = buffer;
    source.playbackRate.value = rate;
    source.loop = loop;
    gain.gain.value = volume;
    source.connect(gain);
    gain.connect(ride.bus);
    const sources = ride.sources;
    sources.add(source);
    source.onended = () => sources.delete(source);
    source.start(at);
    return { level: gain.gain, rate: source.playbackRate };
}

function disconnect() {
    clearTimeout(release);
    if (!ride) return;
    ride.bus.disconnect();
    for (const source of ride.sources) source.stop();
    ride = null;
}

function sleep() {
    disconnect();
    context?.suspend().catch(() => {});
}

function hide() {
    if (document.hidden) sleep();
}

// Call inside the sound-on gesture. A stationary train stays silent.
export function unlockRail() {
    const Audio = window.AudioContext || window.webkitAudioContext;
    if (!Audio || document.hidden) return false;
    try {
        if (!context) {
            context = new Audio();
            document.addEventListener("visibilitychange", hide);
            window.addEventListener("pagehide", sleep);
        }
        const current = context;
        current.resume().catch(() => {
            if (context === current) disposeRail();
        });
        loadSamples();
        if (!ride) {
            clearTimeout(release);
            release = setTimeout(sleep, 250);
        }
        return true;
    } catch {
        disposeRail();
        return false;
    }
}

export function startRail() {
    if (!unlockRail()) return false;
    disconnect();
    const bus = context.createGain();
    bus.gain.value = .8;
    bus.connect(context.destination);
    ride = { bus, sources: new Set(), active: true, speed: 0, load: 1,
        last: context.currentTime, metres: 0, beat: .18, joint: 2, stroke: 0, axle: 0 };
    return true;
}

const accent = [1, .77, .92, .8];
const spacing = [1.95, 2.45, 2.7, 2.3, railLength - 9.4];
const weight = [.62, .5, 1, .89, .73];

export function updateRail(progress, normalizedSpeed, platform = false) {
    const r = ride;
    if (!r?.active || !samples || progress >= 1 || context.state !== "running") return;
    const now = context.currentTime;
    const dt = Math.min(.1, now - r.last);
    const speed = Math.min(1, Math.max(0, normalizedSpeed));
    const delta = speed - r.speed;
    const step = (speed + r.speed) * .5 * topSpeed * dt;
    r.last = now;
    r.speed = speed;
    if (!r.rolling && speed > 0) {
        r.rolling = play(samples.rolling, now, 0, .66, true);
        if (speed < .14) play(samples.vent, now, .16, .86);
    }
    if (!r.rolling || dt <= 0) return;

    // Close the regulator before braking. Rods and running gear remain audible.
    const drifting = platform || progress > .56 || delta < -.02 * dt;
    const target = drifting ? .06 : delta > .04 * dt ? 1 : .62;
    r.load += (target - r.load) * Math.min(1, dt * 7);
    if (delta || !r.metres) {
        r.rolling.level.setTargetAtTime(.31 * Math.sqrt(speed), now, .066);
        r.rolling.rate.setTargetAtTime(.66 + .66 * speed, now, .09);
    }
    if (!r.warned && (platform || progress >= .75) && r.metres > 6) {
        play(samples.whistle, now, .13);
        r.warned = true;
    }
    if (!r.braked && drifting && speed < .55) {
        play(samples.brake, now, .097);
        r.braked = true;
    } else if (!drifting) r.braked = false;

    // Integrate the speedometer, never the time-lapsed map. Interpolate each
    // wheel crossing onto the audio clock with 55 ms to absorb frame jitter.
    r.metres += step;
    if (step <= 0) return;

    while (r.beat <= r.metres) {
        const i = r.stroke++ % 4;
        const level = .65 * accent[i] * r.load * (1 - .34 * speed);
        const at = now + Math.max(.002, .055 - dt * (r.metres - r.beat) / step);
        play(samples.exhaust[i], at, level, .89 + .28 * speed + Math.random() * .047);
        if (!(i & 1)) play(samples.joints[i >> 1], at + .022, .044 + .034 * speed, 1.23 + i * .06);
        r.beat += strokeMetres;
    }
    while (r.joint <= r.metres) {
        const i = r.axle;
        const at = now + Math.max(.002, .055 - dt * (r.metres - r.joint) / step);
        play(samples.joints[i % 2], at, weight[i] * (.15 + .35 * speed), .96 + .08 * Math.random());
        r.joint += spacing[i];
        r.axle = (i + 1) % spacing.length;
    }
}

// Audible stops have a brief pressure release. Muting and closing a panel do not.
export function stopRail(arrived = false, braking = false) {
    if (!ride) return;
    clearTimeout(release);
    const now = context.currentTime;
    const tail = ride.active && (arrived || braking) && ride.rolling && !document.hidden;
    ride.active = false;
    if (tail) {
        ride.rolling.level.setTargetAtTime(0, now, .036);
        if (braking) play(samples.brake, now, .13, 1.04);
        play(samples.vent, now + .04, .14, 1.25);
        play(samples.joints[0], now + .085, .12, .79);
    }
    ride.bus.gain.cancelScheduledValues(now);
    ride.bus.gain.setTargetAtTime(0, now + (tail ? .34 : 0), .009);
    release = setTimeout(sleep, tail ? 420 : 55);
}

export function disposeRail() {
    disconnect();
    document.removeEventListener("visibilitychange", hide);
    window.removeEventListener("pagehide", sleep);
    context?.close().catch(() => {});
    worker?.terminate();
    context = samples = worker = null;
}
