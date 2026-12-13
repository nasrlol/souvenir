// Playwright regression for station-specific recommendations. Uses the web app only.
const { chromium } = require("playwright");
const assert = require("node:assert/strict");
const origin = process.env.JOURNEY_URL || "http://localhost:5161";
const click = (p, name) => p.getByRole("button", { name, exact:true }).click();

async function visit(page) {
    const offer = page.locator(".film-suggestion");
    const movieRequests = [];
    page.on("request", r => {
        if (/\/films\/.*\.(mp4|webm)$/.test(r.url())) movieRequests.push(r.url());
    });
    await page.goto(new URL("/?lang=en", origin).href);
    await page.locator(".near:enabled").waitFor();
    assert.match(await page.locator(".recommended").innerText(), /13.2 km [(]≈ 3 h on foot[)]/);
    await page.evaluate(() => {
        window.fixes = [null, {latitude:51, longitude:4, accuracy:10}, {latitude:50.72233,longitude:3.78384,accuracy:8}];
        window.released = 0;
        window.souvenirGPS = {
            watchPosition(ok,fail) {
                const coords = window.fixes.shift();
                setTimeout(() => coords ? ok({coords}) : fail(), 20);
                return 1;
            },
            clearWatch() { window.released++; }
        };
    });
    await page.locator(".recommended").click();
    const map = page.locator(".walk-map canvas");
    await page.waitForFunction(() => document.querySelector(".walk-map canvas")?.getContext("2d").getImageData(2,2,1,1).data[3]);
    const initial = await map.screenshot();
    await page.locator(".map-locate").click();
    await page.locator(".map-status").getByText(/No precise fix/).waitFor();
    await page.locator(".map-locate").click();
    await page.locator(".map-status").getByText(/Outside the map/).waitFor();
    await page.locator(".map-locate").click();
    await page.locator(".map-status .you").waitFor();
    assert.notDeepEqual(await map.screenshot(),initial);
    assert.equal(await page.evaluate(() => window.released),3);
    await click(page,"Board at · Ellezelles");
    await page.locator(".place h1").getByText("Ellezelles").waitFor();
    await page.locator(".controls button:enabled").first().waitFor();
    await click(page, "Visit Flobecq");
    await offer.getByText("Flobecq station").waitFor();
    await page.locator(".controls button:enabled").first().waitFor();
    assert.equal(await offer.locator("time").textContent(), "0:36");
    await click(page, "Dismiss film suggestion");
    assert.equal(await page.locator(".controls button").count(), 1);
    await click(page, "Top down");
    await page.waitForFunction(() => window.LLDS?.map?.getPitch() === 0);
    await click(page, "Angled view");
    await page.waitForFunction(() => window.LLDS.map.getPitch() > 45);
    assert.equal(await offer.count(),0, "Stay dismissed during a visit");

    await click(page, "Visit Ogy");
    await page.locator(".viewport.riding").waitFor();
    assert.equal(await offer.count(),0, "The selected destination is still ahead");
    await offer.getByText("Ogy station").waitFor();
    assert.equal(await page.locator(".viewport.riding").count(),0);
    assert.deepEqual(movieRequests,[], "Do not stream video before the player asks");
    await click(page, "Watch Ogy station, 32 seconds");
    const video = page.locator(".cinema video");
    await video.evaluate(v => v.play());
    assert.match(await video.evaluate(v => v.currentSrc), /original-ogy\.(mp4|webm)$/);
    await click(page, "← Back");
    assert.equal(await offer.count(),0);

    await page.emulateMedia({reducedMotion:"reduce"});
    for (const stop of ["Lessines","Ellezelles"]) {
        await click(page,"Visit "+stop);
        await page.locator(".place h1").getByText(stop).waitFor();
        assert.equal(await offer.count(),0,"No station-specific film at "+stop);
    }
    await click(page, "Visit Flobecq");
    await offer.getByText("Flobecq station").waitFor();
    await click(page, "Watch Flobecq station, 36 seconds");
    await video.evaluate(v => v.play());
    assert.match(await video.evaluate(v => v.currentSrc), /original-flobecq\.(mp4|webm)$/);
    await click(page, "← Back");
}

async function gps(page) {
    const offer = page.locator(".film-suggestion");
    await page.evaluate(() => {
        window.souvenirGPS = {
            watchPosition(fix) { window.sendFix = coords => fix({coords}); return 1; },
            clearWatch() { delete window.sendFix; }
        };
    });
    const fix = (latitude, longitude, accuracy = 8) =>
        page.evaluate(coords => window.sendFix(coords), {latitude,longitude,accuracy});
    await click(page, "Locate me");
    await page.waitForFunction(() => window.sendFix !== undefined);
    await fix(50.72085,3.78783);
    await page.locator(".place h1").getByText("Ogy").waitFor();
    assert.equal(await offer.count(),0,"The nearest station alone is insufficient");
    await fix(50.72233,3.78384,230);
    assert.equal(await offer.count(),0,"Ignore uncertain fixes");
    await fix(50.72233,3.78384);
    await offer.getByText("Ogy station").waitFor();
    await click(page, "Dismiss film suggestion");
    await fix(50.72179,3.78529);
    await fix(50.72233,3.78384,230);
    await fix(50.72233,3.78384);
    assert.equal(await offer.count(),0,"Drift and weak signals at the platform should preserve dismissal");
    await fix(50.72085,3.78783);
    await fix(50.72233,3.78384);
    await offer.getByText("Ogy station").waitFor();
    await fix(50.72085,3.78783);
    await offer.waitFor({state:"detached"});
    await click(page, "Stop GPS");
}

(async () => {
    const browser = await chromium.launch();
    const page = await browser.newPage({viewport:{width:360,height:720}, hasTouch:true, isMobile:true});
    const errors = [];
    page.on("pageerror", e => errors.push(e.message));
    page.setDefaultTimeout(15000);
    try {
        await visit(page);
        await gps(page);
        assert.deepEqual(errors,[]);
        console.log("Boarding, timed arrivals, on-demand playback, dismissal and GPS proximity passed.");
    } catch (e) {
        console.error(errors,await page.locator("body").ariaSnapshot());
        throw e;
    } finally { await browser.close(); }
})();
