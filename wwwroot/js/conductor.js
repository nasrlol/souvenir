import { conductor, stationNarrators } from "./history/guide.js";
import { entrance } from "./entrance.js";

let active;

export function present(slug, readVoice) {
    const frame = document.querySelector(".station-history .history-frame.model, .ride:not([inert]):not([hidden]) .viewport");
    const narrate=stationNarrators.get(frame?.querySelector("canvas"));
    const host = frame?.parentElement;
    const stage = host?.querySelector(".guide-stage");
    // Tapping Listen again on the way back reverses the existing performance.
    if (!narrate && active && stage===active.stage && slug===active.slug && !frame.classList.contains("riding"))
        return active.resume(readVoice);
    active?.dispose();
    if (narrate) return narrate(readVoice);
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
    const travel = entrance(stage, actor, portrait);
    const stillPose = {weight:0,bend:0,flight:0,zoom:1};
    let mesh, frameId, previous=0, closing=false, angle=0, drag, sample, settled=false;
    const layout = () => {
        stage.style.top=frame.offsetTop+"px";
        stage.style.height=frame.clientHeight+"px";
        if (!reduced) travel.measure(frame);
    };
    const resize = new ResizeObserver(layout);

    function dispose() {
        if (signal.aborted) return;
        controller.abort();
        cancelAnimationFrame(frameId);
        resize.disconnect();
        mesh?.dispose();
        gl.getExtension("WEBGL_lose_context")?.loseContext();
        scene.replaceChildren();
        stage.classList.remove("on-stage","window-seat","returning","arriving");
        stage.style.removeProperty("--platform");
        stage.style.removeProperty("--contact");
        portrait.classList.remove("away");
        if (active?.dispose===dispose) active=null;
    }
    function leave() {
        if (signal.aborted || !mesh || reduced || document.hidden || !stage.isConnected ||
            host.inert || host.hidden || frame.classList.contains("riding")) return dispose();
        closing=true;
        settled=false;
        travel.reverse(true);
    }
    function resume(next) {
        readVoice=next;
        closing=false;
        travel.reverse(false);
        return leave;
    }
    active = {stage,slug,dispose,resume};
    actor.addEventListener("webglcontextlost",dispose,{signal});
    window.addEventListener("pagehide",dispose,{signal});
    document.addEventListener("visibilitychange",()=>{ if (document.hidden) dispose(); },{signal});

    function animate(now) {
        if (!stage.isConnected || document.hidden || host.inert || host.hidden || frame.classList.contains("riding"))
            return dispose();
        frameId=requestAnimationFrame(animate);
        // Follow the display during the jump and camera move. Once seated,
        // cap the small character pass at 30 Hz, keeping the platform still.
        if (settled && !drag && now-previous<31) return;
        const dt=Math.max(0,now-previous)*.001;
        previous=now;
        const turned=!!drag || Math.abs(angle)>.04;
        const pose=travel.step(now,turned);
        if (pose.done) return dispose();
        if (!closing) sample=readVoice();
        else if (sample) {
            // Let an unfinished blink or nod resolve as the voice fades.
            sample.time+=dt;
            sample.level*=Math.exp(-23*dt);
            sample.stress*=Math.exp(-9*dt);
        }
        mesh.draw(sample,pose,angle);
        settled=!closing && pose.weight===1 && (turned ? pose.zoom<.001 : pose.zoom>.999);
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
        if (reduced) {
            portrait.classList.add("away");
            mesh.draw(null,stillPose);
        } else {
            // Warm up the shader before the first timed frame.
            mesh.draw(null,travel.step());
            frameId=requestAnimationFrame(animate);
        }
        scene.addEventListener("pointerdown",e=>{
            if (!e.isPrimary || e.button !== 0) return;
            scene.setPointerCapture(e.pointerId);
            drag={x:e.clientX,angle};
        },{signal});
        scene.addEventListener("pointermove",e=>{
            if (!drag || !scene.hasPointerCapture(e.pointerId)) return;
            angle=drag.angle+(e.clientX-drag.x)*.016;
            if (reduced) { stillPose.zoom=0; mesh.draw(null,stillPose,angle); }
        },{signal});
        scene.addEventListener("lostpointercapture",()=>{drag=null;},{signal});
    }
    enter().catch(error => {
        if (!signal.aborted) {
            console.warn("Gaston is available in audio only",error);
            dispose();
        }
    });
    return leave;
}
