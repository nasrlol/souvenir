// Run node tests/activities.cjs with Playwright, Chromium and the web app. No family server needed.
const { chromium } = require("playwright");
const assert = require("node:assert/strict");
const origin = process.env.JOURNEY_URL || "http://localhost:5161";
const button = (root, name) => root.getByRole("button", { name, exact: true });
const tap = (root, name) => button(root, name).tap();
const focused = el => el.evaluate(node => document.activeElement === node);

async function mobileLayout(panel) {
    const problems = await panel.evaluate(el => {
        const issues = [];
        if (el.scrollWidth > el.clientWidth) issues.push("Horizontal overflow");
        for (const control of el.querySelectorAll("button, a, summary, input")) {
            if (!control.getClientRects().length) continue;
            const { width, height } = control.getBoundingClientRect();
            if (width < 44 || height < 44)
                issues.push([control.outerHTML.slice(0, 110), width, height]);
        }
        return issues;
    });
    assert.deepEqual(problems, []);
}

async function questions(page, panel) {
    assert.equal(await panel.getAttribute("aria-modal"), "true");
    assert(await focused(panel));
    await page.keyboard.press("Tab");
    assert(await focused(button(panel, "Back to train")));
    assert.equal(await page.locator(".ride").evaluate(el => el.inert), true);
    await panel.getByText("Ellezelles", { exact: true }).waitFor();
    assert.match(await panel.locator(".tc-head").innerText(), /0 m from Ellezelles/);
    assert.match(await panel.locator(".tc-bubble p").innerText(), /above the station/);
    await panel.locator(".tc-bubble img").evaluate(img => img.decode());
    await mobileLayout(panel);

    await tap(panel, /^Flobecq ·/);
    await panel.getByText("Flobecq", { exact: true }).waitFor();
    assert.match(await panel.locator(".tc-place").innerText(), /5\.7 km from the train/);
    assert.match(await panel.locator(".tc-bubble p").innerText(), /Butter/);
    assert.match(await panel.getByRole("link").getAttribute("href"), /\.pdf#page=156$/i);
    assert(await focused(panel.locator(".tc-place")));
    await tap(panel, "What’s near the train?");
    await panel.getByText("Ellezelles", { exact: true }).waitFor();
}

async function quizzes(panel) {
    await tap(panel, "Family quiz");
    await tap(panel, "The driver");
    const status = panel.getByRole("status");
    await status.getByText("Try another answer.").waitFor();
    assert(await button(panel, "The driver").isDisabled());
    await panel.getByText("A hint from Gaston").tap();
    await panel.getByText(/above the station/).waitFor();
    await mobileLayout(panel);

    // Starting at Ellezelles puts all ten topics in ascending distance order.
    const answers = [
        ["Ellezelles", "The stationmaster"], ["Rigaudrye", "Zottegem"],
        ["Flobecq-Planche", "Flobecq (Planche)"], ["Pays des Collines", "An owl"],
        ["Flobecq", "Butter"], ["Flobecq – Ogy", "Medicinal plants"],
        ["Ogy", "Round"], ["Ogy – Ghoy", "The Dendre"], ["Ghoy", "5.8 km"],
        ["Lessines", "The old hospital"]
    ];
    for (const [location, answer] of answers) {
        await panel.getByText(location, { exact: true }).waitFor();
        const choices = panel.getByRole("group", { name: await panel.locator("#tc-quiz").innerText() });
        assert.equal(await choices.getByRole("button").count(), 3);
        await tap(choices, answer);
        await status.getByText("That’s it!").waitFor();
        assert((await status.innerText()).length > 30, "Missing explanation at " + location);
        assert.match(await panel.getByRole("link").getAttribute("href"), /^https:\/\//);
        assert.equal(await choices.getByRole("button", { disabled: true }).count(), 3);
        await tap(panel, "Next question");
    }
    await button(panel, "The driver").waitFor();
    assert(await button(panel, "The driver").isEnabled());
}

async function puzzles(panel) {
    await tap(panel, "Puzzle");
    const game = panel.getByRole("region", { name: "Postcard games" });
    async function checkCard(title) {
        await game.getByRole("heading", { name: title }).waitFor();
        await game.getByRole("img", { name: /.+/ }).evaluate(img => img.decode());
        await mobileLayout(panel);
    }
    async function solved(text) {
        await game.locator(".tp-solved").getByText(text).waitFor();
        await tap(game, /^Another puzzle/);
    }
    await checkCard("A street from memory");
    await tap(game, "Turn the card over");
    await tap(game, "Right");
    await tap(game, "A dome");
    await game.getByText(/keep your place/).waitFor();
    await tap(game, "Peek again");
    await tap(game, "Turn the card over");
    await tap(game, "A point");
    await tap(game, "Round");
    await solved(/Good memory/);

    await checkCard("The vanishing point");
    await tap(game, "Check");
    await game.getByText(/farther to the right/).waitFor();
    await tap(game, "Ask Gaston");
    await game.getByText(/four fifths/).waitFor();
    const slider = game.getByRole("slider", { name: "Position along the horizon" });
    await slider.press("End");
    for (let i = 0; i < 15; i++) await slider.press("ArrowLeft");
    assert.equal(await slider.getAttribute("aria-valuetext"), "80 %");
    await button(game, "Check").press("Enter");
    await solved(/vanishing point/);

    await checkCard("Two sides of Ogy");
    await tap(game, "Platform side");
    await game.getByRole("img", { name: /Platform view/ }).evaluate(img => img.decode());
    await tap(game, "Rails");
    await game.getByText(/road in the other picture/).waitFor();
    await tap(game, "Name board");
    await tap(game, "Street side");
    await tap(game, "Two roof heights");
    await solved(/lower wing/);

    await checkCard("The missing name");
    await tap(game, "Zoom in");
    await tap(game, "L");
    await game.getByText(/letter M/).waitFor();
    await tap(game, "M");
    await tap(panel, "Questions");
    await tap(panel, "Puzzle");
    assert(await button(game, "M").isDisabled(), "Changing activities lost the first letter");
    for (const letter of "ARCEL") await tap(game, letter);
    await game.getByText(/Baraque Marcel!/).waitFor();
    await tap(game, "Play again");
    assert(await button(game, "M").isEnabled());
    await tap(game, "Next puzzle");
    await checkCard("A street from memory");
}

async function french(page) {
    await page.goto(new URL("/?ride=1&lang=fr&station=ogy", origin).href);
    await tap(page, "Mes questions");
    const panel = page.getByRole("dialog", { name: "Demandez à Gaston" });
    await panel.getByText("Ogy", { exact: true }).waitFor();
    assert.match(await panel.locator(".tc-head").innerText(), /9,2 km depuis Ellezelles/);
    await panel.getByText(/troupeau de moutons/).waitFor();
    await mobileLayout(panel);
    await tap(panel, "Quiz famille");
    await tap(panel, "Ronde");
    await panel.getByRole("status").getByText(/oculus/).waitFor();
    await tap(panel, "Jeu");
    await panel.getByRole("heading", { name: "Les deux faces d’Ogy" }).waitFor();
    await mobileLayout(panel);
    await tap(panel, "Retour au train");
    await panel.waitFor({ state: "detached" });
}

async function manual(page) {
    await page.goto(new URL("/?demo=1&lang=en&station=flobecq", origin).href);
    await tap(page, /Ask Gaston$/);
    const panel = page.getByRole("dialog", { name: "Ask Gaston" });
    await panel.getByText("Flobecq", { exact: true }).waitFor();
    assert.match(await panel.locator(".tc-head").innerText(), /5\.7 km from Ellezelles/);
    await tap(panel, "Puzzle");
    await panel.getByRole("heading", { name: "The vanishing point" }).waitFor();
    await tap(panel, "Back to train");
    await panel.waitFor({ state: "detached" });
    assert.equal(await button(page, "Brake").getAttribute("aria-pressed"), "true");
}

(async () => {
    const browser = await chromium.launch();
    const page = await browser.newPage({
        viewport: { width: 320, height: 568 }, isMobile: true, hasTouch: true, reducedMotion: "reduce"
    });
    const errors = [];
    page.on("pageerror", e => errors.push(e.message));
    page.on("console", m => { if (m.type() === "error") errors.push(m.text().slice(0, 400)); });
    page.setDefaultTimeout(15000);
    try {
        await page.goto(new URL("/?ride=1&lang=en&station=ellezelles", origin).href);
        const opener = button(page, "Ask Gaston");
        await opener.click();
        const panel = page.getByRole("dialog", { name: "Ask Gaston" });
        await panel.waitFor();
        await questions(page, panel);
        await quizzes(panel);
        await puzzles(panel);
        await page.keyboard.press("Escape");
        await panel.waitFor({ state: "detached" });
        assert(await focused(opener), "Return focus to the button that opened the sheet");
        await button(page, "Stamp book · 0/8").waitFor();
        await page.setViewportSize({ width: 360, height: 640 });
        await french(page);
        await manual(page);
        assert.deepEqual(errors, []);
        console.log("Ten quizzes, four postcard games, French Ogy, manual Flobecq and mobile accessibility checks passed.");
    } catch (e) {
        console.error(errors, await page.locator("body").ariaSnapshot());
        throw e;
    } finally { await browser.close(); }
})();
