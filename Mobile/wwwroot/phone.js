// Use the phone's foreground location provider and installed voices inside WebView.
window.connectPhone = function (phone) {
    let nextId = 0, watch, speech;
    const call = (name, ...args) => phone.invokeMethodAsync(name, ...args).catch(() => null);

    async function poll(current) {
        if (document.hidden || current !== watch) return;
        const request = ++current.sequence;
        const coords = await call("Locate");
        if (current !== watch || document.hidden || request !== current.sequence) return;
        if (!coords) {
            current.fail();
            return;
        }
        current.success({ coords });
        if (watch === current) current.timer = setTimeout(() => poll(current), 3000);
    }

    window.souvenirGPS = {
        watchPosition(success, fail) {
            if (watch) this.clearWatch(watch.id);
            watch = { id: ++nextId, success, fail, sequence: 0 };
            poll(watch);
            return watch.id;
        },
        clearWatch(id) {
            if (!watch || id !== watch.id) return;
            clearTimeout(watch.timer);
            watch = null;
            call("StopLocation");
        }
    };

    window.SouvenirUtterance = class {
        constructor(text) { this.text = text; }
    };
    window.souvenirVoice = {
        cancel() {
            if (!speech) return;
            speech = null;
            call("StopSpeech");
        },
        async speak(line) {
            speech = line;
            const ok = await call("Speak", line.text, line.lang || "en-GB");
            if (speech !== line) return;
            speech = null;
            if (ok) line.onend({ type: "end" });
            else line.onerror({ type: "error" });
        }
    };

    document.addEventListener("visibilitychange", () => {
        if (document.hidden) {
            if (watch) {
                watch.sequence++;
                clearTimeout(watch.timer);
                call("StopLocation");
            }
            if (speech) call("StopSpeech");
        } else if (watch) {
            poll(watch);
        }
    });
};
