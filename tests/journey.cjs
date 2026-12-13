// Run node tests/journey.cjs with Playwright, Chromium and both local .NET projects.
// Each run uses an isolated browser context and creates one room on the local server.
// If JOURNEY_URL overrides the web URL, include its origin in the service's FamilyOrigin.
const { chromium } = require("playwright");
const assert = require("node:assert/strict");
const webUrl = new URL(process.env.JOURNEY_URL || "http://localhost:5161");
webUrl.searchParams.set("lang", "en");
webUrl.searchParams.set("ride", "1");

const button = (root, name) => root.getByRole("button", { name, exact: true });
const heading = (page, name) => page.getByRole("heading", { name, exact: true }).waitFor();
const click = (root, name) => button(root, name).click();
const back = page => click(page, "← Back to train");

async function station(page, name) {
    await click(page, "Visit " + name);
    await heading(page, name);
}

async function compareOgy(page) {
    await click(page, "Time shutter");
    const viewer = page.getByRole("dialog", { name: "Ogy" });
    await click(viewer, "Open camera");
    await button(viewer, "Freeze").waitFor();
    const track = await viewer.locator("video").evaluateHandle(video => video.srcObject.getVideoTracks()[0]);
    const reveal = viewer.getByRole("slider", { name: "Reveal postcard" });
    await reveal.press("End");
    assert.equal(await reveal.inputValue(), "100");
    await click(viewer, "Close time shutter");
    await viewer.waitFor({ state: "detached" });
    assert.equal(await track.evaluate(camera => camera.readyState), "ended");
    await track.dispose();

    await click(page.locator(".dock"), "Films");
    const cinema = page.locator(".cinema");
    await heading(page, "Ogy station");
    await cinema.locator("video").evaluate(video => video.play());
    await click(cinema, "Postcard");
    await cinema.locator("figure img").evaluate(image => image.decode());
    await click(cinema, "← Back");
}

async function album(page, stamps) {
    await page.locator(".mast").getByRole("button", { name: new RegExp(stamps + "\\s*/\\s*8") }).click();
    const book = page.locator(".stamp-book");
    await book.waitFor();
    assert.equal(await book.locator(".sb-item").count(), 8);
    assert.equal(await book.locator(".sb-item:enabled").count(), stamps);
    await book.getByRole("button", { name: /Ellezelles, The 1906 postcard, stamped/i }).click();
    await book.locator("figure img").evaluate(image => image.decode());
    await book.getByRole("button", { name: "Back to album" }).first().click();
    if (stamps === 8) {
        await click(book, "Next page");
        await book.getByText("Page 2 of 4").waitFor();
        await click(book, "Open index");
        await book.getByRole("heading", { name: "Index" }).waitFor();
        await click(book, "Return to page");
    }
    await click(book, "Close album");
}

