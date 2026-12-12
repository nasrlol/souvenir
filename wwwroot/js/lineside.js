import { surface } from "./scenery.js";
import { Mesh } from "./history/mesh.js";
import { ellezelles } from "./history/ellezelles.js";
import { flobecq } from "./history/flobecq.js";
import { ogy } from "./history/ogy.js";

const builders = [ellezelles, flobecq, ogy];
const names = ["ELLEZELLES", "FLOBECQ", "OGY", "LESSINES"];
const platform = .37, track = 5.8;
const smooth = x => x<=0 ? 0 : x>=1 ? 1 : x*x*(3-2*x);

// Bake flat lighting and the camera's cross-track position once. In the orbit
// models X runs along the platform, Y is up and +Z points towards the rails.
function building(index, eye) {
    const mesh = new Mesh();
    builders[index](mesh);
    const v = mesh.vertices();
    const xyz = new Float32Array(v.length/3);
    const colors = new Uint32Array(v.length/27);
    let count = 0;
    for (let i=0; i<v.length; i+=27) {
        const nx=v[i+3], ny=v[i+4], nz=v[i+5];
        // The camera never leaves the track. Discard faces that cannot be
        // visible from any position along it, including most rear brickwork.
        if (nx===0 && ny*(eye-platform-v[i+1])+nz*(track-v[i+2])<=0) continue;
        const sun = Math.max(0, .66*ny+.62*nz-.42*nx);
        const canopy = v[i+1]<3.32 && v[i+2]>0 && v[i+2]<3.2;
        const light = (.79+.08*ny+.5*sun) * (canopy ? .76 : 1);
        const r = Math.min(255, v[i+6]*light*260);
        const g = Math.min(255, v[i+7]*light*253);
        const b = Math.min(255, v[i+8]*light*248+5);
        colors[count] = 0xff000000 | b<<16 | g<<8 | r;
        for (let j=i, k=count*9; j<i+27; j+=9, k+=3) {
            xyz[k] = v[j];
            xyz[k+1] = eye-platform-v[j+1];
            xyz[k+2] = track-v[j+2];
        }
        count++;
    }
    return {xyz, colors, count};
}

// One half-width depth buffer serves every station. Drawing directly into
// ImageData also works on phones without WebGL or OffscreenCanvas.
function facade() {
    const layer = surface(1,1), paint = layer.getContext("2d");
    let image, pixels, depth;
    return function draw(ctx, model, w, h, focal, horizon, distance, side) {
        const width = Math.ceil(ctx.canvas.width/2), height = ctx.canvas.height;
        if (!image || width!==layer.width || height!==layer.height) {
            layer.width=width;
            layer.height=height;
            image = paint.createImageData(width,height);
            pixels = new Uint32Array(image.data.buffer);
            depth = new Float32Array(pixels.length);
        }
        pixels.fill(0);
        depth.fill(0);
        const f = focal*height/h, cy = horizon*height/h;
        const cx = side>0 ? 0 : width;
        const {xyz:p, colors, count} = model;
        for(let i=0,j=0; i<count; i++,j+=9) {
            // All geometry remains several metres off axis. Clamp behind-eye
            // vertices outside the view when the cab passes through a bay.
            const k0=f/Math.max(.25,distance-side*p[j]);
            const k1=f/Math.max(.25,distance-side*p[j+3]);
            const k2=f/Math.max(.25,distance-side*p[j+6]);
            const x0=cx+side*k0*p[j+2], x1=cx+side*k1*p[j+5], x2=cx+side*k2*p[j+8];
            const left=Math.max(0,Math.ceil(Math.min(x0,x1,x2)));
            const right=Math.min(width-1,Math.floor(Math.max(x0,x1,x2)));
            if (left>right) continue;
            const y0=cy+k0*p[j+1], y1=cy+k1*p[j+4], y2=cy+k2*p[j+7];
            const a=x1-x0, b=y1-y0, c=x2-x0, d=y2-y0;
            const det=b*c-a*d;
            if (det<=.015) continue;
            const top=Math.max(0,Math.ceil(Math.min(y0,y1,y2)));
            const bottom=Math.min(height-1,Math.floor(Math.max(y0,y1,y2)));
            const u=(k1-k0)/det, v=(k2-k0)/det;
            const color=colors[i];
            for(let y=top; y<=bottom; y++) {
                let s=(y-y0)*c-(left-x0)*d, t=(left-x0)*b-(y-y0)*a;
                let offset=y*width+left;
                for(let x=left; x<=right; x++,offset++,s-=d,t+=b) {
                    if(s<0 || t<0 || s+t>det) continue;
                    const z=k0+u*s+v*t;
                    if(z>depth[offset]) {
                        depth[offset]=z;
                        pixels[offset]=color;
                    }
                }
            }
        }
        paint.putImageData(image,0,0);
        ctx.drawImage(layer,side>0?w*.5:0,0,w*.5,h);
    };
}

