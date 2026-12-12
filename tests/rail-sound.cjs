// Run node tests/rail-sound.cjs with Playwright and Chromium. No web server required.
const {chromium} = require("playwright");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const source = fs.readFileSync(path.join(__dirname, "../wwwroot/js/rail-sound.js")).toString("base64");

(async () => {
    const browser = await chromium.launch();
    try {
        const page = await browser.newPage();
        const results = await page.evaluate(async script => {
            const rail = await import("data:text/javascript;base64," + script);
            window.setTimeout = () => 0; // Use only simulated audio time until rendering is done.
            window.Worker = undefined; // Deterministic WebView fallback for offline rendering.
            let audio, now = 0, seed = 113, events = [];
            Math.random = () => ((seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296);
            const rate = 48000;
            window.AudioContext = class extends OfflineAudioContext {
                constructor() { super(1, rate * 13, rate); audio = this; }
                get currentTime() { return now; }
                get state() { return "running"; }
                resume() { return Promise.resolve(); }
                suspend() { return Promise.resolve(); }
                close() { return Promise.resolve(); }
                createBufferSource() {
                    const node = super.createBufferSource();
                    const start = node.start.bind(node);
                    node.start = at => {
                        events.push({buffer: node.buffer, at});
                        start(at);
                    };
                    return node;
                }
            };
            rail.startRail();
            // Spend 3 s at each dial speed, then coast into the station.
            for (let frame = 0; frame < 12 * 60; frame++) {
                now = frame / 60;
                const speed = now < 3 ? .3 : now < 6 ? .6 : now < 9 ? 1 : (12 - now) / 3;
                rail.updateRail(0, speed, now >= 9);
            }
            now = 12;
            rail.stopRail(true);
            const data = (await audio.startRendering()).getChannelData(0);
            const rms = (from, to) => {
                let total = 0;
                for (let i = from * rate; i < to * rate; i++) total += data[i] ** 2;
                return Math.sqrt(total / (rate * (to - from)));
            };
            let peak = 0;
            for (const value of data) peak = Math.max(peak, Math.abs(value));
            const exhaust = events.filter(e => e.buffer.duration === .36);
            const cadence = [0, 3, 6].map(t => exhaust.filter(e => e.at >= t && e.at < t + 3).length);
            const whistle = events.filter(e => e.buffer.duration === .95).length;
            rail.disposeRail();
            return {cadence, whistle, variants: new Set(exhaust.map(e => e.buffer)).size,
                peak, fast: rms(7, 9), coast: rms(11, 12), idle: rms(12.6, 13)};
        }, source);
        console.log(results);
        assert.equal(results.variants, 4);
        for (const [i, kph] of [18, 36, 60].entries()) {
            const beats = kph / 3.6 * 3 / (Math.PI * 1.8) * 4;
            assert(Math.abs(results.cadence[i] - beats) <= 1, "Exhaust must follow wheel rotation");
        }
        assert.equal(results.whistle, 1);
        assert(results.peak > .2 && results.peak < .95);
        assert(results.fast > .02 && results.coast < results.fast);
        assert(results.idle < .00001);

        await page.route("http://sound.test/**", route => {
            if (route.request().url().endsWith("rail-sound.js")) {
                return route.fulfill({ contentType: "text/javascript", body: Buffer.from(source, "base64") });
            }
            return route.fulfill({ contentType: "text/html", body: "<!doctype html>" });
        });
        await page.goto("http://sound.test/");
        const states = await page.evaluate(async () => {
            const rail = await import("./js/rail-sound.js");
            let audio, workers = 0, loaded = false, started = 0;
            window.Worker = class extends window.Worker {
                constructor(url, options) {
                    super(url, options);
                    workers++;
                    this.addEventListener("message", () => loaded = true);
                }
            };
            window.AudioContext = class extends window.AudioContext {
                constructor() { super(); audio = this; }
                createBufferSource() { started++; return super.createBufferSource(); }
            };
            const wait = ms => new Promise(resolve => setTimeout(resolve, ms));
            const result = [];
            rail.unlockRail();
            await wait(340);
            for (let i = 0; i < 50 && !loaded; i++) await wait(40);
            if (!loaded || started) throw Error("Unlock should prepare samples silently in a worker");
            result.push(audio.state);
            for (const scenario of ["arrival", "brake", "mute", "hide"]) {
                rail.startRail();
                await wait(75);
                const before = started;
                rail.updateRail(.4, .9);
                if (before === started) throw Error("Ride did not play");
                result.push(audio.state);
                if (scenario === "hide") window.dispatchEvent(new Event("pagehide"));
                else rail.stopRail(scenario === "arrival", scenario === "brake");
                await wait(scenario === "arrival" || scenario === "brake" ? 530 : 150);
                result.push(audio.state);
            }
            rail.disposeRail();
            await wait(50);
            result.push(audio.state);
            if (workers !== 1) throw Error("Rebuilt sample bank during a ride");
            return result;
        });
        assert.deepEqual(states, ["suspended", "running", "suspended", "running", "suspended",
            "running", "suspended", "running", "suspended", "closed"]);
        console.log("Steam cadence, headroom, coasting, arrival, mute and context cleanup passed.");
    } finally { await browser.close(); }
})();
