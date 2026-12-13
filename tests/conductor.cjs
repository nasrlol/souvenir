// Run with Playwright, Chromium and the web project. No external API required.
const { chromium } = require("playwright");
const assert = require("node:assert/strict");
const origin = process.env.JOURNEY_URL || "http://localhost:5161";
const open = (page, query) => page.goto(new URL("/?lang=en&" + query, origin).href);
const button = (page, name) => page.getByRole("button", {name, exact:true});
const tap = (page, name) => button(page, name).tap();
const frame = page => page.locator('.history-frame[data-state="ready"][data-camera="guide"] canvas');

async function stationLanguage(page) {
    await open(page,"ride=1&station=ellezelles");
    await page.locator(".ask:enabled").waitFor();
    await page.locator(".script").tap();
    for (const french of [false, true, false]) {
        const code = french ? "fr" : "en";
        await button(page, french ? "Mes questions" : "Ask Gaston").waitFor();
        assert.equal(await page.locator("main").getAttribute("lang"), code);
        assert.equal(await page.locator("html").getAttribute("lang"), code);
        assert.equal(new URL(page.url()).searchParams.get("lang"), code);
        assert.equal(await page.locator(".actions button").count(), 1);
        assert.equal(await page.locator(".actions button").innerText(), french ? "Jouer →" : "Play puzzle →");
        assert.match(await page.locator(".story p").innerText(), french ? /Vos billets/ : /Tickets, please/);
        await page.locator(".lang").tap();
    }
    await page.reload();
    await page.locator(".ask:enabled").waitFor();
    await tap(page,"Jouer →");
    await page.locator(".pz-ellezelles").waitFor();
    await tap(page,"← Retour au train");
    await tap(page,"Passer en anglais");
    await tap(page,"Play puzzle →");
    await page.locator(".pz-ellezelles").waitFor();
    await tap(page,"← Back to train");
    // A direct photo link without a language must use the saved choice too.
    await page.goto(new URL("/?view=street&station=ellezelles",origin).href);
    await tap(page,"Try demo");
    await page.getByRole("slider",{name:"Station size"}).waitFor();
    await tap(page,"Cancel");
}

async function interruptions(page) {
    await open(page,"ride=1&station=lessines");
    await page.locator("#cab[data-painted]").waitFor();
    const actor=page.locator(".window-seat .guide-actor");
    await tap(page,"Listen to Gaston");
    const first=await actor.elementHandle();
    await page.waitForFunction(el=>Number(el.closest(".guide-stage").style.getPropertyValue("--platform"))>.32, first);
    await tap(page,"Stop story");
    await page.locator(".guide-stage.returning").waitFor();
    await tap(page,"Listen to Gaston");
    await page.locator(".guide-stage.on-stage:not(.arriving,.returning)").waitFor();
    await tap(page,"Switch to French");
    await button(page,"Arrêter le récit").waitFor();
    await page.waitForFunction(()=>window.voices.at(-1)?.src.endsWith("/voice/fr/lessines.mp3"));
    await tap(page,"Passer en anglais");
    await page.waitForFunction(()=>{
        const track=window.voices.at(-1);
        return !track?.paused && track?.src.endsWith("/voice/lessines.mp3");
    });
    assert(await first.evaluate(el=>el===document.querySelector(".guide-actor")),
        "A rapid replay or language change should reuse Gaston’s canvas");
    assert.equal(await page.evaluate(()=>window.voices.filter(track=>!track.paused).length),1);
    await first.dispose();
    await tap(page,"Stop story");
    await actor.waitFor({state:"detached"});
    assert.equal(await page.locator(".listen img.away").count(),0);

    await page.emulateMedia({reducedMotion:"reduce"});
    await tap(page,"Listen to Gaston");
    await actor.waitFor();
    assert.equal(await actor.evaluate(el=>el.style.transform),"");
    const still=await actor.screenshot();
    await page.waitForTimeout(380);
    assert.deepEqual(await actor.screenshot(),still,"Reduced motion keeps a static portrait");
    await tap(page,"Stop story");
    await actor.waitFor({state:"detached"});
    await page.emulateMedia({reducedMotion:"no-preference"});
}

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
        await stationLanguage(page);
        await interruptions(page);
        await platform(page);
        await betweenStations(page);
        assert.deepEqual(errors,[]);
        console.log("Replays, language changes, reduced motion, orbit, uninterrupted narration and mid-ride stops passed.");
    } finally { await browser.close(); }
})();