function paving(c, side, depth, w, focal, horizon, eye) {
    const near=Math.max(2,depth-31), far=depth+33;
    if (far<=near) return;
    c.save();
    c.translate(w*.5,horizon);
    c.scale(side,1);
    const edge=1.94, level=eye-platform;
    function strip(x0,y0,x1,y1,color,from=near,to=far) {
        if (to<=from) return;
        const a=focal/from, b=focal/to;
        c.fillStyle=color;
        c.beginPath();
        c.moveTo(x0*a,y0*a); c.lineTo(x1*a,y1*a);
        c.lineTo(x1*b,y1*b); c.lineTo(x0*b,y0*b);
        c.closePath(); c.fill();
    }
    const stone=c.createLinearGradient(0,0,0,focal*.45);
    stone.addColorStop(0,"#e9d8b8");
    stone.addColorStop(.38,"#c6a785");
    stone.addColorStop(1,"#a88867");
    strip(edge,eye+.04,edge,level,"#645342");
    strip(edge,level,17,level,stone);
    strip(2.4,level,6.1,level,"#42374351",Math.max(near,depth-10),depth+10);
    // Paving joints stay anchored to the platform as the train passes.
    for(let d=far; d>near; d-=1.12) {
        if(d>45) continue;
        strip(edge+.44,level,16,level,"#6b503f50",d,d+.026);
    }
    for(let x=3.5; x<12; x+=1.12) strip(x,level,x+.013,level,"#70473340");
    strip(edge+.41,level,edge+.48,level,"#776858");
    strip(edge,level,edge+.44,level,"#f1dfba");
    strip(edge,level+.07,edge,level+.12,"#d5bf98");
    for(let d=far; d>near; d-=1.12)
        strip(edge,level,edge+.44,level,"#96846b",d,d+.028);
    c.restore();
}

// The freestanding enamel board is face-on, so its name stays readable at
// phone sizes. The end of this GPX segment is at the N42, outside Lessines.
function board(c, index, side, depth, w, focal, horizon, eye) {
    if (depth<=1) return;
    const k=focal/depth, x=w*.5+side*4.05*k;
    const end=index===3;
    const width=index===2 ? 2.44 : 3.96, height=end ? 1.53 : 1.02;
    const y=horizon+(eye-2.1-(end ? 0 : platform))*k;
    if (x+width*k*.5<0 || x-width*k*.5>w) return;
    c.save();
    c.translate(x,y);
    c.scale(k/100,k/100);
    const a=width*50, b=height*50;
    c.fillStyle="#31271c49";
    c.beginPath();
    c.moveTo(-a+24,211); c.lineTo(a-22,211);
    c.lineTo(a-102,233); c.lineTo(-a-48,233);
    c.closePath(); c.fill();
    for(const s of [-1,1]) {
        const p=(a-31)*s;
        c.fillStyle="#233938";c.fillRect(p-6,-b-7,12,220+b);
        c.fillStyle="#689083";c.fillRect(p+1,b,3,200-b);
        c.fillStyle="#354e44";c.fillRect(p-10,184,20,28);
        c.beginPath();c.arc(p,-b-7,7,0,7);c.fill();
    }
    c.fillStyle="#112834";c.fillRect(-a-3,-b-2,2*a+6,2*b+7);
    c.fillStyle="#143959";c.fillRect(-a,-b,2*a,2*b);
    c.strokeStyle=c.fillStyle="#fff6d8";c.lineWidth=3;
    c.strokeRect(-a+8,-b+8,2*a-16,2*b-16);
    c.font="bold 60px Arial, sans-serif";c.textAlign="center";c.textBaseline="middle";
    c.fillText(names[index],0,end?-23:3,2*a-42);
    if(end) {
        c.font="bold 38px Arial, sans-serif";
        c.fillText("N42",0,37);
    }
    c.restore();
}

export function lineside(stations, step, eye) {
    const models=[];
    let render;
    return function scene(at, sign) {
        for(let index=0; index<stations.length; index++) {
            // The ride compresses one GPX sample into one local unit. The
            // camera stops just short of the building, at the platform head.
            const offset = (stations[index]-at)*sign/step;
            if (offset>100 || offset< -63) continue;
            const depth = 30+offset;
            const side = index===1 ? -sign : sign;
            const approach = offset>0 ? smooth((80-offset)/55) : smooth((63+offset)/35);
            const straight = smooth((98-offset)/40)*smooth((63+offset)/21);
            return {
                side, depth, approach, straight,
                draw(ctx,w,h,focal,horizon) {
                    ctx.save();
                    ctx.globalAlpha=smooth((80-offset)/46);
                    if (index!==3) {
                        paving(ctx,side,depth,w,focal,horizon,eye);
                        if(depth> -14) {
                            render ??= facade();
                            models[index] ??= building(index,eye);
                            render(ctx,models[index],w,h,focal,horizon,depth,side);
                        }
                    }
                    // Maintain the lettering size on very short landscape views.
                    const boardStop=Math.min(12.2,Math.max(focal*13/w,focal*7.7/h));
                    board(ctx,index,side,offset+boardStop,w,focal,horizon,eye);
                    ctx.restore();
                }
            };
        }
    };
}
