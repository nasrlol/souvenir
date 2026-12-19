// A profile earns one point per distinct, completed postcard.
const key = "souvenir.family.v1";
const cards = new Map([
    ["ellezelles.fragment", "ellezelles"], ["flobecq.fragment", "flobecq"],
    ["ogy.fragment", "ogy"], ["line.finale", "finale"],
    ...["junction", "square", "timetable", "crossing"].map(id => [id, id])
]);
const randomId = () => Array.from(crypto.getRandomValues(new Uint8Array(16)),
    b => b.toString(16).padStart(2, "0")).join("");
const validId = id => /^[a-f0-9]{32}$/.test(id);
let state, pending, controller;
let temporary = false, remote = [], message = "";

function read(key) {
    try { return JSON.parse(localStorage.getItem(key)); } catch { return null; }
}
function persist() {
    try {
        localStorage.setItem(key, JSON.stringify(state));
        temporary = false;
    } catch { temporary = true; }
}
function profile(name) {
    return { player: randomId(), name, cards: [] };
}
export function defaultEndpoint() {
    // A static host without the API sets <meta name="api" content="">.
    const configured = document.querySelector('meta[name="api"]')?.content;
    if (configured !== undefined) return configured;
    if (location.hostname === "localhost") return "http://localhost:5162";
    // The Android WebView origin serves packaged files only.
    if (location.hostname === "0.0.0.1" || location.protocol !== "https:") return "";
    return location.origin;
}
function active() {
    if (!state) {
        state = read(key);
        if (!Array.isArray(state?.players) || !state.players.length) {
            const first = profile("Explorer");
            const saved = read("souvenir.line87.v1");
            first.cards = [...cards.keys()].filter(id => Array.isArray(saved) && saved.includes(id));
            state = { players: [first], current: first.player, room: "", endpoint: defaultEndpoint() };
            persist();
        }
        if (!state.room && state.endpoint === location.origin) state.endpoint = defaultEndpoint();
        if (!state.players.some(p => p.player === state.current)) state.current = state.players[0].player;
    }
    return state.players.find(p => p.player === state.current);
}
export function progress() { return active().cards; }
export function currentId() { return active().player; }
// Turn order stays local and follows registration order, independent of scores.
function nextPlayer(current) {
    const players = state.players;
    return players.length > 1 ? players[(players.indexOf(current) + 1) % players.length] : null;
}
export function turn() {
    const current = active();
    return { name: current.name, next: nextPlayer(current)?.name ?? "", count: state.players.length };
}
export function pass() {
    const next = nextPlayer(active());
    if (next) {
        state.current = next.player;
        persist();
    }
    return board();
}
export function save(id) {
    const p = active();
    if (!cards.has(id) || p.cards.includes(id)) return;
    p.cards.push(id);
    persist();
    if (state.room) void sync(true);
}

