// Scores are derived from solved postcards. Replaying a puzzle never adds points.
const key = "souvenir.family.v1";
const cards = ["ellezelles.fragment","flobecq.fragment","ogy.fragment","line.finale"];
const randomId = () => Array.from(crypto.getRandomValues(new Uint8Array(16)),b=>b.toString(16).padStart(2,"0")).join("");
let state, offline=false;
function read(key) {
    try { return JSON.parse(localStorage.getItem(key)); } catch { return null; }
}
function persist() {
    try { localStorage.setItem(key,JSON.stringify(state)); }
    catch { offline=true; }
}
function profile(name) {
    return {player:randomId(), name, cards:[]};
}
function active() {
    if(!state) {
        state=read(key);
        if(!state?.players?.length) {
            const first=profile("Explorer");
            const saved=read("souvenir.line87.v1");
            first.cards=cards.filter(id=>Array.isArray(saved) && saved.includes(id));
            state={players:[first],current:first.player,room:"",endpoint:location.hostname==="localhost" ? "http://localhost:5162" : location.origin};
            persist();
        }
    }
    return state.players.find(p=>p.player===state.current);
}
export function progress() { return active().cards; }
export function save(id) {
    const p=active();
    if(cards.includes(id) && !p.cards.includes(id)) {
        p.cards.push(id);
        persist();
        if(state.room) sync().catch(()=>{}); // Retry from the album if disconnected.
    }
}
export function change(action,value,endpoint) {
    const p=active(), name=value.trim().slice(0,20);
    if(action==="add" && name) {
        const next=profile(name);
        state.players.push(next);
        state.current=next.player;
    }
    if(action==="rename" && name) p.name=name;
    if(action==="select" && state.players.some(row=>row.player===value)) state.current=value;
    if(action==="leave") state.room="";
    if(action==="connect") {
        const url=new URL(endpoint);
        if(url.protocol!=="https:" && !(url.hostname==="localhost" && url.protocol==="http:")) throw Error("HTTPS required");
        const room=value.trim() || randomId();
        if(!/^[a-f0-9]{32}$/.test(room)) throw Error("Invalid family code");
        state.endpoint=url.origin;
        state.room=room;
    }
    persist();
    return board();
}
function rows(remote=[]) {
    const players=new Map(remote.map(row=>[row.player,row]));
    for(const p of state.players) players.set(p.player,p);
    return [...players.values()].map(p=>({
        id:p.player, name:p.name, score:new Set(p.cards).size,
        local:state.players.some(row=>row.player===p.player)
    })).sort((a,b)=>b.score-a.score || a.name.localeCompare(b.name));
}
export function board() {
    const p=active();
    return {current:p.player,name:p.name,room:state.room,endpoint:state.endpoint,
        rows:rows(),saved:p.cards,message:offline?"Storage unavailable. Progress lasts until you close this tab.":""};
}
async function request(url,body) {
    const response=await fetch(url,{signal:AbortSignal.timeout(6000),
        ...(body ? {method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify(body)} : {})});
    if(!response.ok) throw Error("Family service unavailable");
    return response.json();
}
export async function sync() {
    if(!state?.room) return board();
    const url=state.endpoint+"/family/"+state.room;
    try {
        let remote=await request(url);
        for(const p of state.players) {
            for(const id of p.cards) {
                const card=cards.indexOf(id)===3?"finale":id.split(".")[0];
                const row=remote.find(r=>r.player===p.player);
                if(row?.cards.includes(card)) continue;
                remote=await request(url,{player:p.player,name:p.name,card});
            }
        }
        if(url!==state.endpoint+"/family/"+state.room) return board();
        return {...board(),rows:rows(remote)};
    } catch { return {...board(),message:"Offline. Showing this phone. Reopen to retry."}; }
}
