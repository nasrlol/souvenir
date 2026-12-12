import { ease } from "./history/gestures.js";

// One reversible clock for the flight, knee bend, camera and fading platform.
// The portrait and the landing point share a scroll container. Measure only
// at layout changes, always from the untransformed frame.
export function entrance(stage, actor, portrait) {
    let x,y,height,radius,initial,position=0,velocity=0,last,zoom=0;
    let returning=false;
    const state={zoom:0,weight:0,bend:0,flight:0,done:false};
    function measure(frame) {
        const from=portrait.getBoundingClientRect(), to=frame.getBoundingClientRect();
        height=to.height;
        x=from.left+from.width/2-(to.left+to.width/2);
        y=from.top+from.height/2-(to.top+.17*height);
        initial=Math.min(.76,from.width*3.85/height);
        radius=from.width/(initial*2);
    }

    function project(t) {
        const rise=ease(.025,.69,t), across=ease(.05,.83,t);
        const hop=rise*(1-ease(.69,.86,t));
        const air=Math.sin(Math.PI*across);
        const scale=initial+(1-initial)*ease(.045,.76,t);
        const dx=x*(1-across), dy=y*(1-rise)-height*.047*hop;
        const reveal=ease(.05,.51,t);
        actor.style.transform=`translate3d(${dx}px,${dy}px,0) rotate(${air*Math.sign(x)*5}deg) scale(${scale})`;
        actor.style.clipPath=reveal===1 ? "none" : `circle(${radius+height*reveal}px at 50% 17%)`;
        actor.style.opacity=ease(.015,.17,t);
        stage.style.setProperty("--platform",ease(.05,.62,t));
        stage.classList.toggle("arriving",t<.53);
        portrait.classList.toggle("away",t>.115);
        state.flight=air;
        state.bend=ease(.73,.86,t)*(1-ease(.86,1,t));
        state.weight=ease(.06,.68,t);
    }

    function step(now, turned) {
        // The first WebGL draw may compile a shader. Start the clock only
        // after that draw and bound large gaps on slower mobile browsers.
        const dt=last===undefined ? 0 : Math.min(.055,Math.max(0,(now-last)*.001));
        last=now;
        const speed=returning ? (position>1 ? -2 : -1/.79) : 1/.91;
        const before=position;
        // Integrate the accelerating part of each frame separately. A reversal
        // covers the same distance at 30, 60 and 120 Hz.
        const acceleration=29;
        const change=Math.max(-dt*acceleration,Math.min(dt*acceleration,speed-velocity));
        velocity+=change;
        const distance=velocity*dt-.5*change*Math.abs(change)/acceleration;
        position=Math.min(1.7,Math.max(0,position+distance));
        if (position===1.7) velocity=0;
        if (position<1 || before<1) project(Math.min(1,position));
        const target=turned ? 0 : ease(1,1.7,position);
        // A camera already in close-up pulls back before the return jump.
        zoom+= (target-zoom)*(1-Math.exp(-dt*(returning ? 17 : 10)));
        state.zoom=zoom;
        state.done=returning && position<=0;
        if (before<1 || position<1 || zoom<.999) {
            stage.style.setProperty("--contact",ease(.57,.87,position)*(1-ease(.03,.24,zoom)));
        }
        return state;
    }
    return {
        measure, step,
        reverse(back) {
            if (returning===back) return;
            returning=back;
            stage.classList.toggle("returning",back);
        }
    };
}
