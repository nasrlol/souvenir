// Run with Node and Playwright installed, with both local .NET projects running.
const { chromium } = require("playwright");
const assert = require("node:assert/strict");

(async () => {
    const browser = await chromium.launch();
    try {
        const page = await browser.newPage({
            viewport: { width: 390, height: 844 },
            permissions: ["geolocation"],
            geolocation: { latitude: 50.72233, longitude: 3.78384, accuracy: 10 }
        });
        const errors = [];
        page.on("pageerror", e => errors.push(e.message));
        const click = name => page.getByRole("button", { name, exact: true }).click();
        await page.goto("http://localhost:5161");
        await click("◎ Locate me");
        await page.waitForSelector(".story h2:text-is('Ogy')");
        for (const stop of ["Ogy", "Flobecq", "Ellezelles"]) {
            await click("Route map");
            await click(stop);
            await click("Play puzzle →");
            await page.waitForSelector(".pz-title:text-is('" + stop + "')");
            if (stop === "Ellezelles") {
                await page.locator(".pz-a11y-target").nth(0).press("Enter");
                await page.locator(".pz-a11y-target").nth(1).press("Enter");
                await page.waitForSelector(".mast:has-text('1 / 3 fragments')");
            }
            await click("← Back to train");
        }
        await page.click(".mast button");
        await page.fill("#nickname", "Nina");
        await click("Rename");
        await page.fill("#nickname", "Noah");
        await click("Add player");
        await page.click(".family summary");
        await click("Connect");
        const room = await page.innerText(".family code");
        const url = "http://localhost:5162/family/" + room;
        for (const card of ["ogy", "ogy"]) {
            const response = await page.request.post(url, {
                data: { name: "Other phone", player: "b".repeat(32), card }
            });
            assert(response.ok());
        }
        await click("Refresh");
        await page.waitForSelector(".family li:has-text('Other phone')");
        assert.deepEqual(await page.locator(".family li b").allTextContents(), ["1", "1", "3"]);
        await page.click(".family li button");
        await click("← Train");
        await page.reload();
        await page.waitForSelector(".mast button:has-text('1/4')");
        await page.evaluate(() => {
            localStorage.clear();
            localStorage.setItem("souvenir.line87.v1", JSON.stringify(["ogy.fragment","ellezelles.fragment","flobecq.fragment"]));
        });
        await page.reload();
        await click("Route map");
        await click("Ogy");
        await click("Play finale →");
        await page.waitForSelector(".pz-title:has-text('The torn postcard')");
        assert.deepEqual(errors, []);
        console.log("Mobile journey, GPS, scoring, player switching, sync and finale passed.");
    } finally {
        await browser.close();
    }
})();
