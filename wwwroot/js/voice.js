import { fps, levels } from "./voice-levels.js";

// Each press owns one announcement. A late playback rejection from a previous
// stop must never start a second voice over the new station's recording.
let current;
const unavailable = "Gaston’s voice is unavailable. Select Read story to follow along.";

// Read the playback clock directly so stalls and seeks cannot shift the mouth.
export function speechLevel() {
    if (!current || document.hidden) return 0;
    const { audio, envelope, synth } = current;
    if (synth) {
        if (synth.paused || synth.speaking === false) return 0;
        // The device voice exposes no samples. Use a gentle four-beat cadence.
        const t = performance.now() - current.started;
        return (1 - Math.cos(t * .026)) * (.16 + .06 * Math.sin(t * .006));
    }
    if (!audio || !envelope || audio.paused || audio.ended || audio.seeking || audio.readyState < 3) return 0;
    const t = Math.max(0, audio.currentTime * fps - .5);
    const i = Math.floor(t);
    if (i + 1 >= envelope.length) return 0;
    const a = envelope.charCodeAt(i);
    return (a - 65 + (envelope.charCodeAt(i + 1) - a) * (t - i)) / 25;
}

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
    job.leave?.();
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
        job.started = performance.now();
        job.utterance = line;
        synth.speak(line);
    } catch {
        finish(job, unavailable);
    }
}

// When the platform opens during a story, attach the same playback clock to
// the station mesh. This also covers tapping Listen while WebGL is loading.
export function joinStory(slug, narrate) {
    if (!current || current.slug !== slug) return;
    current.leave?.();
    current.leave = narrate(speechLevel);
}

export function playVoice(ref, text, slug, french = true) {
    stopVoice();
    const job = { ref, slug };
    if (!text || document.hidden) return notify(job, false);
    current = job;
    document.addEventListener("visibilitychange", hide);
    window.addEventListener("pagehide", hide);
    notify(job, true);
    // Load the optional graphics independently so narration can begin immediately.
    if (slug) import("./conductor.js").then(({ present }) => {
        if (current === job && !job.leave) job.leave = present(slug, speechLevel);
    }).catch(() => {});
    const fallback = () => deviceSpeech(job, text, french);
    if (!slug || !window.Audio) return fallback();
    try {
        const key = french ? "fr/" + slug : slug;
        job.envelope = levels[key];
        const audio = job.audio = new Audio(`voice/${key}.mp3`);
        audio.onended = () => finish(job);
        audio.onpause = () => audio.error ? fallback() : finish(job);
        audio.onerror = fallback;
        audio.play().catch(fallback);
    } catch {
        fallback();
    }
}
