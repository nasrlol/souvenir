import { platformEngine } from "../locomotive.js";

// Interpretive scenery. Only the buildings and platform arrangements are
// reconstructed from the station sources. Distances here are in local metres.
export function grounds(model, station) {
    const box = (...args) => model.box(...args);
    const post = (...args) => model.cylinder(...args);
    let seed = station.charCodeAt(0);
    const random = () => (seed = Math.imul(1664525, seed) + 1013904223 >>> 0) / 4294967296;
    const pick = colors => colors[Math.floor(random() * colors.length)];

    // The top of the platform is y=0, beneath the station's door sills.
    box(0,-.8,0,500,.6,500,"#98a65c");
    box(0,-.27,-2.4,74,.54,12.9,"#d1b995");
    box(0,-.39,-12.5,95,.29,9,"#c6af8e");
    box(0,-.44,10,180,.2,14,"#8e806d");
    box(0,-.22,3.98,74,.38,.15,"#756757");
    for (let x=-36; x<=36; x++) {
        const paving = pick(["#e7d4b8","#dbc8ac","#eadbbe"]);
        box(x,-.018,3.91,.99,.065,.37,paving);
    }
    const tracks = station === "ogy" ? [5.8,10] : [5.8,9.85,16.3];
    platformEngine(model,station === "ogy" ? -1 : 1,tracks[0]);
    for (const z of tracks) {
        box(0,-.33,z,180,.06,3.15,"#82796c");
        for (let i=-105; i<=105; i++) {
            box(i*.74,-.248,z,.23,.115,2.52,pick(["#60483b","#71543f","#554638","#665244"]));
        }
        for (const side of [-.75,.75]) {
            box(0,-.15,z+side,165,.11,.08,"#6b4c37");
            box(0,-.078,z+side,165,.045,.086,"#bdbfba");
        }
    }
    if (tracks.length === 3) {
        box(0,-.19,13.07,70,.38,3.13,"#d3bb94");
        for (const z of [11.53,14.61]) box(0,-.04,z,70,.12,.25,"#efe0c7");
    }
    if (station === "ellezelles") {
        // Island platform shelter shown on the second view of Ellezelles.
        for (const x of [-18,-14,-10]) {
            for (const z of [12.26,13.88]) post(x,1.42,z,.073,2.84,"#264846");
            box(x,2.78,13.07,.12,.17,2.39,"#434c47");
        }
        box(-14,1.17,13.07,8,2.34,.16,"#966046");
        for (const side of [-1,1]) box(-14,2.98,13.07+side*.66,9,.16,1.48,"#444c52",0,side*.26);
    }

    // Low-poly crowns vary by species and are lit by the same sun as the station.
    function crown(x,y,z,r,h,color) {
        const tip = [x,y+h,z], base = [x,y-h,z];
        const rings = [[],[]];
        for (let i=0; i<7; i++) {
            const a = i*Math.PI*2/7, radius = r*(.8+random()*.29);
            for (let j=0;j<2;j++) {
                rings[j].push([x+radius*Math.cos(a+.28*j), y+h*(j-.52+random()*.23)*.86,
                    z+radius*Math.sin(a+.28*j)]);
            }
        }
        for (let i=0; i<7; i++) {
            const n = (i+1)%7, [a,b]=rings;
            model.triangle(b[i],tip,b[n],color);
            model.triangle(a[i],b[i],a[n],color);
            model.triangle(a[n],b[i],b[n],color);
            model.triangle(a[i],a[n],base,color);
        }
    }
    const leaves = ["#5d8448","#778d3f","#899845","#9cae50","#648555"];
    for (let i=0; i<76; i++) {
        const x = (random()-.5)*140, z = (i%2 ? -1 : 1)*(27+random()*30);
        const h = 3+random()*5, poplar=i%4===0;
        post(x,h*.39-.65,z,.24,h*.78,"#68513b","y",6);
        crown(x,h,z,poplar?1.9:h*.6,poplar?h*.93:h*.7,pick(leaves));
        if (!poplar) crown(x-2,h-.6,z+1.6,h*.38,h*.46,pick(leaves));
    }
    for (let i=-15; i<=15; i++) {
        const x=i*2.7;
        for (const z of [-18,20]) {
            post(x,.23,z,.064,1.46,"#72513c","y",6);
            if (i%7===0) continue;
            const y = .2+random()*.4;
            crown(x,y,z+1.45,1.94,y+.85,pick(leaves));
        }
    }
    for (const z of [-18,20]) for (const y of [.22,.73]) box(0,y,z,81,.11,.075,"#886444");
    for (let x=-60; x<=60; x+=24) {
        post(x,3.06,18.3,.118,7.15,"#735439","y",8);
        for (const y of [5.84,6.42]) {
            box(x,y,18.3,.13,.105,2.26,"#594438");
            for (const z of [17.36,19.24]) post(x,y+.135,z,.065,.195,"#e8dbc4");
        }
    }
    for (const y of [6.05,6.63]) for (const z of [17.36,19.24]) {
        box(0,y,z,120,.025,.025,"#534c42");
    }

    // Distant hills fade into the sky at the edge of the scene.
    for (let i=0; i<28; i++) {
        const a=i*Math.PI/14;
        crown(143*Math.cos(a),-5,143*Math.sin(a),53+random()*23,13+random()*14,
            pick(["#748c68","#8f995e","#648867"]));
    }
}
