// Run with the Blazor web app on 5161. No location or camera permissions are granted.
const { chromium } = require("playwright");
const assert = require("node:assert/strict");
const origin = process.env.JOURNEY_URL || "http://localhost:5161";
const button = (root, name) => root.getByRole("button", { name, exact: true });
const click = (root, name) => button(root, name).click();

async function selectLine(page) {
    await page.goto(origin);
    await page.locator(".routes").waitFor();
    assert.deepEqual(await page.locator(".route-name strong").allTextContents(), ["L87","L86","L98","L142","L613"]);
    assert.equal(await page.locator(".lines").evaluate(s => s.scrollWidth > s.clientWidth), false);
    await page.locator(".route-card").nth(1).click();
    assert.match(await page.locator(".guide a").getAttribute("href"), /ligne-86.html$/);
    await page.locator(".lines .return").click();
    await page.locator(".recommended").click();
    assert.match(await page.locator(".summary").innerText(), /13,2 km [(]≈ 3 h à pied[)]/);
    assert.equal(await page.locator(".direction,.route-stops").count(),0);
    await page.locator(".walk-map canvas").waitFor();
    await click(page, "En famille");
    const family = page.locator("dialog.family");
    const name = family.getByLabel("Pseudo", { exact: true });
    await name.fill("Noémie");
    await click(family, "Valider");
    await name.fill("Jules");
    await click(family, "Ajouter");
    await family.locator("li").filter({hasText:"Jules"}).waitFor();
    assert.equal(await family.locator("li").count(), 2);
    await click(family, "Jouer avec Noémie");
    await family.waitFor({state:"detached"});
    await click(page.locator(".line-options"), "Conduite manuelle");
}

async function manual(page) {
    const panel = page.locator(".driver-panel");
    await panel.getByRole("heading", {name:"Ellezelles → Flobecq"}).waitFor();
    assert.equal(await page.locator(".film-suggestion").count(), 0);
    const throttle = button(panel, "60 km/h");
    const atRest = await throttle.boundingBox();
    await click(panel,"18 km/h");
    await page.waitForFunction(() => parseInt(document.querySelector(".speed")?.textContent) >= 15);
    await click(panel,"Frein");
    await panel.locator(".brake[aria-pressed=true]").waitFor();
    assert.equal(await page.locator(".film-suggestion").count(), 0, "Braking between stops isn't an arrival");
    const stopped = await panel.locator("output").innerText();
    await page.waitForTimeout(360);
    assert.equal(await panel.locator("output").innerText(), stopped);
    await throttle.click();
    await page.waitForFunction(() => parseInt(document.querySelector(".speed")?.textContent) >= 30);
    assert(Math.abs((await throttle.boundingBox()).y - atRest.y) <= 2, "Throttle moved on departure");
    assert.equal(await page.locator(".controls button").count(), 1);
    await click(page, "Vue de dessus");
    await page.waitForFunction(() => window.LLDS?.map?.getPitch() === 0);
    await click(page, "Vue inclinée");
    await page.waitForFunction(() => window.LLDS.map.getPitch() > 45);
    await panel.getByRole("heading", {name:"Flobecq → Ogy"}).waitFor({timeout:26000});
    assert.equal(parseInt(await panel.locator(".speed").innerText()), 0);
    assert.equal(await panel.locator(".brake").getAttribute("aria-pressed"), "true");
    assert.equal(await page.evaluate(() => window.gpsStarts), 0);
    await click(page, "Voir le film Gare de Flobecq, 36 secondes");
    await page.locator(".cinema h1").getByText("Gare de Flobecq").waitFor();
    await click(page, "← Retour");
    assert.equal(await page.locator(".film-suggestion").count(), 0);
    assert.equal(await panel.locator(".brake").getAttribute("aria-pressed"), "true");
    await click(panel,"Visiter la gare →");
    await page.locator(".turn .who").getByText("Noémie").waitFor();
    await page.locator(".turn .pass").click();
    await page.locator(".turn .who").getByText("Jules").waitFor();
    await page.locator(".place h1").getByText("Flobecq").waitFor();
    await button(page,"Cachets · 0/8").waitFor();
    await click(page,"Conduite manuelle");
    await panel.getByRole("heading", {name:"Flobecq → Ogy"}).waitFor();
    await click(page,"Quitter la démo");
    await click(page,"Jouer →");
    await page.locator(".pz-title").waitFor();
    await click(page,"← Retour au train");
}

(async () => {
    const browser = await chromium.launch();
    const page = await browser.newPage({viewport:{width:390,height:852}, isMobile:true, hasTouch:true});
    const errors = [];
    page.on("pageerror", e => errors.push(e.message));
    page.on("console", m => { if (m.type() === "error") errors.push(m.text().slice(0,350)); });
    page.setDefaultTimeout(9000);
    await page.addInitScript(() => {
        window.gpsStarts = 0;
        navigator.geolocation.watchPosition = () => { window.gpsStarts++; throw Error("Unexpected GPS"); };
    });
    try {
        await selectLine(page);
        await manual(page);
        await page.setViewportSize({width:320,height:568});
        await page.goto(new URL("/?demo=1&lang=en", origin).href);
        await page.getByRole("heading",{name:"Ellezelles → Flobecq"}).waitFor();
        assert.equal(await page.evaluate(() => document.body.scrollWidth > innerWidth), false);
        await page.goto(new URL("/?demo=1&lang=en&station=ogy", origin).href);
        await page.locator(".film-suggestion").waitFor();
        const throttle = button(page, "60 km/h");
        await page.locator(".throttle button:enabled").first().waitFor();
        assert.equal(await page.evaluate(() => document.body.scrollHeight > innerHeight), false, "Fit the dock with a film suggestion");
        const before = await throttle.boundingBox();
        await throttle.click();
        await page.locator(".film-suggestion").waitFor({state:"detached"});
        assert(Math.abs((await throttle.boundingBox()).y - before.y) <= 2, "Film strip shifted the throttle");
        assert.equal(await page.evaluate(() => window.gpsStarts), 0);
        assert.deepEqual(errors, []);
        console.log("Line cards, two players, Ellezelles departure, braking, station arrival and direct demo passed.");
    } catch (e) {
        console.error(errors, await page.locator("body").ariaSnapshot());
        throw e;
    } finally { await browser.close(); }
})();
