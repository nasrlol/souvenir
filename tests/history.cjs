// Run with Playwright and the web project. No family API or live photo service needed.
const { chromium } = require("playwright");
const assert = require("node:assert/strict");
const origin = process.env.JOURNEY_URL || "http://localhost:5161";
const button = (parent, name) => parent.getByRole("button", { name, exact:true });
const open = (parent, name) => button(parent, name).click();
const sheet = p => p.locator(".station-history");
const waitFor = (p, view, state = "ready") => sheet(p).locator(`.history-frame.${view}[data-state="${state}"]`).waitFor();
const go = (p, stop, view = "street") => p.goto(new URL(`/?station=${stop}&view=${view}&lang=en`, origin).href);

// Flobecq's modern view faces the square, but the camera opens on the platform.
const ellezelles = {
    platform:"puzzles/img/ellezelles-la-gare-1906.jpg", alternate:"trails/ellezelles.jpg",
    recent:"street/ellezelles-2025.webp", label:"Railway era ↔ 2025", title:"Rails and wagons · mailed in 1906"
};
const flobecq = {
    platform:"puzzles/img/flobecq-la-gare-train.jpg", alternate:"trails/flobecq.jpg",
    recent:"street/flobecq-square-2024.webp", label:"c. 1910 ↔ 2024", title:"Station square · c. 1910"
};
const ogy = {
    platform:"puzzles/img/ogy-4-tout-le-monde-descend.jpg",
    recent:"street/ogy-trail.webp", label:"Railway era ↔ 2025", title:"The rails beside Ogy platform"
};

async function source(locator, expected) {
    const actual = await locator.evaluate(async image => {
        await image.decode();
        return new URL(image.currentSrc).pathname;
    });
    assert.equal(actual, "/" + expected);
}

async function pair(p, mode, label, oldPhoto, newPhoto) {
    await waitFor(p, mode);
    const history = sheet(p);
    assert.equal(await button(history, label).getAttribute("aria-pressed"), "true");
    await source(history.locator(".view-old"), oldPhoto);
    await source(history.locator(".view-new img"), newPhoto);
}

async function postcard(p, stop) {
    const card = stop === flobecq ? stop.alternate : stop.platform;
    await pair(p, "postcard", stop.label, card, stop.recent);
    assert.equal(await sheet(p).locator(".views-caption h2").innerText(), stop.title);
    assert.equal(await sheet(p).getByRole("slider").inputValue(), "66");
}

