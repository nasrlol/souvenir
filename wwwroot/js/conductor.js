import { conductor, stationNarrators } from "./history/guide.js";

let removeStage;

// Project Gaston's salute from the portrait to the platform, with the cap
// above the rim before his boots clear the circle. Reverse the arc on return.
function hop(canvas, portrait, returning) {
    const from = portrait.getBoundingClientRect();
    const to = canvas.getBoundingClientRect();
    const dx = from.left + from.width / 2 - (to.left + to.width / 2);
    const dy = from.top + from.height / 2 - (to.top + .17 * to.height);
    const size = Math.min(1, from.width * 4.1 / to.height);
    const frames = [];
    for (let i=0; i<=32; i++) {
        const t=i/32, p=t*t*(3-2*t);
        const arc=4*t*(1-t);
        const y=dy*(1-p)-arc*Math.min(98,to.height*.27);
        const scale=size+(1-size)*p+arc*.16;
        const radius=from.width/(size*2)+to.height*.96*t;
        frames.push({
            transform:`translate(${dx*(1-p)}px,${y}px) rotate(${arc*Math.sign(dx)*9}deg) scale(${scale})`,
            clipPath:`circle(${radius}px at 50% 17%)`
        });
    }
    return canvas.animate(frames,{duration:returning ? 400 : 660, direction:returning?"reverse":"normal",fill:"both"});
}

export function present(slug, level) {
    removeStage?.();
    const frame = document.querySelector(".station-history .history-frame.model, .ride:not([inert]):not([hidden]) .viewport");
    const narrate=stationNarrators.get(frame?.querySelector("canvas"));
    if(narrate) return narrate(level);
    const host = frame?.parentElement;
    const stage = host?.querySelector(".guide-stage");
    const portrait = host?.querySelector(".listen img, .platform button img, .guide-invite img");
    if (!stage || !portrait || !frame.clientWidth || frame.classList.contains("riding")) return;
    const scene = stage.querySelector(".guide-scene");
    const actor = document.createElement("canvas");
    actor.className = "guide-actor";
    const gl = actor.getContext("webgl2",{alpha:true,antialias:true,powerPreference:"low-power"});
    if (!gl) return;
    const controller = new AbortController();
    const {signal} = controller;
    const reduced = matchMedia("(prefers-reduced-motion: reduce)").matches;
    let mesh, frameId, flight, returned, started, previous=0, closing=false, zoom=0, angle=0, drag;
    const layout = () => {
        stage.style.top=frame.offsetTop+"px";
        stage.style.height=frame.clientHeight+"px";
    };
    const resize = new ResizeObserver(layout);

    function dispose() {
        if (signal.aborted) return;
        controller.abort();
        cancelAnimationFrame(frameId);
        clearTimeout(returned);
        flight?.cancel();
        resize.disconnect();
        mesh?.dispose();
        gl.getExtension("WEBGL_lose_context")?.loseContext();
        scene.replaceChildren();
        stage.classList.remove("on-stage","window-seat","returning");
        portrait.classList.remove("away");
        if (removeStage === dispose) removeStage = null;
    }
    removeStage = dispose;
    actor.addEventListener("webglcontextlost",dispose,{signal});
    window.addEventListener("pagehide",dispose,{signal});

    function animate(now) {
        if (!stage.isConnected || document.hidden || host.inert || host.hidden) return dispose();
        frameId=requestAnimationFrame(animate);
        if (now-previous < 31) return;
        previous=now;
        const time=(now-started)*.001;
        const landing=Math.max(0,1-Math.abs(time-.70)*8);
        // Let him land before moving in to hear the story. No station geometry
        // is rebuilt or redrawn during the announcement.
        const k=Math.max(0,Math.min(1,(time-1.1)*.84));
        const turned=drag || Math.abs(angle)>.04;
        zoom=closing || turned ? Math.max(0,zoom-.14) : slug === "lessines" ? 1 : k*k*(3-2*k);
        mesh.draw(time,closing ? 0 : level(),landing,zoom,angle);
    }

    async function enter() {
        const height = Math.min(960,Math.round(frame.clientHeight*Math.min(2,devicePixelRatio)));
        const width = Math.min(1024,Math.round(frame.clientWidth*Math.min(2,devicePixelRatio)));
        // Bake one view with the real station renderer, then reuse its WebGL
        // context for just the small moving character, including on mobile.
        if (slug !== "lessines") {
            const {station}=await import("./history/station.js");
            if (signal.aborted) return;
            actor.width=width;
            actor.height=height;
            const background=await station(actor,slug,signal);
            if (signal.aborted) return;
            background.draw(true);
            const still=document.createElement("canvas");
            still.className="guide-platform";
            still.width=width;
            still.height=height;
            still.getContext("2d").drawImage(actor,0,0);
            background.dispose(false);
            scene.append(still);
        } else {
            // The trail ends before Lessines station. Keep the actual ride
            // behind the conductor here instead of inventing a station.
            stage.classList.add("window-seat");
        }
        actor.width=Math.round(height*.68);
        actor.height=height;
        mesh=await conductor(gl,signal,slug);
        if (signal.aborted) return;
        if (!stage.isConnected || document.hidden || host.inert || host.hidden) return dispose();
        scene.append(actor);
        layout();
        resize.observe(frame);
        stage.classList.add("on-stage");
        portrait.classList.add("away");
        started=performance.now();
        mesh.draw(0,0,0,reduced || slug === "lessines" ? 1 : 0);
        scene.addEventListener("pointerdown",e=>{
            if (!e.isPrimary || e.button !== 0) return;
            scene.setPointerCapture(e.pointerId);
            drag={x:e.clientX,angle};
        },{signal});
        scene.addEventListener("pointermove",e=>{
            if (!drag || !scene.hasPointerCapture(e.pointerId)) return;
            angle=drag.angle+(e.clientX-drag.x)*.016;
            if(reduced) mesh.draw(0,0,0,0,angle);
        },{signal});
        scene.addEventListener("lostpointercapture",()=>{drag=null;},{signal});
        if (!reduced) {
            flight=hop(actor,portrait,false);
            frameId=requestAnimationFrame(animate);
        }
    }
    enter().catch(error => {
        if (!signal.aborted) {
            console.warn("Gaston is available in audio only",error);
            dispose();
        }
    });
    return () => {
        if (signal.aborted || !mesh || reduced || document.hidden || !stage.isConnected ||
            host.inert || host.hidden || frame.classList.contains("riding")) return dispose();
        closing=true;
        stage.classList.add("returning");
        flight?.cancel();
        flight=hop(actor,portrait,true);
        returned=setTimeout(dispose,410);
    };
}
