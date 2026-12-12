// Run with Playwright, Chromium and the web project. No external API required.
const { chromium } = require("playwright");
const assert = require("node:assert/strict");
const origin = process.env.JOURNEY_URL || "http://localhost:5161";
const open = (page, query) => page.goto(new URL("/?lang=en&" + query, origin).href);
const button = (page, name) => page.getByRole("button", {name, exact:true});
const tap = (page, name) => button(page, name).tap();
const frame = page => page.locator('.history-frame[data-state="ready"][data-camera="guide"] canvas');

async function platform(page) {
    await open(page, "view=gaston&station=flobecq");
    const model = frame(page);
    await model.waitFor();
    assert((await model.boundingBox()).height > 500, "Gaston opens in the larger view");
    assert.equal(await button(page, "Gaston 3D").getAttribute("aria-pressed"), "true");
    const front = await model.screenshot();
    await tap(page,"Other side");
    assert.notDeepEqual(await model.screenshot(), front);
    await tap(page,"Reset view");
    assert.deepEqual(await model.screenshot(), front);
    await tap(page,"His view");
    const eyes = page.locator('.history-frame[data-camera="eyes"] canvas');
    assert.notDeepEqual(await eyes.screenshot(), front);
    await tap(page,"Listen to Gaston");
    await button(page,"Stop story").waitFor();
    assert(await eyes.isVisible(), "Narration must preserve the eye-level camera");
    await tap(page,"Gaston 3D");
    await tap(page,"Show view options");
    await button(page,"Photos").waitFor();
    await tap(page,"Back to train");
    await page.locator("#cab[data-painted]").waitFor();
    assert.equal(await page.evaluate(() => window.voices.every(track => track.paused)),true);

    await tap(page,"Listen to Gaston");
    await page.locator(".guide-actor").waitFor();
    const recording = await page.evaluateHandle(() => window.voices.at(-1));
    await page.waitForFunction(track => !track.paused && track.currentTime > .1, recording);
    const time = await recording.evaluate(track => track.currentTime);
    await tap(page,"Gaston 3D");
    await model.waitFor();
    await button(page,"Stop story").waitFor();
    assert(await recording.evaluate((track, start) =>
        window.voices.at(-1) === track && !track.paused && track.currentTime > start, time),
        "The same recording should continue while switching from cab to platform");
    await tap(page,"Stop story");
    await tap(page,"Back to train");
    await page.locator(".guide-actor").waitFor({state:"detached"});
    assert(await recording.evaluate(track => track.paused));
    await recording.dispose();
}

async function betweenStations(page) {
    await open(page,"ride=1&station=ellezelles");
    await page.locator("#cab[data-painted]").waitFor();
    await tap(page,"Visit Flobecq");
    await page.locator(".viewport.riding").waitFor();
    await page.waitForTimeout(1700);
    await tap(page,"Stop & ask Gaston");
    const label = await page.locator(".tc-head small").innerText();
    const match = /([.\d]+) (km|m) from Ellezelles/.exec(label);
    assert(match, label);
    const metres = Number(match[1]) * (match[2] === "km" ? 1000 : 1);
    assert(metres > 0 && metres < 5700, label);
    assert.equal(await page.locator(".viewport.riding,.film-suggestion").count(),0);
    await tap(page,"Back to train");
    await page.locator(".viewport.riding").waitFor();
    await page.locator(".film-suggestion").getByText("Flobecq station").waitFor();

    await tap(page,"Manual driving");
    await tap(page,"60 km/h");
    await page.waitForFunction(() => parseInt(document.querySelector(".speed")?.textContent) >= 30);
    await tap(page,"Ask Gaston");
    await page.locator(".tc-head").waitFor();
    await tap(page,"Back to train");
    await page.locator(".brake[aria-pressed=true]").waitFor();
    const output = page.locator(".destination output");
    const held = await output.innerText();
    await page.waitForTimeout(420);
    assert.equal(await output.innerText(),held,"A manual stop requires the driver to restart");
}

(async () => {
    const browser = await chromium.launch();
    const page = await browser.newPage({viewport:{width:390,height:844},isMobile:true,hasTouch:true});
    const errors = [];
    page.on("pageerror", e => errors.push(e.message));
    page.on("console", m => { if (m.type()==="error") errors.push(m.text().slice(0,320)); });
    page.setDefaultTimeout(15500);
    await page.addInitScript(() => {
        window.voices = [];
        window.Audio = class extends Audio {
            constructor(...args) { super(...args); window.voices.push(this); }
        };
    });
    try {
        await platform(page);
        await betweenStations(page);
        assert.deepEqual(errors,[]);
        console.log("Gaston’s orbit and eye-level views, uninterrupted narration, cab return and mid-ride stops passed.");
    } finally { await browser.close(); }
})();
