export function surface(w,h) {
    if(typeof OffscreenCanvas!=="undefined") return new OffscreenCanvas(w,h);
    const canvas=document.createElement("canvas");
    canvas.width=w; canvas.height=h;
    return canvas;
}

// Seeded brushwork is generated once. A given tree and landscape stay identical
// in both directions of travel, through canvas resizes and on the next visit.
function random(seed) {
    return () => (seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296;
}

function wash(c,top,bottom,...colors) {
    const g=c.createLinearGradient(0,top,0,bottom);
    colors.forEach((v,i)=>g.addColorStop(i/(colors.length-1),v));
    return g;
}

function oval(c,x,y,rx,ry,angle=0) {
    c.beginPath(); c.ellipse(x,y,rx,ry,angle,0,Math.PI*2); c.fill();
}

export function backdrop(c,w,h) {
    const r=random(87), horizon=.34*h;
    c.save();
    c.scale(w/600,horizon/300);
    c.fillStyle=wash(c,0,300,"#679ec0","#acd3dd","#ffe9c2");
    c.fillRect(0,0,600,300);
    const light=c.createRadialGradient(440,145,3,440,145,285);
    light.addColorStop(0,"#fffeda"); light.addColorStop(.14,"#fff0c1dc"); light.addColorStop(.55,"#fff1c34d"); light.addColorStop(1,"#fff7db00");
    c.fillStyle=light; c.fillRect(0,0,600,300);

    for(let i=0;i<38;i++){
        const x=r()*780-90,y=15+r()*195,s=1.5-y/190;
        c.fillStyle="#fff6e82a";
        for(let j=0;j<20;j++){
            const dz=r(), dx=r()-.5;
            oval(c,x+dx*175*s,y-15*dz*s,(r()*48+7)*s,(1+r()*11)*s,-.025);
        }
    }
    // Multiple ridgelines with broad slopes, hedgerows and distant leaf canopies.
    const ridges=["#88a8ac","#82a696","#94b378","#748f58","#5d8057"];
    ridges.forEach((color,n)=>{
        c.fillStyle=color;
        const phase=r()*10;
        const ridge=x=>232+14*n+17*Math.sin(x/118+phase)+6*Math.cos(x/53+phase)+2*Math.sin(x/19);
        c.beginPath();
        c.moveTo(-2,304);
        for(let x=-2;x<=602;x++) c.lineTo(x,ridge(x)+r()*1.5);
        c.lineTo(602,304); c.fill();
        for(let j=0;j<180;j++){
            const x=r()*600, size=(.5+r()*3.5)*n*.65;
            oval(c,x,ridge(x),size*1.3,size);
        }
    });
    c.fillStyle=wash(c,136,300,"#fff6d800","#fff2c44d","#f0e2b389");
    c.fillRect(0,136,600,164);
    c.restore();
    c.fillStyle=wash(c,horizon,h,"#aac37a","#789348","#536e36");
    c.fillRect(0,horizon, w,h);
}

const leaves=[
    ["#173e32","#245037","#426937","#75913c","#aab14b","#c1c566"],
    ["#12382e","#1d4739","#2e6045","#527f48","#86a857","#a8c170"],
    ["#1e4534","#375332","#55702e","#8c9c3d","#c0c14b","#ded17a"],
    ["#143d33","#1f4b39","#42613d","#678346","#9ea449","#bcb363"]
];

function crown(c,r,n) {
    const shades=leaves[n%4];
    // Trunks, boughs and overlapping leaf sprays in a single light direction.
    const slim=n===1||n===4;
    c.save();
    c.translate(100,196); c.scale(slim?.46:1,1);
    c.fillStyle="#453421";
    c.beginPath(); c.moveTo(-6,0); c.lineTo(-2,-95); c.lineTo(2,-110); c.lineTo(6,0); c.fill();
    c.fillStyle="#806344"; c.fillRect(2,-70,2,70);
    c.strokeStyle="#4a3c2b";
    for(let i=0;i<19;i++){
        const x=(r()-.5)*122;
        c.lineWidth=1+r()*2;
        c.beginPath(); c.moveTo(0,-29-i*3); c.lineTo(x*.5,-49-i*3); c.lineTo(x,-86-i*3); c.stroke();
    }
    for(let i=0;i<43;i++){
        const x=(r()-.5)*132;
        const y=-78-r()*72+Math.abs(x)*.25;
        const radius=18+r()*15;
        const bias=(i/43+1.3*x/130)*2;
        for(let j=0;j<100;j++){
            const a=r()*6.28, dist=Math.sqrt(r())*radius;
            const u=Math.cos(a)*dist, v=Math.sin(a)*dist;
            const tone=Math.floor(1.1+bias+(u*.5-v)*.075+r()*1.2);
            c.fillStyle=shades[Math.min(5,Math.max(0,tone))];
            oval(c,x+u,y+v,1.3+r()*6,1+r()*5,a);
        }
    }
    c.restore();
}

export function plantAtlas(){
    const atlas=surface(800,472), c=atlas.getContext("2d");
    for(let i=0;i<7;i++){
        c.setTransform(1,0,0,1,(i%4)*200,Math.floor(i/4)*236);
        const shade=c.createRadialGradient(64,196,10,64,196,74);
        shade.addColorStop(0,"#25372b81");shade.addColorStop(1,"#25372b00");
        c.fillStyle=shade;
        c.save(); c.translate(0,177);c.scale(1,.1);
        oval(c,64,196,64,74); c.restore();
        c.fillStyle="#23392350";
        oval(c,91,196,26,2);
        crown(c,random(9644+i),i);
    }
    // The last cell is a border of wildflowers and grasses.
    c.setTransform(1,0,0,1,600,236);
    const r=random(124);
    for(let j=0;j<320;j++){
        const x=r()*180+10, density=1-Math.abs(x-100)/90;
        const ground=187+r()*20, y=ground-r()*28*density;
        c.globalAlpha=density*.83;
        c.strokeStyle=leaves[j%4][2+(j%4)];
        c.lineWidth=1.5;
        c.beginPath(); c.moveTo(x,ground); c.lineTo(x+r()*12-6,y); c.stroke();
        if(j%13===0){ c.fillStyle=j%3===0?"#dc5c35":"#fadd89"; oval(c,x,y,2,2); }
    }
    return atlas;
}

// Classify the local terrain with the same OSM layers as the route overview.
// A temporary raster makes each lookup constant-time; keep only the narrow
// corridor around the track. Linear features are widened for legibility.
export const FIELD=1, WOOD=2, TOWN=3, ROAD=4, WATER=5;
export async function landscape(points) {
    const response=await fetch(new URL("../trails/pays-des-collines.json",import.meta.url));
    if(!response.ok) throw Error(response.statusText);
    const layers=await response.json();
    const w=1430,h=530, raster=surface(w,h);
    const ctx=raster.getContext("2d",{willReadFrequently:true});
    ctx.setTransform(.1,0,0,.1,120,105);
    for(const [key,id,width] of [["fields",FIELD,0],["urban",TOWN,0],["wood",WOOD,0],["lanes",ROAD,13],["roads",ROAD,19],["rivers",WATER,25]]) {
        const path=new Path2D();
        for(const xy of layers[key]){
            path.moveTo(xy[0],xy[1]);
            for(let i=2;i<xy.length;i+=2) path.lineTo(xy[i],xy[i+1]);
        }
        ctx.fillStyle=ctx.strokeStyle="rgb("+id*40+",0,0)";
        if(width){ctx.lineWidth=width;ctx.stroke(path);}
        else ctx.fill(path,"evenodd");
    }
    const pixels=ctx.getImageData(0,0,w,h).data;
    const mask=new Uint8Array(points.length/2*3);
    for(let i=0;i<points.length;i+=2){
        const prev=Math.max(i-8,0), next=Math.min(i+8,points.length-2);
        const dx=points[next]-points[prev], dy=points[next+1]-points[prev+1];
        const k=75/(Math.hypot(dx,dy)||1);
        for(let side=-1;side<=1;side++){
            const x=Math.floor(120+.1*(points[i]-side*k*dy));
            const y=Math.floor(105+.1*(points[i+1]+side*k*dx));
            const index=4*(x+y*w);
            if(pixels[index+3]>165) mask[3*i/2+side+1]=Math.round(pixels[index]/40);
        }
    }
    return mask;
}
