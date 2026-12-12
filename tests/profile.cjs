// Run node tests/profile.cjs against a running web app, with Playwright available.
// See docs/performance.md for metric scope and interpretation.
const { chromium } = require("playwright");
const assert = require("node:assert/strict");

const target = new URL(process.env.PROFILE_URL || "http://localhost:5161");
target.searchParams.set("ride", "1");
const url = target.href;
const mode = process.env.PROFILE_MODE || "both";
const density = Number(process.env.PROFILE_DPR || 2);
const round = value => +value.toFixed(1);

function instrument(fallback) {
    // Limit the simulated failure to the cab. The rest of the app can use workers.
    if (fallback) {
        window.Worker = new Proxy(Worker, {
            construct(target, args) {
                if (new URL(args[0], location.href).pathname.includes("/render-worker.")) {
                    throw new Error("Main thread profile");
                }
                return Reflect.construct(target, args);
            }
        });
    }

    const profile = window.rideProfile = { draws: [], worker: false, sizes: [], explore: [] };
    const getContext = HTMLCanvasElement.prototype.getContext;
    HTMLCanvasElement.prototype.getContext = function(type) {
        const ctx = getContext.apply(this, arguments);
        if (type !== "2d" || !ctx || ctx.profiled) return ctx;
        if (this.id === "explore") {
            ctx.profiled = true;
            // Count only frames with local map data. Attribution is the last
            // operation on the detailed map, once per draw.
            const label = ctx.fillText;
            ctx.fillText = function(text) {
                const result = label.apply(this, arguments);
                if (text.includes("OpenStreetMap")) profile.explore.push(performance.now());
                return result;
            };
            return ctx;
        }
        if (this.id !== "cab") return ctx;
        ctx.profiled = true;
        const draw = ctx.drawImage;
        ctx.drawImage = function(source) {
            const result = draw.apply(this, arguments);
            // Once per frame. The worker submits an ImageBitmap. The local
            // renderer blits a full-resolution sky before drawing the track.
            if (arguments.length === 3 && source.width === this.canvas.width &&
                source.height === this.canvas.height) {
                profile.draws.push(performance.now());
                if (source instanceof ImageBitmap) profile.worker = true;
                const last = profile.sizes.at(-1);
                if (last?.width !== source.width || last.height !== source.height) {
                    profile.sizes.push({ width: source.width, height: source.height });
                }
            }
            return result;
        };
        return ctx;
    };
    document.addEventListener("click", event => {
        if (event.target.closest(".controls button")) {
            profile.exploreStart = performance.now();
            profile.explore.length = 0;
        }
        if (!event.target.closest(".onward")) return;
        profile.start = performance.now();
        profile.draws.length = 0;
        profile.sizes.length = 0;
        profile.worker = false;
    }, true);
}

async function snapshot(cdp) {
    const { metrics } = await cdp.send("Performance.getMetrics");
    return Object.fromEntries(metrics.map(m => [m.name, m.value]));
}

function viewCounts(page) {
    return page.evaluate(() => ({
        cab: window.rideProfile.draws.length, explore: window.rideProfile.explore.length
    }));
}

async function profileExplore(page, cdp) {
    await page.locator(".controls button").nth(1).click();
    const map = page.locator(".atlas.explore #explore");
    await map.waitFor({ state: "visible" });
    await page.waitForFunction(() => window.rideProfile.explore.length > 0);
    const box = await map.boundingBox();
    const y = box.y + box.height * .52;
    await page.mouse.move(box.x + box.width * .25, y);
    const before = await snapshot(cdp);
    const count = await viewCounts(page);
    await page.mouse.down();
    await page.mouse.move(box.x + box.width * .75, y, { steps: 18 });
    await page.mouse.up();
    await page.waitForFunction(n => window.rideProfile.explore.length > n, count.explore);
    await page.waitForTimeout(250);
    const { explore, exploreStart } = await page.evaluate(() => {
        const { explore, exploreStart } = window.rideProfile;
        return { explore, exploreStart };
    });
    const released = await snapshot(cdp);
    await page.waitForTimeout(1000);
    const idle = await snapshot(cdp);
    const after = await viewCounts(page);
    const drag = explore.slice(count.explore);
    const idleFrames = after.explore - explore.length;
    const hiddenCabFrames = after.cab - count.cab;
    console.log({
        view: "explore", clickToMapMs: round(explore[0] - exploreStart),
        dragFrames: drag.length, dragSpanMs: round(drag.at(-1) - drag[0]),
        mainThreadTaskMs: round(1000 * (released.TaskDuration - before.TaskDuration)),
        hiddenCabFrames, idleFrames,
        idleMainThreadTaskMs: round(1000 * (idle.TaskDuration - released.TaskDuration))
    });
    assert(drag.length > 1, "Expected map redraws while turning");
    assert.equal(hiddenCabFrames, 0, "Cab rendered while turning the map");
    assert.equal(idleFrames, 0, "Explore kept drawing after release");
}

