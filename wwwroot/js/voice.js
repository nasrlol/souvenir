// Each press owns one announcement. A late playback rejection from a previous
// stop must never start a second voice over the new station's recording.
let current;
const unavailable = "Gaston’s voice is unavailable. Select Read story to follow along.";

function notify(job, playing, error = null) {
    job.ref.invokeMethodAsync("Voice", playing, error).catch(() => {
        // The player can leave the page before the interop call completes.
        if (current === job) stopVoice();
    });
}

function releaseAudio(job) {
    const audio = job.audio;
    if (!audio) return;
    job.audio = null;
    audio.onended = audio.onerror = audio.onpause = null;
    audio.pause();
    audio.removeAttribute("src");
    audio.load();
}

export function stopVoice() {
    const job = current;
    if (!job) return;
    current = null;
    document.removeEventListener("visibilitychange", hide);
    window.removeEventListener("pagehide", hide);
    releaseAudio(job);
    job.synth?.cancel();
}

function finish(job, error = null) {
    if (job !== current) return;
    stopVoice();
    notify(job, false, error);
}

function hide(event) {
    if (current && (event.type === "pagehide" || document.hidden)) finish(current);
}

function deviceSpeech(job, text, french) {
    if (job !== current || job.synth) return;
    releaseAudio(job);
    if (document.hidden) return finish(job);
    const synth = window.souvenirVoice ?? window.speechSynthesis;
    const Utterance = window.SouvenirUtterance ?? window.SpeechSynthesisUtterance;
    if (!synth || !Utterance) return finish(job, unavailable);
    try {
        const line = new Utterance(text);
        line.lang = french ? "fr-FR" : "en-GB";
        line.rate = .93;
        line.pitch = .92;
        const preferred = french ? /henri|paul|thomas|daniel|\bmale\b/i
                                 : /george|daniel|ryan|arthur|david|\bmale\b/i;
        const voice = synth.getVoices?.().find(v =>
            v.lang.toLowerCase().startsWith(french ? "fr" : "en") && preferred.test(v.name));
        if (voice) line.voice = voice;
        line.onend = () => finish(job);
        line.onerror = () => finish(job, unavailable);
        job.synth = synth;
        job.utterance = line;
        synth.speak(line);
    } catch {
        finish(job, unavailable);
    }
}

export function playVoice(ref, text, slug, french = true) {
    stopVoice();
    const job = { ref };
    if (!text || document.hidden) return notify(job, false);
    current = job;
    document.addEventListener("visibilitychange", hide);
    window.addEventListener("pagehide", hide);
    notify(job, true);
    const fallback = () => deviceSpeech(job, text, french);
    if (!slug || !window.Audio) return fallback();
    try {
        const audio = job.audio = new Audio(`voice/${french ? "fr/" : ""}${slug}.mp3`);
        audio.onended = () => finish(job);
        audio.onpause = () => audio.error ? fallback() : finish(job);
        audio.onerror = fallback;
        audio.play().catch(fallback);
    } catch {
        fallback();
    }
}
