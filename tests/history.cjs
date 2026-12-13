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
    await open(sheet(p), await sheet(p).locator(".model").count() ? "Camera" : "Photo tools");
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

async function cutout(history) {
    const layer = history.locator(".match-station");
    await layer.waitFor();
    // Both transparent surroundings and an opaque building must be present.
    const coverage = await layer.evaluate(c => {
        const pixels = c.getContext("2d").getImageData(0,0,c.width,c.height).data;
        let solid = 0;
        for (let i=3; i<pixels.length; i+=4) if (pixels[i] === 255) solid++;
        return solid / (c.width * c.height);
    });
    assert(coverage > .04 && coverage < .5, "isolated station");
    return layer;
}

async function checkRails(layer) {
    // The rails keep the postcard's angle, so they can leave the frame through
    // the bottom or a side. Walk up the left edge, along the bottom and up the
    // right edge of the lower 40 %, including in the camera-free demo.
    const rails = await layer.evaluate(c => {
        const ctx = c.getContext("2d"), w = c.width, h = c.height, top = Math.floor(h * .6);
        const alpha = (x, y, width, height) =>
            [...ctx.getImageData(x, y, width, height).data].filter((_, i) => i % 4 === 3);
        const edge = [...alpha(0, top, 1, h-top), ...alpha(0, h-1, w, 1), ...alpha(w-1, top, 1, h-top).reverse()];
        let count = 0, previous = false;
        for (const a of edge) {
            // Count the solid metal, excluding translucent wooden sleepers.
            if (a === 255 && !previous) count++;
            previous = a === 255;
        }
        return count;
    });
    assert.equal(rails, 2);
}

async function demo(p) {
    const history = sheet(p);
    const original = await history.locator(".date-slider").inputValue();
    await open(history,"Try demo");
    const layer = await cutout(history);
    const dial = history.getByRole("slider", {name:"Station size"});
    assert.equal(await history.locator(".match-live").evaluate(v => v.srcObject), null);
    assert.equal(await history.locator(".view-old").isVisible(), false);
    assert.equal(await history.locator(".match-shot").isVisible(), false);
    await open(history,"Take photo");
    await history.locator('[data-result="different"]').waitFor();
    await open(history,"Retake");
    if (await history.getAttribute("data-place") === "ogy") {
        const portrait = p.viewportSize();
        await p.setViewportSize({width:844,height:390});
        await p.waitForFunction(() => document.querySelector(".match-station").clientWidth > 400);
        const frame = await layer.boundingBox();
        const shutter = await button(history,"Take photo").boundingBox();
        assert(frame.y >= 0 && shutter.y + shutter.height <= 390, "landscape framing and shutter");
        await p.mouse.move(frame.x + frame.width * .5, frame.y + frame.height * .45);
        await p.mouse.down();
        await p.mouse.move(frame.x + frame.width * .66, frame.y + frame.height * .45, {steps:6});
        await p.mouse.up();
        await p.setViewportSize(portrait);
    } else {
        await layer.press("Home");
    }
    await dial.press("ArrowRight");
    assert.equal(await dial.inputValue(), "101");
    await open(history,"Take photo");
    await history.locator('[data-result="close"]').waitFor();
    await checkRails(layer);
    const opacity = history.getByRole("slider", {name:"Station opacity"});
    await opacity.press("Home");
    assert.equal(await layer.evaluate(e => getComputedStyle(e).opacity), "0");
    assert.equal(await history.locator(".match-shot").isVisible(), true);
    await opacity.press("End");
    assert.equal(await layer.evaluate(e => getComputedStyle(e).opacity), "1");
    await open(history,"Compare");
    assert.equal(await layer.isVisible(), false);
    assert.equal(await history.locator(".date-pair span").last().innerText(),"Demo");
    await open(history,"Overlay");
    assert.equal(await layer.isVisible(), true);
    await open(history,"Done");
    const divider = history.locator(".date-slider");
    assert.equal(await divider.inputValue(), original);
    assert.equal(await layer.evaluate(c => c.width),0);
    assert.equal(await history.locator(".match-shot").evaluate(c => c.width),0);
    assert.equal(await history.evaluate(el => el.scrollWidth > el.clientWidth),false);
}