async function camera(p, stop) {
    await open(sheet(p), "Camera");
    const shutter = p.locator(".shutter[open]");
    await source(shutter.locator(".sh-past img"), stop.platform);
    await open(shutter, "Open camera");
    await button(shutter, "Freeze").waitFor();
    const video = shutter.locator("video");
    const track = await video.evaluateHandle(v => v.srcObject.getVideoTracks()[0]);
    const reveal = shutter.getByRole("slider", {name:"Reveal postcard"});
    const zoom = shutter.getByRole("slider", {name:"Postcard zoom"});
    const angles = shutter.getByRole("group", {name:"Railway postcards"});
    async function switchAngle(index, expected, frozen) {
        await reveal.press("ArrowUp");
        const split = await reveal.inputValue();
        assert.notEqual(split, "50");
        await zoom.press("ArrowUp");
        assert.notEqual(await zoom.inputValue(), "100");
        const choice = angles.getByRole("button").nth(index);
        await choice.click();
        await source(shutter.locator(`.sh-past img[src="${expected}"]`), expected);
        assert.equal(await choice.getAttribute("aria-pressed"), "true");
        assert.equal(await reveal.inputValue(), split);
        assert.equal(await shutter.evaluate(d => d.style.getPropertyValue("--split")), (100 - Number(split)) + "%");
        await p.waitForFunction(() => document.querySelector(".shutter .sh-align input")?.value === "100");
        assert.equal(await video.evaluate((v, t) => v.srcObject.getVideoTracks()[0] === t, track), true);
        assert.equal(await track.evaluate(t => t.readyState), "live");
        assert.equal(await video.evaluate(v => v.paused), frozen);
    }
    try {
        await source(shutter.locator(".sh-past img"), stop.platform);
        if (stop.alternate) {
            await switchAngle(1, stop.alternate, false);
            await open(shutter, "Freeze");
            await switchAngle(0, stop.platform, true);
            await open(shutter, "Resume");
            await button(shutter, "Freeze").waitFor();
        } else {
            assert.equal(await angles.count(), 0);
            assert.equal(await shutter.locator(".sh-caption").innerText(), stop.title);
        }
        await open(shutter, "Street photos and 3D station →");
        await postcard(p, stop);
        await p.waitForFunction(t => t.readyState === "ended", track);
    } finally {
        await track.dispose();
    }
}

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
        await postcard(p, ellezelles);
        assert.match(await sheet(p).locator(".views-caption").innerText(), /1906 postmark dates the mailing/);
        assert.equal(await p.evaluate(() => performance.getEntriesByType("resource").some(r => r.name.includes("-360-") || r.name.endsWith("/station.js"))),false);
        await compare(p);
        await open(sheet(p),"2024 ↔ 2025");
        await pair(p, "street", "2024 ↔ 2025", "street/ellezelles-other.webp", "street/ellezelles-2025.webp");
        await open(sheet(p),"2020 ↔ 2025");
        await pair(p, "site", "2020 ↔ 2025", "street/ellezelles-2020.webp", "street/ellezelles-2025.webp");
        await open(sheet(p),ellezelles.label);
        await postcard(p, ellezelles);
        await open(sheet(p),"360°");
        await scene(p,"panorama");
        assert.equal(await sheet(p).getByRole("slider").count(),0);
        await open(sheet(p),"3D station");
        await scene(p,"model");
        await camera(p, ellezelles);
        await open(sheet(p),"Back to train");
        await p.locator(".controls button:enabled").first().waitFor();
        await open(p,"Visit Flobecq");
        await open(p,"Compare");
        await postcard(p, flobecq);
        await compare(p);
        await open(sheet(p),"2020 ↔ 2025");
        await pair(p, "street", "2020 ↔ 2025", "street/flobecq-2020.webp", "street/flobecq-2025.webp");
        await camera(p, flobecq);
        await open(sheet(p),"360°");
        await scene(p,"panorama");
        await compare(p);
        await p.setViewportSize({width:320,height:568});
        await open(sheet(p),"3D station");
        await scene(p,"model");
        await open(sheet(p),"Photos");
        await postcard(p, flobecq);
        await open(sheet(p),"360°");
        await open(sheet(p),"Photos");
        await postcard(p, flobecq);
        await p.keyboard.press("Escape");
        await sheet(p).waitFor({state:"detached"});
        await open(p,"Visit Ogy");
        await open(p,"3D station");
        await scene(p,"model");
        assert.equal(await button(sheet(p),"360°").count(),0);
        await open(sheet(p),"Photos");
        await postcard(p, ogy);
        await open(sheet(p),"By 2023 ↔ 2025");
        await pair(p, "street", "By 2023 ↔ 2025", "street/ogy-archive.webp", "street/ogy-2025.webp");
        await camera(p, ogy);
        await go(p,"lessines","3d");
        await pair(p, "street", "By 2023 ↔ 2025", "street/lessines-archive.webp", "street/lessines-2025.webp");
        assert.match(await sheet(p).locator("header small").textContent(), /Recent views/);
        assert.deepEqual(await sheet(p).locator(".date-options button").allTextContents(), ["By 2023 ↔ 2025", "N42 · 2025"]);
        assert.equal(await sheet(p).getByRole("button",{name:/3D|Camera|360|Postcard|Railway era/}).count(),0);
        await open(sheet(p),"N42 · 2025");
        await waitFor(p,"end");
        await source(sheet(p).locator(".view-new img"), "street/lessines-n42.webp");
        assert.equal(await sheet(p).locator(".view-old").count(),0);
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
        await postcard(p, flobecq);
        assert.deepEqual(errors,[]);
        assert.equal(await p.locator("#blazor-error-ui").isVisible(),false);
        console.log("Postcards, recent views, 360° controls, 3D stations, live and frozen camera angles, release and WebGL fallback passed.");
    } catch (e) {
        console.error(errors, await p.locator("body").ariaSnapshot());
        throw e;
    }
}

(async () => {
    const browser = await chromium.launch({args:["--enable-unsafe-swiftshader","--use-fake-device-for-media-stream","--use-fake-ui-for-media-stream"]});
    try { await run(browser); } finally { await browser.close(); }
})();
