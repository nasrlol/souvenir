// Times in seconds on the English and French recordings. Each row marks the
// opening, a detail in the story, an invitation to look and the last line.
const cues = {
    ellezelles: [[.35,1.9,9.5,14.55], [1,2.95,13.4,20.2]],
    flobecq:    [[.42,1.3,11.1,12.72], [.8,2.2,14.85,16.96]],
    ogy:        [[.34,2.38,8.52,10.8], [.8,3.8,11.45,13.32]],
    lessines:   [[.48,4.2,8.7,11.92], [.95,6,10.46,13.48]]
};

export function ease(from,to,x) {
    const u=Math.min(1,Math.max(0,(x-from)/(to-from)));
    return u*u*(3-2*u);
}

// A rise and a longer release give the head and hands time to follow a glance.
function beat(t,peak,rise,release) {
    return t<peak ? ease(peak-rise,peak,t) : 1-ease(peak,peak+release,t);
}

function blink(t) {
    // Close quickly, hold briefly, then lift. Avoid a regular metronome blink.
    return ease(-.085,0,t)*(1-ease(.035,.18,t));
}

// Calculate the performance once per frame. The audio clock runs through
// the switch from the cab to the station, including the spaces between words.
export function gestures(slug) {
    const salute=slug==="ellezelles", point=slug==="flobecq", think=slug==="ogy", watch=slug==="lessines";
    const out=new Float32Array(16);
    let speaker, previous;
    return (voice, amount, landing, inFlight) => {
        const time=voice?.time ?? 0;
        // A replay or language change starts a new recording while the same
        // mesh is visible. Blend from its last expression over the first word.
        if (speaker && voice && speaker!==voice && time<.3) previous=out.slice();
        speaker=voice;
        const [opening,detail,look,last]=cues[slug][voice?.french ? 1 : 0];
        const greeting=beat(time,opening+.25,.5,1.15);
        const accent=beat(time,detail+.25,.42,.75);
        const invite=beat(time,look+.68,.83,1.36);
        const ending=beat(time,last+.65,.7,1.53);
        const nod=beat(time,opening+.4,.23,.35)+beat(time,detail+.55,.27,.39)
            +beat(time,look+.55,.23,.44)+beat(time,last+.91,.25,.48);
        const glance=beat(time,look+.32,.53,1.16);
        const breath=Math.sin(time*1.76-.4);
        const sway=Math.sin(time*1.24)+.45*Math.sin(time*.67);
        const stress=voice?.stress ?? 0;
        const level=voice?.level ?? 0;
        const alive=amount*ease(0,.35,time);
        const turnBack=point || think || watch;
        const glanceDown=watch ? beat(time,detail-.64,.72,.69)+beat(time,look-.5,.74,.66) : 0;
        // A watch check starts at the dial. Return to the passenger to say goodbye.
        const chin=watch ? .34*ease(.24,1.54,time)*(1-glanceDown) : 0;
        const eyeClose=Math.max(blink(time-opening-1.02),blink(time-detail-1.2),
            blink(time-(detail+look)*.5),blink(time-look+.13),blink(time-last+.19),
            blink(time-last-1.67),blink(time-look+3.46));

        // Neck yaw, pitch, roll, then body twist. Keep the remembering hand
        // against the chin and the saluting fingers close to the visor.
        out[0]=alive*((turnBack ? .22 : -.036)+.085*sway-.27*invite+.09*ending-.17*glanceDown);
        out[1]=alive*((watch ? -chin : .034)+.093*nod+.02*breath-.063*ending-.024*stress);
        out[2]=alive*((watch ? .115 : -.072)+.046*sway+.059*accent-.065*ending);
        out[3]=alive*(.042*sway-.09*invite+.041*ending)+.14*inFlight;

        // Jaw, smile, eyebrows and eyelids.
        out[4]=alive*level;
        out[5]=alive*(.22+.58*greeting+.27*accent+.62*ending+.13*stress);
        out[6]=alive*(.12+.27*stress+.54*accent+.45*invite+.68*ending-.23*nod);
        out[7]=Math.max(alive*eyeClose,.45*landing);

        // Shoulder and elbow movement in each sculpt's own local axes.
        if (salute) {
            out[8]=alive*(.13*greeting+.09*accent+.045*ending);
            out[9]=alive*(.18*greeting+.105*accent+.07*ending);
        } else if (point) {
            out[8]=alive*(.15+.04*breath-.20*invite-.11*accent);
            out[9]=alive*(.065*sway+.14*invite-.06*ending);
        } else if (think) {
            out[8]=alive*(.046*accent-.035*ending+.022*breath);
            out[9]=alive*(.03*sway+.044*invite);
        } else {
            out[8]=alive*(.17-.16*glanceDown-.12*greeting+.055*breath);
            out[9]=alive*(.21*glanceDown+.11*greeting-.052*ending);
        }
        out[10]=alive*(.006*breath+.004*stress);
        out[11]=alive*(.018*sway+.014*invite);
        // Eye movement starts slightly ahead of a turn. In flight, compress
        // the knees on takeoff and landing without moving the feet.
        out[12]=alive*(.005*glance-(turnBack ? .004 : 0)+.002*breath);
        out[13]=alive*((watch ? .006*(1-glanceDown) : -.003)+.003*invite);
        out[14]=landing;
        out[15]=inFlight;
        if (previous) {
            const mix=ease(0,.3,time);
            for(let i=0;i<14;i++) out[i]=previous[i]+mix*(out[i]-previous[i]);
            if (mix===1 || !voice) previous=null;
        }
        return out;
    };
}
