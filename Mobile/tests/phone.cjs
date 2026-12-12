// Exercise the shared browser modules against the same adapter the WebView runs.
const test = require("node:test");
const assert = require("node:assert/strict");
const { setImmediate } = require("node:timers/promises");

global.window = new EventTarget();
global.document = new EventTarget();
require("../wwwroot/phone.js");

const calls = [];
const replies = [];
window.connectPhone({
    async invokeMethodAsync(name, ...args) {
        calls.push([name, ...args]);
        if (name === "Locate" || name === "Speak")
            return new Promise(resolve => replies.push(resolve));
    }
});

test("the line picker discards late fixes and stops GPS after one fix", async () => {
    const { position, cancel } = await import("../../wwwroot/js/boarding.js");
    const first = position();
    cancel();
    assert.equal(await first, null);
    const next = position();
    replies.shift()({ latitude: 0, longitude: 0, accuracy: 10 });
    replies.shift()({ latitude: 50.72, longitude: 3.83, accuracy: 15 });
    assert.deepEqual(await next, [50.72, 3.83, 15]);
    assert.deepEqual(calls.splice(0).map(([name]) => name),
        ["Locate", "StopLocation", "Locate", "StopLocation"]);
});

test("switching language cancels the previous native announcement", async () => {
    const { playVoice } = await import("../../wwwroot/js/voice.js");
    const events = [];
    const host = { async invokeMethodAsync(...args) { events.push(args); } };
    playVoice(host, "Bonjour", "ogy", true);
    playVoice(host, "Hello", "ogy", false);
    assert.deepEqual(calls.splice(0), [
        ["Speak", "Bonjour", "fr-FR"], ["StopSpeech"], ["Speak", "Hello", "en-GB"]
    ]);
    replies.shift()(false);
    await setImmediate();
    assert.equal(events.at(-1)[1], true);
    replies.shift()(true);
    await setImmediate();
    assert.deepEqual(events.at(-1), ["Voice", false, null]);
});