async function family(page) {
    await click(page.locator(".dock"), "Family");
    const board = page.getByRole("dialog", { name: "Family album" });
    await click(board, "Rename Explorer");
    await board.getByLabel("Nickname", { exact: true }).fill("Nina");
    await click(board, "Save");
    await board.locator("li").filter({ hasText: "Nina" }).waitFor();
    await board.getByLabel("Nickname", { exact: true }).fill("Noah");
    await click(board, "Add player");
    await board.locator("li").filter({ hasText: "Noah" }).waitFor();
    await board.getByText("Play across phones", { exact: true }).click();
    await click(board, "Create a family");
    await board.getByText("Code and server", { exact: true }).click();
    const room = (await board.locator("code").innerText()).trim();
    assert.match(room, /^[0-9a-f]{32}$/);
    const api = "http://localhost:5162/family/" + room;

    // Capture the share sheet locally. Opening an invitation must not publish
    // this second browser's nickname or cards before the player accepts it.
    await page.evaluate(() => {
        Object.defineProperty(navigator, "share", { value: async ({url}) => window.invite = url });
    });
    await click(board, "Share invitation");
    const url = await page.evaluate(() => window.invite);
    assert.equal(url, webUrl.origin + "/#family=" + room);
    const guest = await page.context().browser().newPage({
        viewport: { width: 320, height: 568 }, isMobile: true, hasTouch: true
    });
    try {
        let sends = 0;
        guest.on("request", r => { if (r.url() === api) sends++; });
        await guest.goto(url);
        const accept = button(guest, "Rejoindre");
        await accept.waitFor();
        assert.equal(sends, 0);
        assert.equal(new URL(guest.url()).hash, "");
        await accept.click();
        await guest.locator(".family li").filter({hasText: "Nina"}).waitFor();
        assert(sends > 0);
    } finally { await guest.close(); }

    // A second device retries the same award. Both leaders still have one card.
    const other = { name: "Other phone", player: "b".repeat(32), card: "ogy" };
    for (let retry = 0; retry < 2; retry++) {
        const response = await page.request.post(api, { data: other });
        assert(response.ok(), "Failed to post the second player's card");
    }
    await click(board, "Refresh");
    await board.locator("li").filter({ hasText: other.name }).waitFor();
    assert.deepEqual(await board.locator("li b").allTextContents(), ["1", "1", "3"]);
    assert.deepEqual(await board.locator("li strong").allTextContents(), ["1 / 8", "1 / 8", "0 / 8"]);
    await click(board, "Play as Nina");
    await board.waitFor({ state: "detached" });
    await page.locator(".turn .pass").click();
    await page.locator(".turn .who").getByText("Noah").waitFor();
    await button(page, "Stamp book · 0/8").waitFor();
    await page.locator(".turn .pass").click();
    await page.locator(".turn .who").getByText("Nina").waitFor();
    await button(page, "Stamp book · 1/8").waitFor();
    await page.reload();
    await album(page, 1);
}

async function bonus(page, name, moves) {
    await click(page, name);
    await heading(page, name);
    const puzzle = page.locator(".archive-game");
    for (const move of moves) await click(puzzle, move);
    await puzzle.getByText("Stamped in your album", { exact: true }).waitFor();
    await back(page);
}

async function finale(page) {
    await click(page, "Play finale →");
    await heading(page, "The torn postcard");
    await button(page, "Round window, high on the wall").first().press("Enter");
    await click(page, "Continue");
    for (const [piece, position] of [[1, "left"], [2, "right"], [3, "middle"]]) {
        await button(page, "Postcard piece " + piece).press("Enter");
        await button(page, "Place in the " + position + " of the frame").press("Enter");
        if (piece < 3) {
            await page.waitForFunction(label => document.activeElement?.getAttribute("aria-label") === label,
                "Postcard piece " + (piece+1));
        }
    }
    await heading(page, "Ogy comes to life");
    await back(page);
}

