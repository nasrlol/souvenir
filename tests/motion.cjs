// Run with Node 22 or later. No browser, device clock or WebGL driver required.
const assert=require("node:assert/strict");

function timeline(entrance) {
    const classes=new Set();
    const classList={ toggle(name,state) { if (state) classes.add(name); else classes.delete(name); } };
    const style={setProperty(k,v){ this[k]=v; }};
    const portrait={classList,getBoundingClientRect:()=>({left:310,top:570,width:62,height:62})};
    const actor={style:{}};
    const travel=entrance({style,classList},actor,portrait);
    travel.measure({getBoundingClientRect:()=>({left:0,top:65,width:390,height:404})});
    return {travel,actor,style,classes};
}

function sample(entrance,hz) {
    const {travel,actor,style,classes}=timeline(entrance);
    const frames=[];
    for (let i=0;i<=hz*4;i++) {
        const t=i/hz;
        const pose=travel.step(t*1000,false);
        if (i%(hz/10)===0) frames.push([pose.zoom,pose.weight,pose.flight,style["--platform"]]);
        if (t===.4 || t===2.6) {
            const transform=actor.style.transform;
            const before={...pose};
            travel.reverse(true);
            assert.deepEqual(travel.step(t*1000,false), before);
            assert.equal(actor.style.transform,transform);
        }
        if (t===.6) {
            assert(classes.has("returning"));
            assert(pose.flight>0 && pose.flight<1);
            travel.reverse(false);
            assert(!classes.has("returning"));
        }
        if (t===2.6) assert(pose.zoom>.99);
        if (pose.done) {
            assert(t>3.6 && t<3.9);
            assert(!classes.has("away"));
            assert.equal(actor.style.opacity,0);
            assert.equal(style["--platform"],0);
            assert.equal(style["--contact"],0);
            return frames;
        }
    }
    assert.fail("Gaston did not return");
}

(async()=>{
    const {entrance}=await import("../wwwroot/js/entrance.js");
    const {gestures}=await import("../wwwroot/js/history/gestures.js");
    const reference=sample(entrance,60);
    for(const hz of [30,120]) {
        const frames=sample(entrance,hz);
        for (let i=0;i<Math.min(reference.length,frames.length);i++)
            for (let k=0;k<4;k++) assert(Math.abs(reference[i][k]-frames[i][k])<.06, `${hz} Hz, frame ${i}, value ${k}`);
    }

    for (const slug of ["ellezelles","flobecq","ogy","lessines"]) {
        for(const french of [true,false]) {
            const animate=gestures(slug);
            const voice={time:0,level:.72,stress:.38,french};
            const out=animate(voice,0,0,0);
            assert(out.every(x=>x===0));
            let closed=false, gesture=false, smile=false;
            for(let step=0;step<22*60;step++) {
                voice.time=step/60;
                assert.equal(animate(voice,1,0,0),out);
                assert(out.every(Number.isFinite));
                if (step>=22) assert(Math.abs(out[4]-voice.level)<.001);
                closed ||= out[7]>.99;
                gesture ||= Math.abs(out[8])>.02;
                smile ||= out[5]>.7;
            }
            assert(closed && gesture && smile,slug);
            const end=out.slice();
            const restart={...voice,time:0,french:!french};
            assert.deepEqual(animate(restart,1,0,0),end);
            restart.time=.32;
            assert.notDeepEqual(animate(restart,1,0,0),end);
            assert(animate(null,0,0,0).every(x=>x===0));
        }
    }
    console.log("Reversible entrance and replay passed at 30, 60 and 120 Hz. All eight station performances passed.");
})();
