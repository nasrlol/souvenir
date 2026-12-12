// Run with Playwright and the web project. No family API or live photo service needed.
const { chromium } = require("playwright");
const assert = require("node:assert/strict");
const origin = process.env.JOURNEY_URL || "http://localhost:5161";
const button = (parent, name) => parent.getByRole("button", { name, exact:true });
const open = (parent, name) => button(parent, name).click();
const sheet = p => p.locator(".station-history");
const waitFor = (p, view, state = "ready") => sheet(p).locator(`.history-frame.${view}[data-state="${state}"]`).waitFor();
const go = (p, stop, view = "street") => p.goto(new URL(`/?station=${stop}&view=${view}&lang=en`, origin).href);

async function compare(p) {
    const slider = sheet(p).getByRole("slider");
    await slider.press("Home");
    assert.equal(await slider.inputValue(), "0");
    const frame = sheet(p).locator(".history-frame");
    const first = await frame.screenshot();
    await slider.press("End");
    assert.equal(await slider.inputValue(), "100");
    assert.notDeepEqual(await frame.screenshot(), first);
    await slider.press("Home");
    assert.equal(await frame.evaluate(el => el.style.getPropertyValue("--split")), "0%");
}

async function scene(p, view) {
    await waitFor(p,view);
    const canvas = sheet(p).locator("canvas");
    const start = await canvas.screenshot();
    await canvas.press("ArrowRight");
    await open(sheet(p),"Zoom in");
    assert.notDeepEqual(await canvas.screenshot(), start);
    await open(sheet(p),"Reset view");
    assert.deepEqual(await canvas.screenshot(), start);
    if (view === "model") {
        await open(sheet(p),"Other side");
        assert.notDeepEqual(await canvas.screenshot(),start);
    }
    const before = await p.evaluate(() => window.drawCount);
    await p.waitForTimeout(200);
    assert.equal(await p.evaluate(() => window.drawCount),before,"idle view must not redraw");
}

async function run(browser) {
    const p = await browser.newPage({viewport:{width:390,height:844}, isMobile:true, hasTouch:true,
        reducedMotion:"reduce", permissions:["camera"]});
    p.setDefaultTimeout(12000);
    const errors = [];
    p.on("pageerror", e => errors.push(e.message));
    p.on("response", r => { if (r.status()>=400) errors.push(r.status()+" "+r.url()); });
    await p.addInitScript(() => {
        window.drawCount = 0;
        const proto = WebGL2RenderingContext.prototype, draw = proto.drawArrays;
        proto.drawArrays = function(...args) { window.drawCount++; return draw.apply(this,args); };
    });
    try {
        await go(p,"ellezelles");
        await waitFor(p,"street");
        assert.equal(await p.evaluate(() => performance.getEntriesByType("resource").some(r => r.name.includes("-360-") || r.name.endsWith("/station.js"))),false);
        await compare(p);
        await open(sheet(p),"2020 ↔ 2025");
        await waitFor(p,"site");
        await open(sheet(p),"Postcard ↔ 2025");
        await waitFor(p,"postcard");
        await open(sheet(p),"360°");
        await scene(p,"panorama");
        assert.equal(await sheet(p).getByRole("slider").count(),0);
        await open(sheet(p),"3D station");
        await scene(p,"model");
        await open(sheet(p),"Camera");
        await open(p,"Open camera");
        await button(p,"Freeze").waitFor();
        const track = await p.locator(".shutter video").evaluateHandle(v => v.srcObject.getVideoTracks()[0]);
        await open(p,"Street photos and 3D station →");
        await waitFor(p,"street");
        assert.equal(await track.evaluate(v => v.readyState),"ended");
        await track.dispose();
        await open(sheet(p),"Back to train");
        await p.locator(".controls button:enabled").first().waitFor();
        await open(p,"Visit Flobecq");
        await open(p,"Compare");
        await waitFor(p,"street");
        await open(sheet(p),"360°");
        await scene(p,"panorama");
        await compare(p);
        await p.setViewportSize({width:320,height:568});
        await open(sheet(p),"3D station");
        await scene(p,"model");
        await open(sheet(p),"Street");
        await waitFor(p,"street");
        await open(sheet(p),"360°");
        await open(sheet(p),"Street");
        await waitFor(p,"street");
        await p.keyboard.press("Escape");
        await sheet(p).waitFor({state:"detached"});
        await open(p,"Visit Ogy");
        await open(p,"3D station");
        await scene(p,"model");
        assert.equal(await button(sheet(p),"360°").count(),0);
        await open(sheet(p),"Street");
        await waitFor(p,"street");
        await open(sheet(p),"Postcard ↔ 2025");
        await waitFor(p,"postcard");
        await go(p,"lessines","3d");
        await waitFor(p,"street");
        assert.equal(await sheet(p).getByRole("button",{name:/3D|Camera|360|Postcard/}).count(),0);
        await open(sheet(p),"N42 · 2025");
        await waitFor(p,"end");
        assert.equal(await sheet(p).getByRole("slider").count(),0);
        assert.equal(await sheet(p).evaluate(el=>el.scrollWidth>el.clientWidth),false);
        await p.addInitScript(() => {
            const get = HTMLCanvasElement.prototype.getContext;
            HTMLCanvasElement.prototype.getContext = function(type,...args) {
                return type === "webgl2" ? null : get.call(this,type,...args);
            };
        });
        await go(p,"flobecq","360");
        await waitFor(p,"panorama");
        await compare(p);
        await open(sheet(p),"3D station");
        await waitFor(p,"model","failed");
        await open(sheet(p),"Show photos");
        await waitFor(p,"street");
        assert.deepEqual(errors,[]);
        assert.equal(await p.locator("#blazor-error-ui").isVisible(),false);
        console.log("Street pairs, 360° alignment controls, three stations, camera release and WebGL fallback passed.");
    } catch (e) {
        console.error(errors, await p.locator("body").ariaSnapshot());
        throw e;
    }
}

(async () => {
    const browser = await chromium.launch({args:["--enable-unsafe-swiftshader","--use-fake-device-for-media-stream","--use-fake-ui-for-media-stream"]});
    try { await run(browser); } finally { await browser.close(); }
})();