function resetConnection() {
    controller?.abort();
    pending = controller = null;
    remote = [];
    message = "";
}
function serverOrigin(value) {
    const url = new URL(value);
    if ((url.protocol !== "https:" && !(url.hostname === "localhost" && url.protocol === "http:")) ||
        url.username || url.password || url.search || url.hash || url.pathname !== "/")
        throw Error("Enter the HTTPS address of the family server.");
    return url.origin;
}
export function change(action, value, endpoint) {
    const p = active();
    if (action === "add" || action === "rename") {
        const name = value.trim();
        if (!name || name.length > 20 || state.players.some(row => row.name.toLowerCase() === name.toLowerCase()))
            throw Error("Choose another nickname for this phone.");
        if (action === "add") {
            const next = profile(name);
            state.players.push(next);
            state.current = next.player;
        } else {
            if (state.room && p.cards.length) throw Error("This name is fixed in the family.");
            p.name = name;
        }
    }
    if (action === "select" && state.players.some(row => row.player === value)) state.current = value;
    if (action === "leave") {
        resetConnection();
        state.room = "";
    }
    if (action === "connect") {
        const origin = serverOrigin(endpoint);
        const room = value.trim().toLowerCase() || randomId();
        if (!validId(room)) throw Error("Invalid family code");
        resetConnection();
        state.endpoint = origin;
        state.room = room;
    }
    persist();
    return board();
}
export function board() {
    const p = active();
    const rows = new Map(remote.map(row => [row.player, {
        id: row.player, name: row.name, score: new Set(row.cards).size, local: false
    }]));
    for (const local of state.players) {
        const published = rows.get(local.player);
        rows.set(local.player, {
            id: local.player, name: published?.name ?? local.name, local: true,
            score: Math.max(published?.score ?? 0, new Set(local.cards).size)
        });
    }
    return {
        current: p.player, name: rows.get(p.player).name, room: state.room, endpoint: state.endpoint,
        rows: [...rows.values()].sort((a,b) => b.score - a.score || a.name.localeCompare(b.name) || a.id.localeCompare(b.id)),
        saved: p.cards, message: temporary ? "Storage unavailable. Progress lasts until you close this tab." : message
    };
}
async function request(url, signal, body) {
    const response = await fetch(url, {
        signal, credentials: "omit", referrerPolicy: "no-referrer", redirect: "error", cache: "no-store",
        ...(body ? { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) } : {})
    });
    if (!response.ok) throw Error("Family service unavailable");
    const result = await response.json();
    if (!Array.isArray(result) || !result.every(p => validId(p.player) && typeof p.name === "string" && Array.isArray(p.cards)))
        throw Error("Unexpected family response");
    return result;
}
async function update(connection) {
    const url = state.endpoint + "/family/" + state.room;
    const timeout = setTimeout(() => connection.abort(), 10000);
    try {
        let entries = await request(url, connection.signal);
        for (const p of state.players) {
            for (const id of p.cards) {
                const card = cards.get(id);
                if (!card || entries.find(row => row.player === p.player)?.cards.includes(card)) continue;
                entries = await request(url, connection.signal, { player: p.player, name: p.name, card });
            }
        }
        if (connection === controller) {
            remote = entries;
            message = "";
        }
    } catch {
        if (connection === controller) message = "Offline. Your cards are saved here. Retrying while the board is open.";
    } finally { clearTimeout(timeout); }
    return board();
}
// Coalesce refreshes and card submissions. Discard outdated replies after leaving a room.
export async function sync(fresh = false) {
    if (!state?.room || document.hidden) return board();
    // A card can be earned while a prior refresh is finishing. Ensure the new
    // award reaches the server even when the board was closed in the meantime.
    if (fresh && pending) {
        const room = state.room;
        await pending;
        if (state.room !== room) return board();
    }
    if (!pending) {
        const connection = controller = new AbortController();
        pending = update(connection).finally(() => {
            if (controller === connection) pending = controller = null;
        });
    }
    return pending;
}
export function show(dialog) {
    dialog.addEventListener("cancel", e => {
        e.preventDefault();
        dialog.querySelector(".toolbar button").click();
    }, {once:true});
    if (!dialog.open) dialog.showModal();
}
export async function copyCode() {
    if (state?.room) await navigator.clipboard.writeText(state.room);
}

// Links contain only the room code. A custom server must be entered manually.
export function invite() {
    active();
    const endpoint = defaultEndpoint();
    if (!endpoint || endpoint !== state.endpoint || !validId(state.room)) return "";
    const app = new URL(document.baseURI || "/", location.origin);
    if (app.origin !== location.origin) return "";
    return app.origin + app.pathname + "#family=" + state.room;
}
export function invitation() {
    if (!location.hash.startsWith("#family=")) return "";
    const room = location.hash.slice("#family=".length);
    // Consume this fragment once, preserving Blazor's navigation state and query.
    history.replaceState(history.state, "", location.href.split("#")[0]);
    return validId(room) && defaultEndpoint() ? room : "";
}
export async function shareInvite() {
    const url = invite();
    if (!url || navigator.userActivation?.isActive === false) return "manual";
    if (navigator.share) {
        try {
            await navigator.share({ title: "Les lignes du souvenir", url });
            return "shared";
        } catch (error) {
            if (error.name === "AbortError") return "cancel";
        }
    }
    try {
        await navigator.clipboard.writeText(url);
        return "copied";
    } catch { return "manual"; }
}
