import { locomotive } from "./locomotive.js";

let host, canvas, observer, frame, watch, speech, track, stations, distance, direction, redraw;
import { createCab } from "./cab-renderer.js";
let generation = 0, cab, overview, moving, destination;
export function view(show) {
    overview=show;
    redraw?.();
}
import { progress } from "./family.js";
export { save } from "./family.js";

function sample(d) {
    let lo = 0, hi = track.length-1;
    while (hi-lo>1) {
        const mid = (lo+hi)>>1;
        if (track[mid][2] < d) lo = mid;
        else hi = mid;
    }
    const [x,y,start] = track[lo], [u,v,end] = track[hi];
    const f = Math.max(0, Math.min(1, (d-start)/(end-start)));
    return [x+f*(u-x),y+f*(v-y)];
}

export function start(ref, bytes, flobecq, ogy) {
    host = ref;
    canvas = document.querySelector("#rail");
    if (bytes.byteOffset % 4) bytes=bytes.slice();
    const points = new Float32Array(bytes.buffer,bytes.byteOffset,bytes.byteLength/4);
    track = [];
    for (let i=0;i<points.length;i+=3) track.push(points.subarray(i,i+3));
    stations = [0, flobecq, ogy, track.at(-1)[2]];
    distance = 0;
    direction = 1;
    overview = moving = false;
    destination = 0;
    cab = createCab(document.querySelector("#cab"), sample, stations[3], stations);
    observer = new ResizeObserver(layout);
    observer.observe(canvas);
    layout();
    return progress();
}