async function journey(page) {
    await page.goto(webUrl.href);
    await click(page, /Locate me/i);
    await heading(page, "Ogy");
    await click(page, "Stop GPS");
    await compareOgy(page);
    await click(page, "Route map");
    await click(page.getByRole("navigation", { name: "Stations" }), "Ellezelles");

    await click(page, "Play puzzle →");
    await page.locator(".pz-title:focus").waitFor();
    await page.locator('[data-action="zoom"]').click();
    const zoom = page.locator(".pz-zoom-scroll");
    await page.locator(".pz-zoom-help").getByText(/Swipe or scroll/).waitFor();
    await page.waitForFunction(() => document.querySelector(".pz-zoom-scroll").scrollLeft > 0);
    const saved = await zoom.evaluate(el => {
        el.scrollLeft = (el.scrollWidth - el.clientWidth) / 4;
        return el.scrollLeft;
    });
    assert(saved > 0);
    await page.locator('[data-action="zoom"]').click();
    await page.locator('[data-action="zoom"]').click();
    await page.waitForFunction(saved =>
        Math.abs(document.querySelector(".pz-zoom-scroll.is-zoomed")?.scrollLeft - saved) < 1, saved);
    for (const prompt of ["Need a hint?", "Another hint", "Show me where"]) await click(page, prompt);
    await page.locator(".pz-glow").waitFor();
    // Pressing a revealed target used to create duplicate render keys.
    await button(page, "Someone with a bicycle").press("Enter");
    await page.locator(".pz-glow").waitFor({state:"detached"});
    await page.locator('[data-action="zoom"]').click();
    await button(page, "The station's name").press("Enter");
    await page.locator(".mast").getByText("1 / 3 fragments").waitFor();
    await click(page,"Look again");
    await click(page,"Back to your piece");
    await page.locator(".pz-collection-talk").waitFor();
    await back(page);
    await family(page);

    await station(page, "Ellezelles");
    assert.equal(await button(page, "The junction").count(), 0);
    await click(page.locator(".dock"), "History");
    await click(page, "Punch the tickets →");
    for (const [to, line] of [["Flobecq", 87], ["Zottegem", 82]]) {
        await click(page.locator(".ticket").filter({ hasText: to }), "Line " + line);
    }
    await click(page, "Punch tickets");
    await page.getByText("Stamped in your album", { exact: true }).waitFor();
    await back(page);

    await station(page, "Flobecq");
    await click(page, "Play puzzle →");
    await page.locator('[data-inspect="train"]').click();
    await click(page, "Back to all postcards");
    await page.locator('[data-inspect="train"]').click();
    await click(page, "This is the one");
    await click(page, "Continue");
    for (const caption of [/^Flobecq — Rue de la gare/, /^Flobecq — La Station/]) {
        await click(page, caption);
        await click(page, "Continue");
    }
    await back(page);
    await bonus(page, "The station square", [1, 2, 3, 6, 4, 5].map(n => "Piece " + n));

    await station(page, "Ogy");
    await click(page, "Play puzzle →");
    // Let the puzzle finish moving focus to its heading before holding Space.
    await page.locator(".pz-ogy .pz-title:focus").waitFor();
    await button(page, "Hold to arrive").focus();
    await page.keyboard.down("Space");
    await button(page, "Someone on the platform").waitFor();
    await page.keyboard.up("Space");
    await button(page, "Someone on the platform").press("Enter");
    await page.locator(".mast").getByText("3 / 3 fragments").waitFor();
    await back(page);
    await bonus(page, "The lost timetable", ["Rigaudrye", "Flobecq (Planche)", "Flobecq", "Ogy", "Ghoy"]);

    await station(page, "Lessines");
    await bonus(page, "The crossing", ["Increase", "Increase", "Check number"]);
    // Restore earned progress before starting the finale.
    await page.reload();
    await album(page, 7);
    await station(page, "Ogy");
    await finale(page);
    await album(page, 8);
    await click(page, "View postcard →");
    await button(page, "Watch the Ogy film").waitFor();
    assert.equal(await page.locator(".reward video").count(), 0);
    await back(page);

    // Simulate an upgrade from the original single-player save format.
    await page.evaluate(() => {
        localStorage.removeItem("souvenir.family.v1");
        localStorage.setItem("souvenir.line87.v1", JSON.stringify([
            "ellezelles.fragment", "ogy.fragment", "flobecq.fragment", "junction", "junction"
        ]));
    });
    await page.reload();
    await album(page, 4);
    await station(page, "Ogy");
    await click(page, "Play finale →");
    await heading(page, "The torn postcard");
}

(async () => {
    const browser = await chromium.launch({ args: ["--use-fake-device-for-media-stream", "--use-fake-ui-for-media-stream"] });
    try {
        const page = await browser.newPage({
            viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true,
            permissions: ["geolocation", "camera"], reducedMotion: "reduce",
            geolocation: { latitude: 50.72233, longitude: 3.78384, accuracy: 10 }
        });
        const errors = [];
        const diagnostics = [];
        page.on("pageerror", e => errors.push(e.message));
        page.on("console", msg => {
            if (msg.type() === "error") diagnostics.push(msg.text());
        });
        page.on("response", response => {
            if (response.status() >= 400) diagnostics.push(response.status() + " " + response.url());
        });
        page.setDefaultTimeout(15000);
        try {
            await journey(page);
            assert.deepEqual(errors, []);
            assert.equal(await page.locator("#blazor-error-ui").isVisible(), false);
        } catch (error) {
            console.error(errors, diagnostics, await page.locator("body").ariaSnapshot());
            throw error;
        }
        console.log("Mobile journey, GPS, shutter, film, family board and all eight puzzles passed.");
    } finally {
        await browser.close();
    }
})();