async function photoMatch(p) {
    const history = sheet(p);
    const video = history.locator(".match-live");
    await demo(p);
    await open(history,"Live camera");
    await button(history,"Take photo").waitFor();
    const layer = await cutout(history);
    await checkRails(layer);
    const before = await layer.evaluate(c => c.toDataURL());
    await layer.press("ArrowUp");
    await layer.press("ArrowLeft");
    assert.notEqual(await layer.evaluate(c => c.toDataURL()), before);
    const placed = await layer.evaluate(c => c.toDataURL());
    const track = await video.evaluateHandle(v => v.srcObject.getVideoTracks()[0]);
    await open(history,"Take photo");
    assert.equal(await track.evaluate(t => t.readyState),"ended");
    assert.equal(await layer.evaluate(c => c.toDataURL()), placed);
    assert.equal(await history.locator(".date-pair span").last().innerText(),"Your photo");
    await history.locator('[data-result="different"]').waitFor();
    await open(history,"Retake");
    await button(history,"Take photo").waitFor();
    const next = await video.evaluateHandle(v => v.srcObject.getVideoTracks()[0]);
    await open(history,"2024 ↔ 2025");
    await waitFor(p,"street");
    await p.waitForFunction(t => t.readyState === "ended", next);
    await open(history,ellezelles.label);
    await postcard(p,ellezelles);
    await track.dispose();
    await next.dispose();

    // Feed the reference photo through the live video path. No real camera,
    // GPS, account or network service is needed to exercise a positive match.
    await p.evaluate(() => {
        navigator.mediaDevices.getUserMedia = async () => {
            const image = document.querySelector(".view-new img");
            const canvas = document.createElement("canvas");
            canvas.width = image.naturalWidth;
            canvas.height = image.naturalHeight;
            canvas.getContext("2d").drawImage(image, 0, 0);
            return canvas.captureStream(10);
        };
    });
    try {
        await open(history,"Live camera");
        await open(history,"Take photo");
        await history.locator('[data-result="close"]').waitFor();
        await open(history,"Done");
        await p.evaluate(() => {
            navigator.mediaDevices.getUserMedia = async () => { throw new DOMException("Denied","NotAllowedError"); };
        });
        await open(history,"Live camera");
        await history.getByText(/Camera blocked/).waitFor();
        await open(history,"Try demo");
        await open(history,"Cancel");
    } finally {
        await p.evaluate(() => { delete navigator.mediaDevices.getUserMedia; });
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
        assert.equal(await button(sheet(p),"360°").count(),0);
        await photoMatch(p);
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
        assert.equal(await button(sheet(p),"360°").count(),0);
        await p.setViewportSize({width:320,height:568});
        await open(sheet(p),"3D station");
        await scene(p,"model");
        await open(sheet(p),"Photos");
        await postcard(p, flobecq);
        await demo(p);
        await postcard(p, flobecq);
        await p.keyboard.press("Escape");
        await sheet(p).waitFor({state:"detached"});
        await open(p,"Visit Ogy");
        await open(p,"3D station");
        await scene(p,"model");
        assert.equal(await button(sheet(p),"360°").count(),0);
        await open(sheet(p),"Photos");
        await postcard(p, ogy);
        await demo(p);
        await open(sheet(p),"By 2023 ↔ 2025");
        await pair(p, "street", "By 2023 ↔ 2025", "street/ogy-archive.webp", "street/ogy-2025.webp");
        await camera(p, ogy);
        await go(p,"lessines","3d");
        await pair(p, "street", "By 2023 ↔ 2025", "street/lessines-archive.webp", "street/lessines-2025.webp");
        assert.equal(await sheet(p).locator(".match-station").count(),0);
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
        await postcard(p, flobecq); // Old panorama bookmarks now open Photos.
        await demo(p);
        await compare(p);
        await open(sheet(p),"3D station");
        await waitFor(p,"model","failed");
        await open(sheet(p),"Show photos");
        await postcard(p, flobecq);
        assert.deepEqual(errors,[]);
        assert.equal(await p.locator("#blazor-error-ui").isVisible(),false);
        console.log("Postcards, recent views, photo capture, angle demo, 3D stations, live and frozen camera angles, release and WebGL fallback passed.");
    } catch (e) {
        console.error(errors, await p.locator("body").ariaSnapshot());
        throw e;
    }
}

(async () => {
    const browser = await chromium.launch({args:["--enable-unsafe-swiftshader","--use-fake-device-for-media-stream","--use-fake-ui-for-media-stream"]});
    try { await run(browser); } finally { await browser.close(); }
})();
