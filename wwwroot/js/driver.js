import { backdrop, plantAtlas, surface, landscape, WOOD, TOWN, ROAD, WATER } from "./scenery.js";
import { createCabLayer } from "./cab.js";
import { lineside } from "./lineside.js";

// Interleaved metres at an even interval, including both route endpoints.
export function sampleRoute(sample, length) {
    const intervals=Math.max(1,Math.ceil(length/10)), step=length/intervals;
    const points=new Float32Array(2*(intervals+1));
    for(let i=0;i<=intervals;i++){
        const point=sample(i*step);
        points[2*i]=point[0]; points[2*i+1]=point[1];
    }
    return {points,step};
}

const meadow=["#98a959","#b3b658","#748f48","#929f5a","#c0ad7f","#659da0"];
const deep=["#90a354","#bfb35b","#567a41","#858b5b","#aa9571","#659da0"];
const wood=["#695140","#6c5239","#725940","#604733"];
const near=4, far=136, eye=3.45;
function hash(n){
    n=Math.imul(n^n>>>16,0x21f0aaad);
    return (n^n>>>15)>>>0;
}

export function driver(canvas,{points,step},stations,invalidate=()=>{}) {
    const ctx=canvas.getContext("2d",{alpha:false});
    const sky=surface(1,1), plants=plantAtlas(), drawCab=createCabLayer(invalidate);
    const stationAt=lineside(stations,step,eye);
    const last=points.length/2-2;
    let land=new Uint8Array(3*(last+2));
    landscape(points).then(data=>{land=data;invalidate();}).catch(()=>{}); // Still playable if the optional map asset is missing.

    // Smooth only the virtual rails. Keep the unfiltered survey points for GPS
    // and terrain sampling. A five-sample binomial filter softens GPX corners.
    const rails=points.slice();
    for(let i=4;i<points.length-4;i++) {
        rails[i]=(points[i-4]+4*points[i-2]+6*points[i]+4*points[i+2]+points[i+4])/16;
    }

    let w,h,ratio,lens,fog,shade;
    function resize(width,height,pixelRatio){
        if(!width||!height||(w===width && h===height && ratio===pixelRatio)) return;
        w=width; h=height; ratio=pixelRatio;
        sky.width=canvas.width=Math.round(w*ratio);
        sky.height=canvas.height=Math.round(h*ratio);
        const bg=sky.getContext("2d");
        bg.scale(ratio,ratio);
        backdrop(bg,w,h);
        const horizon=.34*h;
        lens=Math.min(h*1.14,w*1.38);
        ctx.save(); ctx.scale(ratio,ratio);
        fog=ctx.createLinearGradient(0,horizon*.69,0,horizon+h*.23);
        fog.addColorStop(0,"#ffedc000"); fog.addColorStop(.31,"#fbefc696");
        fog.addColorStop(.58,"#fff0c72a"); fog.addColorStop(1,"#fff0c700");
        shade=ctx.createLinearGradient(0,0,w,0);
        shade.addColorStop(0,"#1e2c3433"); shade.addColorStop(.48,"#352b2600");
        shade.addColorStop(.8,"#ffe7a514"); shade.addColorStop(1,"#a66e3318");
        ctx.restore();
    }

    // Ease the direction through local changes on the shared-use path.
    // Use a single local tangent so the sleepers, foliage and rails turn together.
    function coord(axis,n){
        const i=Math.min(last,Math.max(0,Math.floor(n))), k=2*i+axis;
        return rails[k]+(rails[k+2]-rails[k])*(n-i);
    }
    function strip(x0,y0,k0,x1,y1,k1,a,b,color){
        ctx.fillStyle=color;
        ctx.beginPath();
        ctx.moveTo(x0+a*k0,y0); ctx.lineTo(x1+a*k1,y1);
        ctx.lineTo(x1+b*k1,y1); ctx.lineTo(x0+b*k0,y0);
        ctx.fill();
    }
    function foliage(x,y,size,n,opacity){
        if(x<-size*.5||x>w+size*.5) return;
        ctx.globalAlpha=opacity;
        ctx.drawImage(plants,(n%4)*200,(n>>2)*236,200,210,x-size*.5,y-size*.98,size,size*1.05);
        ctx.globalAlpha=1;
    }
    function pole(x,y,k){
        ctx.fillStyle="#513827"; ctx.fillRect(x-k*.094,y-5.8*k,.188*k,5.8*k);
        ctx.fillStyle="#ba915f"; ctx.fillRect(x+k*.019,y-5.8*k,.072*k,5.8*k);
        for(let i=0;i<2;i++){
            const top=y-(5.55-.47*i)*k;
            ctx.fillStyle="#5c4130"; ctx.fillRect(x-k*.74,top,k*1.48,k*.11);
            ctx.fillStyle="#d4e2d9";
            ctx.fillRect(x-k*.64,top-.17*k,k*.097,.17*k);
            ctx.fillRect(x+k*.54,top-.17*k,k*.097,.17*k);
        }
    }

    function frame(distance,sign,moving,time) {
        if(!w||!h) return;
        const at=distance/step, x=coord(0,at), y=coord(1,at);
        let dx=coord(0,at+12*sign)-coord(0,at-8*sign);
        let dy=coord(1,at+12*sign)-coord(1,at-8*sign);
        const normal=1/(Math.hypot(dx,dy)||1);
        dx*=normal; dy*=normal;
        const station=stationAt(distance,sign), approach=station?.approach || 0;
        const platformStart=station ? station.depth-41 : Infinity;
        const platformEnd=station ? station.depth+36 : -Infinity;
        const focal=lens+(Math.min(.79*h,.91*w)-lens)*approach;
        const horizon=(.34+.09*approach)*h;
        ctx.save();
        ctx.scale(1,horizon/(.34*h));
        ctx.drawImage(sky,0,0);
        ctx.restore();
        ctx.save(); ctx.scale(ratio,ratio);
        const start=Math.floor(at*sign), fraction=at*sign-start;
        let x0=w/2,y0=horizon,k0=0,poleX,poleY,poleK;
        const edge=Math.max(near,Math.floor(eye*focal/(h-horizon)));
        // Draw the platform before the trees and poles on the near side
        // of the approach. Once alongside, it becomes the foreground.
        const platformPass=station ? Math.floor(station.depth-36+fraction) : 0;
        for(let i=far;i>=edge;i--){
            if(i===platformPass) station.draw(ctx,w,h,focal,horizon);
            const n=(start+i)*sign,z=i-fraction;
            const r=hash(n), rail=i<=31||n%3===0;
            const byPlatform=z>platformStart && z<platformEnd;
            const post=n%27===0 && (!byPlatform || station.side!==sign);
            const region=Math.max(0,Math.min(last,n))*3+1;
            const position=land[region], bridge=position===WATER;
            const trees=n%4===0 || (n%2===0 && (land[region+1]===WOOD||land[region-1]===WOOD));
            if(!rail&&!trees&&!post&&!bridge&&position!==ROAD) continue;
            const k=focal/z, base=horizon+eye*k;
            const lateral=(coord(1,n)-y)*dx-(coord(0,n)-x)*dy;
            const bend=Math.max(0,Math.min(1,(z-6)/28));
            const center=w*.5+Math.min(w*.45,focal*.4)*Math.tanh(3*lateral/(step*z))*bend*bend*(3-2*bend)*(1-(station?.straight||0));
            if(rail||bridge||position===ROAD) {
                const mid=(center+x0)/2;
                const left=land[region-sign]||0, right=land[region+sign]||0;
                const palette=(n&8)?meadow:deep;
                ctx.fillStyle=bridge||position===ROAD?meadow[position]:palette[left];
                ctx.fillRect(0,y0-.4,mid+1,base-y0+.45);
                ctx.fillStyle=bridge||position===ROAD?meadow[position]:palette[right];
                ctx.fillRect(mid,y0-.4,w-mid,base-y0+.45);
                strip(x0,y0-.4,k0,center,base,k,-2.16,2.16,bridge?"#5c4d40":"#c3ab80");
                strip(x0,y0-.4,k0,center,base,k,-1.69,1.69,"#8b7b68");
                if(i<=30) {
                    const gap=eye*k/z;
                    strip(center,base-gap*.31,k,center,base,k,-1.4,1.4,wood[r&3]);
                    strip(center,base-gap*.33,k,center,base-gap*.28,k,-1.4,1.4,"#bca284");
                }
                for(let side=-1;side<=1;side+=2){
                    const a=side*.82;
                    strip(x0,y0-.6,k0,center,base,k,a-.14,a+.073,"#372f29");
                    strip(x0,y0-.6,k0,center,base,k,a-.043,a+.051,"#f1dbb5");
                    if(i<26 && (!byPlatform || station.side!==side)) {
                        const blades=hash(n+side*11);
                        foliage(center+side*k*(2.18+.08*(blades%6)),base,k*(1+blades%5*.25),7,1);
                    }
                }
                x0=center;y0=base;k0=k;
            }
            if(trees&&!bridge&&position!==ROAD){
                for(let side=-1;side<=1;side+=2){
                    if(byPlatform && station.side===side) continue;
                    const cover=land[region+side*sign], seed=hash(n+side*1341);
                    if(cover===WATER || cover===ROAD || (cover!==WOOD && seed%4===0)) continue;
                    const gap=cover===WOOD?4:cover===TOWN?6:8;
                    const px=center+(gap+seed%16)*k*side;
                    const size=k*(5.6+(seed%53)*.09);
                    const opacity=Math.max(0,Math.min(1,(far-z)/66));
                    foliage(px,base,size,seed%7,opacity);
                    if(z<65 && seed%2===0) foliage(center+side*4.4*k,base,k*(1+seed%13*.14),seed%7,1);
                }
            }
            if(post){
                const px=center+sign*k*3.65,py=base-5.7*k;
                if(poleK && (station?.side!==sign || z>platformEnd || z+27<platformStart)) {
                    ctx.strokeStyle="#594e41cc"; ctx.lineWidth=Math.max(.6,k*.022);
                    for(let s=-1;s<2;s+=2) {
                        ctx.beginPath();
                        ctx.moveTo(poleX+s*.6*poleK,poleY);
                        ctx.quadraticCurveTo((px+poleX)/2+s*.3*(poleK+k),(py+poleY)/2+.36*k,px+s*.6*k,py);
                        ctx.stroke();
                    }
                }
                pole(px,base,k); poleX=px;poleY=py;poleK=k;
            }
        }
        // Continue both telegraph wires past the nearest visible support.
        if(poleK && (station?.side!==sign || focal/poleK<platformStart)) {
            ctx.strokeStyle="#594e41cc";ctx.lineWidth=Math.max(.65,poleK*.022);
            for(let s=-1;s<2;s+=2){
                ctx.beginPath();ctx.moveTo(poleX+s*.6*poleK,poleY);
                ctx.lineTo(w*.5+(sign*3.65+s*.6)*focal/2,horizon+(eye-5.7)*focal/2);
                ctx.stroke();
            }
        }
        if(station && platformPass<edge) station.draw(ctx,w,h,focal,horizon);
        ctx.globalAlpha=1-approach;
        ctx.fillStyle=fog; ctx.fillRect(0,0,w,h);
        ctx.globalAlpha=1;
        ctx.fillStyle=shade; ctx.fillRect(0,0,w,h);
        drawCab(ctx,w,h,ratio,time,moving);
        ctx.restore();
    }
    return {canvas,resize,frame};
}
