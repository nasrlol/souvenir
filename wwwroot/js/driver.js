import { backdrop, tree, house } from "./scenery.js";
import { drawCab } from "./cab.js";

// World distances use metres. Compress the journey for the short virtual rides.
// Cache the route at fixed intervals so frame cost is independent of GPX density.
export function driver(canvas, sample, length, stations) {
    const step = 10, count = Math.ceil(length/step)+1;
    const east = new Float32Array(count), south = new Float32Array(count);
    for(let i=0;i<count;i++) [east[i],south[i]]=sample(i*step);
    function coordinate(axis,d) {
        const f=d/step, i=Math.max(0,Math.min(count-2,Math.floor(f)));
        return axis[i]+(axis[i+1]-axis[i])*(f-i);
    }

    const ctx=canvas.getContext("2d",{alpha:false});
    const sky=typeof OffscreenCanvas!=="undefined" ? new OffscreenCanvas(1,1) : document.createElement("canvas");
    let w,h,ratio,focal,horizon;
    function resize(width,height,pixelRatio) {
        w=width; h=height;
        if(!w||!h) return;
        ratio=pixelRatio;
        sky.width=canvas.width=Math.round(w*ratio);
        sky.height=canvas.height=Math.round(h*ratio);
        const bg=sky.getContext("2d");
        bg.scale(ratio,ratio);
        backdrop(bg,w,h);
        horizon=.34*h;
        focal=h*1.1;
    }

    const stride=14, eye=3.6;
    let x,y,dx,dy,at,sign;
    function center(z) {
        const d=at+z*stride*sign;
        const lateral=(coordinate(south,d)-y)*dx-(coordinate(east,d)-x)*dy;
        // Keep the near rails tangent to the engine even on tight GPX bends.
        const blend=Math.max(0,Math.min(1,(z-7)/32));
        return w*.5 + Math.min(w*.44,focal*.4)*Math.tanh(3*lateral/(stride*z))*blend*blend*(3-2*blend);
    }
    function strip(x0,y0,k0,x1,y1,k1,a,b,color) {
        ctx.fillStyle=color;
        ctx.beginPath();
        ctx.moveTo(x0+a*k0,y0);
        ctx.lineTo(x1+a*k1,y1);
        ctx.lineTo(x1+b*k1,y1);
        ctx.lineTo(x0+b*k0,y0);
        ctx.closePath();ctx.fill();
    }
    function frame(distance,direction,moving,time) {
        if(!w || !h) return;
        at=distance;sign=direction;
        x=coordinate(east,at);y=coordinate(south,at);
        dx=coordinate(east,at+65)-coordinate(east,at-65);
        dy=coordinate(south,at+65)-coordinate(south,at-65);
        const len=Math.hypot(dx,dy)||1;
        dx*=sign/len;dy*=sign/len;
        ctx.drawImage(sky,0,0);
        ctx.save();ctx.scale(ratio,ratio);
        const offset=at*sign/stride;
        const fraction=offset-Math.floor(offset);
        let x0=center(121-fraction),y0=horizon,k0=0;
        for(let i=120;i>=5;i--) {
            const z=i-fraction,k=focal/z,c=center(z),base=horizon+eye*k;
            if(i%3===0 || i<36) {
                strip(x0,y0,k0,c,base,k,-2.4,2.4,"#d1b986");
                strip(x0,y0,k0,c,base,k,-1.7,1.7,"#938779");
                if(i<36) strip(c,base-.29*eye*k/z,k,c,base,k,-1.45,1.45,"#584333");
                for(let side=-1;side<=1;side+=2) {
                    const rail=side*.92;
                    strip(x0,y0,k0,c,base,k,rail-.095,rail+.095,"#423d39");
                    strip(x0,y0,k0,c,base,k,rail-.055,rail+.035,"#f7e5c1");
                }
                x0=c; y0=base; k0=k;
            }
            const n=(Math.floor(offset)+i)*sign;
            if(n%4===0){
                const seed=Math.abs(Math.imul(n,2654435761));
                const side=(seed&256)?-1:1;
                const px=c+side*(4.4+(seed%13))*k;
                const size=(4+seed%4)*k;
                if(px>-size && px<w+size) {
                    if(seed%7===1) house(ctx,px,base,size,seed%4);
                    else tree(ctx,px,base,size,seed%5);
                }
            }
            for(let s=0;s<stations.length;s++){
                const depth=(stations[s]-at)*sign/stride+18;
                if(depth>=z && depth<z+1) {
                    const scale=focal/depth;
                    house(ctx,center(depth)-7.2*scale,horizon+eye*scale,6*scale,s);
                }
            }
        }
        drawCab(ctx,w,h,time,moving);
        ctx.restore();
    }
    return {canvas,resize,frame};
}