function layout() {
    const w = canvas.clientWidth, h = canvas.clientHeight;
    if (!w || !h) return;
    cab.resize();
    const ratio = Math.min(2,devicePixelRatio);
    const paper = document.createElement("canvas");
    paper.width = canvas.width = Math.round(w*ratio);
    paper.height = canvas.height = Math.round(h*ratio);
    const c = paper.getContext("2d");
    c.scale(ratio,ratio);
    const pad = w < 550 ? 46 : 78;
    const xs = track.map(p=>p[0]), ys = track.map(p=>p[1]);
    const left = Math.min(...xs), top = Math.min(...ys);
    const sx = (w-pad*2)/(Math.max(...xs)-left), sy = Math.max(30,h-230)/(Math.max(...ys)-top);
    const screen = ([x,y])=>[pad+(x-left)*sx, 145+(y-top)*sy];
    const pos = d=>screen(sample(d));
    const angle = d=>{
        const [x,y]=pos(d-190), [u,v]=pos(d+190);
        return Math.atan2(v-y,u-x);
    };
    landscape(c,w,h);
    c.lineJoin = c.lineCap = "round";
    c.beginPath();
    for (const point of track) c.lineTo(...screen(point));
    for (const [color,size] of [["#fff3d4",17],["#a59372",11],["#373f39",8],["#e8cda2",4]]) {
        c.strokeStyle=color; c.lineWidth=size; c.stroke();
    }
    for (let d=0; d<stations[3]; d+=10/sx) {
        c.save(); c.translate(...pos(d)); c.rotate(angle(d));
        c.fillStyle="#564d3f"; c.fillRect(-1,-6,2,12); c.restore();
    }
    const labels = canvas.parentElement.querySelectorAll("button");
    stations.forEach((d,i)=>{
        const [x,y]=pos(d);
        c.fillStyle="#a34129"; c.strokeStyle="#fff6da"; c.lineWidth=3;
        c.beginPath(); c.arc(x,y,9,0,Math.PI*2); c.fill(); c.stroke();
        labels[i].dataset.index=i;
        labels[i].style.left=x+"px";
        labels[i].style.top=(y+(i%2 ? 32 : -60))+"px";
    });
    const ctx = canvas.getContext("2d");
    redraw = ()=>{
        if(!overview) return cab.frame(distance,direction,moving,performance.now());
        ctx.drawImage(paper,0,0);
        ctx.save(); ctx.scale(ratio,ratio); ctx.translate(...pos(distance));
        const scale = Math.min(1.25,w/510);
        ctx.scale(scale,scale);
        locomotive(ctx,angle(distance)+(direction<0 ? Math.PI : 0),distance*sx/scale);
        ctx.restore();
    };
    redraw();
}
function landscape(c,w,h) {
    let seed=87;
    const rand=()=> (seed=seed*16807%2147483647)/2147483647;
    c.fillStyle="#e8e2c2"; c.fillRect(0,0,w,h);
    for(let i=0;i<95;i++) {
        c.save(); c.translate(rand()*w,rand()*h); c.rotate(rand()*.9-.45);
        c.fillStyle=["#e2cb87","#9cb68a","#fff3ce","#bbca93"][i%4]+"70";
        c.fillRect(-60,-32,45+rand()*120,32+rand()*86); c.restore();
    }
    for(let i=0;i<28;i++) {
        const x=rand()*w,y=rand()*h;
        for(let j=0;j<7;j++){
            const a=x+rand()*48,b=y+rand()*30;
            c.fillStyle="#6a725742"; c.beginPath(); c.ellipse(a+4,b+4,7,3,0,0,7); c.fill();
            c.fillStyle=["#658264","#82965c","#a7ad6c"][j%3];
            c.beginPath(); c.arc(a,b,3+rand()*4,0,7); c.fill();
        }
    }
    c.fillStyle="#344e42"; c.font="bold 13px Georgia";
    c.fillText("↑ N",w-43,26);
    c.font="italic 14px Georgia"; c.fillText("RAVeL  ·  Ligne 87",16,h-16);
}
function ride(target, duration) {
    cancelAnimationFrame(frame);
    destination = target;
    const from = distance, start=performance.now();
    if (Math.abs(target-from)>3) direction = Math.sign(target-from);
    if (matchMedia("(prefers-reduced-motion: reduce)").matches) duration=0;
    function tick(now) {
        const t=duration ? Math.min(1,(now-start)/duration) : 1;
        distance=from+(target-from)*t*t*(3-2*t);
        moving=t<1;
        redraw();
        if(t<1) frame=requestAnimationFrame(tick);
    }
    tick(start);
}
function stopWatch() {
    generation++;
    if (watch != null) (window.souvenirGPS ?? navigator.geolocation).clearWatch(watch);
    watch=null;
}
export function locate(enable) {
    stopWatch();
    const id=generation;
    const report=(active,text,index=-1)=>host.invokeMethodAsync("Position",active,text,index);
    if(!enable) return report(false,"");
    if(!(window.souvenirGPS ?? navigator.geolocation)) return report(false,"GPS unavailable. Choose a station.");
    report(true,"Finding your position…");
    watch=(window.souvenirGPS ?? navigator.geolocation).watchPosition(async ({coords})=>{
        if(id!==generation) return;
        const [at,error]=await host.invokeMethodAsync("Snap",coords.latitude,coords.longitude);
        if(id!==generation) return;
        if(error>350 || coords.accuracy>350){
            stopWatch();
            report(false,error>350 ? "Outside the trail area. Choose a station to explore." : "GPS too imprecise. Choose a station or retry.");
            return;
        }
        const index=stations.reduce((best,d,i)=>Math.abs(at-d)<Math.abs(at-stations[best]) ? i : best,0);
        if (speech && index!==Number(canvas.parentElement.querySelector("button[aria-pressed=true]")?.dataset.index)) speak("");
        if (Math.abs(at-destination)>2) ride(at,900);
        report(true,"Following GPS · "+(at/1000).toFixed(1)+" km along the trail · nearest stop selected",index);
    },()=>{
        if(id!==generation) return;
        stopWatch(); report(false,"Location unavailable. Select a station to travel manually.");
    },{enableHighAccuracy:true,maximumAge:5000,timeout:15000});
}
export function travel(index) {
    stopWatch(); speak(""); overview=false;
    host.invokeMethodAsync("Position",false,"",-1);
    ride(stations[index], Math.min(9000,Math.abs(distance-stations[index])*1.5));
}
export function pause() {
    locate(false); speak(""); cancelAnimationFrame(frame);
    moving=false;distance=destination;redraw();
}
export function speak(text) {
    speech=null;
    (window.souvenirVoice ?? window.speechSynthesis)?.cancel();
    const update=(active,error=null)=>host.invokeMethodAsync("Voice",active,error);
    if (!text) return update(false);
    const unavailable="No voice available. Read Gaston’s story below.";
    if(!(window.souvenirVoice ?? window.speechSynthesis)) return update(false,unavailable);
    const line=speech=new (window.SouvenirUtterance ?? window.SpeechSynthesisUtterance)(text);
    line.lang="en-GB"; line.rate=.94;
    line.onend=line.onerror=e=>{
        if(line!==speech) return;
        speech=null; update(false,e.type==="error" ? unavailable : null);
    };
    update(true); (window.souvenirVoice ?? window.speechSynthesis).speak(line);
}
export function dispose() {
    stopWatch(); cancelAnimationFrame(frame); observer?.disconnect(); cab?.dispose();
    speech=null; (window.souvenirVoice ?? window.speechSynthesis)?.cancel(); host=null;
}