async function profile(browser, fallback) {
    const page = await browser.newPage({
        viewport: { width: 390, height: 844 }, deviceScaleFactor: density,
        isMobile: true, hasTouch: true, reducedMotion: "no-preference"
    });
    const errors = [], diagnostics = [];
    try {
        page.on("pageerror", e => errors.push(e.message));
        page.on("console", message => {
            if (message.type() === "error") diagnostics.push(message.text().slice(0, 500));
        });
        const cdp = await page.context().newCDPSession(page);
        await cdp.send("Performance.enable");
        await page.addInitScript(instrument, fallback);
        await page.goto(url, { waitUntil: "domcontentloaded" });
        // The cab can load lazily. Measure when the game accepts input separately.
        const ready = await page.waitForFunction(() => {
            if (document.querySelector(".status")?.textContent.includes("Map unavailable")) {
                throw Error("Map unavailable. Rebuild the app if static assets changed.");
            }
            return document.querySelector(".controls button:last-child:enabled") &&
                document.querySelector(".onward:enabled") && performance.now();
        });
        const readyMs = Math.round(await ready.jsonValue());
        await page.evaluate(() => document.fonts.ready.then(() => true));
        await page.waitForTimeout(500);
        const initial = await snapshot(cdp);
        const next = page.locator(".onward").first();
        await next.click();
        await page.waitForFunction(() => window.rideProfile.start && window.rideProfile.draws.length > 2);
        await page.waitForFunction(() => !document.querySelector(".viewport.riding") &&
            performance.now() - window.rideProfile.draws.at(-1) > 250, null, { polling: 100 });

        const { draws, worker, start, sizes } = await page.evaluate(() => window.rideProfile);
        const intervals = draws.slice(1).map((t, i) => t - draws[i]).sort((a, b) => a - b);
        const duration = draws.at(-1) - draws[0];
        const percentile = f => round(intervals[Math.ceil(f * intervals.length) - 1]);

        // No animation polling or Playwright locator checks during the idle window.
        const arrived = await snapshot(cdp);
        await page.waitForTimeout(1000);
        const idle = await snapshot(cdp);
        const idleFrames = await page.evaluate(n => window.rideProfile.draws.length - n, draws.length);
        const heap = metrics => round(metrics.JSHeapUsedSize / 1048576);
        console.log({
            mode: worker ? "worker" : "main", density, sizes,
            readyMs, clickToCabMs: round(draws[0] - start),
            frames: draws.length, durationMs: Math.round(duration),
            canvasFPS: round(1000 * intervals.length / duration),
            p50Ms: percentile(.5), p95Ms: percentile(.95), gapsOver50ms: intervals.filter(x => x > 50).length,
            mainThreadTaskMs: round(1000 * (arrived.TaskDuration - initial.TaskDuration)),
            heapBeforeMiB: heap(initial), heapAfterMiB: heap(idle),
            idleFrames, idleMainThreadTaskMs: round(1000 * (idle.TaskDuration - arrived.TaskDuration))
        });
        assert.equal(worker, !fallback, "Unexpected renderer path");
        assert.equal(idleFrames, 0, "Renderer kept drawing after arrival");
        assert(duration > 1000, "Expected a full interstation ride");
        await profileExplore(page, cdp);
        assert.deepEqual(errors, []);
    } catch (error) {
        console.error({ url, fallback, errors, diagnostics, page: await page.locator("body").innerText({timeout:1500})
            .then(text => text.slice(0, 250)).catch(() => "unavailable") });
        throw error;
    } finally { await page.close(); }
}

(async () => {
    assert(["both", "worker", "main"].includes(mode), "PROFILE_MODE must be both, worker or main");
    assert(density >= 1 && density <= 3, "PROFILE_DPR must be between 1 and 3");
    const browser = await chromium.launch();
    try {
        if (mode !== "main") await profile(browser, false);
        if (mode !== "worker") await profile(browser, true);
    } finally { await browser.close(); }
})();
