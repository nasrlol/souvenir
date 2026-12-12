// A tilted view along the GPX route. Map and trail coordinates are local metres,
// so the geometry stays in the same frame at every bearing and zoom level.
import {mapData,loadIcons,stationIcons} from "./atlas.js";
const names = ["Ellezelles", "Flobecq", "Ogy", "Lessines"];
const min = Math.min, max = Math.max;
const clamp = (n, a, b) => min(b,max(a,n));
const tau = 2*Math.PI;
const pin = new Path2D("M0 0C-5 -7-16 -14-16 -24A16 16 0 1 1 16 -24C16 -14 5 -7 0 0Z");
const train = new Path2D("M-8 -8Q-8 -12 0 -12Q8 -12 8 -8V4Q8 7 5 7H-5Q-8 7-8 4Z M-5 7L-9 12M5 7L9 12M-6 10H6");
const station = new Path2D("M-10 -25L0 -33L10 -25L7 -25V-18H-7V-25Z");
const north = new Path2D("M0 -12L5 3L0 0L-5 3Z");
let atlas;

function plants(woods) {
    // Woodland only. The spacing of these symbols is illustrative.
    const points = [];
    const test = document.createElement("canvas").getContext("2d");
    for (const xy of woods) {
        const path = new Path2D();
        let x0=Infinity, x1=-Infinity, y0=Infinity, y1=-Infinity;
        for (let i=0; i<xy.length; i+=2) {
            path.lineTo(xy[i],xy[i+1]);
            x0=min(x0,xy[i]); x1=max(x1,xy[i]);
            y0=min(y0,xy[i+1]); y1=max(y1,xy[i+1]);
        }
        for (let y=y0; y<y1; y+=100) {
            for (let x=x0; x<x1; x+=110) {
                const px=x+32*Math.sin(y+2*x), py=y+32*Math.cos(x+2*y);
                if (test.isPointInPath(path,px,py)) points.push(px,py);
            }
        }
    }
    return points;
}

// A projected feature can cover several thousand pixels even when all of
// it lies past one edge of the screen. Test its bounds before building paths.
const polygons = [["fields","#d0df86","#bed57c"],["wood","#50aa79","#66bd81"],["urban","#dec59e","#efdbbb"]];
const roads = [
    ["rivers","#41aed2","#abe4ce",8],["paths","#e6efb0",null,1.3],
    ["streets","#fffae2","#afc394",2.5],["lanes","#f4efc6","#93c58a",4],["roads","#ffefbf","#bbba85",8]
];
function bounds(xy) {
    let left=Infinity,top=Infinity,right=-Infinity,bottom=-Infinity;
    for(let i=0;i<xy.length;i+=2) {
        left=min(left,xy[i]); right=max(right,xy[i]);
        top=min(top,xy[i+1]); bottom=max(bottom,xy[i+1]);
    }
    return {xy,x:(left+right)*.5,y:(top+bottom)*.5,rx:(right-left)*.5,ry:(bottom-top)*.5};
}
function load() {
    return atlas ??= Promise.all([mapData(),loadIcons()])
        .then(([data]) => {
            const result = {trees:plants(data.wood)};
            for (const [key] of [...polygons,...roads]) result[key]=data[key].map(bounds);
            return result;
        })
        .catch(() => { atlas = null; });
}

function disc(c,x,y,r,color) {
    c.fillStyle=color;
    c.beginPath(); c.arc(x,y,r,0,tau); c.fill();
}

function stroke(c,color,width) {
    c.strokeStyle=color;
    c.lineWidth=width;
    c.stroke();
}

function gradient(c,y0,y1,...colors) {
    const grad=c.createLinearGradient(0,y0,0,y1);
    colors.forEach((v,i)=>grad.addColorStop(i/(colors.length-1),v));
    return grad;
}

function compass(c,x,y,bearing) {
    c.save(); c.translate(x,y);
    disc(c,0,2,18,"#223a3740");
    disc(c,0,0,18,"#fff9eaea");
    c.rotate(bearing);
    c.fillStyle="#b93b23"; c.fill(north);
    c.rotate(Math.PI);
    c.fillStyle="#26434b"; c.fill(north);
    c.restore();
}

function puck(c,x,y,angle) {
    c.save(); c.translate(x,y);
    // Vellum-coloured edge, enamel face and brass wheels.
    disc(c,0,4,23,"#13374c5c");
    disc(c,0,0,23,"#fffbee");
    disc(c,0,0,20,"#122e3e");
    c.save(); c.rotate(angle);
    c.fillStyle="#fa653f"; c.strokeStyle="white"; c.lineWidth=1.6;
    c.beginPath(); c.moveTo(-7,-21); c.lineTo(0,-32); c.lineTo(7,-21); c.closePath();
    c.fill(); c.stroke(); c.restore();
    c.fillStyle="#fdefca"; c.fill(train);
    c.lineWidth=1.6; c.strokeStyle="#fdefca"; c.stroke(train);
    c.fillStyle="#1c505a"; c.fillRect(-6,-7,12,6);
    c.fillStyle="#fdefca"; c.fillRect(-.7,-8,1.4,8);
    disc(c,-4,3,1.7,"#d97449"); disc(c,4,3,1.7,"#d97449");
    c.restore();
}

export function createExplore(canvas, track, stations, sample, onSelect) {
    const c=canvas.getContext("2d",{alpha:false});
    const stops=Array.from(stations, d => sample(d));
    const end=track.at(-1)[2];
    let w,h,ratio,zoom=1,orbit=0,at=0,direction=1,layers,disposed=false;
    let ox,oy,fx,fy,scale,focus,horizon,tilt,near,edgeWidth;
    const targets=[];
    const touches=new Map();
    const events=new AbortController();
    const options={signal:events.signal};
    const touchAction=canvas.style.touchAction;
    canvas.style.touchAction="none";

    // Camera-space depth combines a perspective taper with a near clip plane.
    function depth(x,y) { return (x-ox)*fx+(y-oy)*fy; }
    function right(x,y) { return (y-oy)*fx-(x-ox)*fy; }
    function screen(x,y) {
        const r=focus/(focus+depth(x,y));
        return [w/2 + right(x,y)*r*scale, horizon + tilt*r, r];
    }

    // Clip each segment before perspective division. This preserves polygon
    // fill continuity when an area spans the camera origin.
    function line(xy,polygon) {
        let x=0,y=0,z=0,started=false;
        for (let i=0;i<xy.length;i+=2) {
            const nx=xy[i],ny=xy[i+1],nz=depth(nx,ny);
            if(i && (z<near)!==(nz<near)){
                const f=(near-z)/(nz-z);
                const px=w/2+right(x+f*(nx-x),y+f*(ny-y))*scale*focus/(focus+near);
                if(!started || (z<near && !polygon)) c.moveTo(px,h+32);
                else c.lineTo(px,h+32);
                started=true;
            }
            if(nz>=near) {
                const r=focus/(focus+nz);
                const px=w/2+right(nx,ny)*scale*r;
                const py=horizon + tilt*r;
                if(!started) c.moveTo(px,py);
                else c.lineTo(px,py);
                started=true;
            }
            x=nx; y=ny; z=nz;
        }
    }

    function features(group,filled) {
        const ax=Math.abs(fx), ay=Math.abs(fy);
        c.beginPath();
        for(const entry of group) {
            const far=depth(entry.x,entry.y)+ax*entry.rx+ay*entry.ry;
            if(far<near) continue;
            const side=Math.abs(right(entry.x,entry.y))-ay*entry.rx-ax*entry.ry;
            if(side>edgeWidth*(focus+far)) continue;
            line(entry.xy,filled);
        }
    }

    function paintLayers() {
        c.fillStyle=gradient(c,horizon,h,"#80c9a2","#a4da8c","#b3de8b");
        c.fillRect(0,0,w,h);
        if (!layers) return;
        for(const [key,color,edge] of polygons){
            features(layers[key],true);
            c.fillStyle=color; c.fill("evenodd");
            stroke(c,edge,2);
        }
        // A 250 m grid, projected on the ground like the route.
        c.beginPath();
        for(let x=-6000; x<=18000; x+=250) line([x,-10000,x,10000],false);
        for(let y=-10000; y<=10000; y+=250) line([-6000,y,18000,y],false);
        stroke(c,"#f1ffee45",.75);
        // Keep road casings distinct from the white-edged railway.
        for(const [key,color,edge,width] of roads) {
            features(layers[key],false);
            if (edge) stroke(c,edge,width+2);
            stroke(c,color,width);
        }
        for(let i=0;i<layers.trees.length;i+=2){
            const [x,y,r]=screen(layers.trees[i],layers.trees[i+1]);
            if (r<.2 || x< -20 || x>w+20 || y>h+20) continue;
            const size=clamp(r*zoom*6,1.5,12);
            disc(c,x+size*.5,y,size,"#1d6e5a80");
            disc(c,x,y-size*.5,size,i%4?"#267e68":"#309969");
            disc(c,x-size*.24,y-size*.9,size*.69,"#6bbc71");
        }
    }

    function paintTrack(ring) {
        c.save();
        c.beginPath();
        line(ring,false);
        c.lineCap="butt";
        for (const [color,size] of [["#34917939",37],["#2b8a7580",25],["#fffef0",19],["#216569",13],["#d7edb5",7]]) stroke(c,color,size);
        c.setLineDash([2.5,6]); stroke(c,"#216569",13);
        c.restore();
    }

    // Symbols point to the exact trail position. Displace a flag horizontally
    // when it would cover the traveller's marker.
    function beacon(x,y,index,current) {
        const name = names[index];
        const metres=Math.abs(stations[index]-at);
        const french = document.documentElement.lang === "fr";
        const km = metres >= 1000 ? (metres/1000).toFixed(1).replace(".", french ? "," : ".") + " km"
                                   : Math.round(metres/10)*10 + " m";
        const badge = metres > 100 ? km : "";
        c.save();
        const nearPuck=Math.hypot(x-w/2,y-horizon-tilt)<64;
        const scale=current?1.12:.9;
        const tx=clamp(nearPuck?w/2+85:x,60,w-60);
        const ty=clamp(y-(nearPuck?53:28),67+scale*(badge?54:42),h-110);
        if (tx>w-95 && ty<150 && !nearPuck) { c.restore(); return; }
        if(targets.some(t=>Math.abs(t.x-tx)<110&&Math.abs(t.y-ty)<68)) { c.restore(); return; }
        targets.push({x:tx,y:ty,index});
        if(!nearPuck){
            disc(c,x,y,9,"#fff7d9"); disc(c,x,y,6,"#d65b34");
        }
        c.beginPath(); c.moveTo(x,y); c.lineTo(tx,ty+18);
        stroke(c,"#fff8df",4); stroke(c,"#d36744",2);
        c.translate(tx,ty); c.scale(scale,scale);
        const icon=stationIcons[index];
        if (icon) {
            c.fillStyle="#173a383a";
            c.beginPath(); c.ellipse(0,18,42,10,0,0,tau); c.fill();
            c.drawImage(icon,-51,-25,102,58);
        } else {
            c.translate(0,26);
            c.fillStyle="#99372a"; c.lineWidth=2.1; c.strokeStyle="#fffef0";
            c.fill(pin); c.stroke(pin);
            disc(c,0,-24,13,"#cb5934");
            c.fillStyle="#fffcdf";
            c.fill(station);
            c.fillStyle="#b34324"; c.fillRect(-2,-24,4,6);
            disc(c,0,-27,1.6,"#b34324");
            c.translate(0,-26);
        }
        c.font="700 13px Inter,system-ui"; c.textAlign="center";
        const width=c.measureText(name).width+21;
        c.fillStyle="#163745";c.beginPath();c.roundRect(-width/2,badge?-54:-42,width,badge?35:23,11);c.fill();
        stroke(c,"#ffffed",1.3);
        c.fillStyle="#fffbeb"; c.fillText(name,0,badge?-39:-26);
        if (badge) {
            c.font="700 11px Inter,system-ui"; c.fillStyle="#f1c984"; c.fillText(badge,0,-26);
        }
        c.restore();
    }

    const route = new Float32Array(track.length*2);
    for(let i=0;i<track.length;i++){
        route[i*2]=track[i][0];route[i*2+1]=track[i][1];
    }
    function draw(distance=at,sign=direction) {
        at=distance; direction=sign;
        if(!w||!h||disposed)return;
        [ox,oy]=sample(at);
        const facing=at===end?-1:at===0?1:sign;
        const a=sample(max(0,at-1550)), b=sample(min(end,at+1550));
        const heading=Math.atan2(b[1]-a[1],b[0]-a[0])+orbit;
        fx=Math.cos(heading)*facing; fy=Math.sin(heading)*facing;
        horizon=h*.075; tilt=h*.56;
        scale=h*.00042*zoom;
        focus=tilt/(scale*.78);
        near=focus*(tilt/(h+32-horizon)-1);
        edgeWidth=(w*.5+16)/(scale*focus);

        c.setTransform(ratio,0,0,ratio,0,0);
        c.lineCap=c.lineJoin="round";
        paintLayers();
        paintTrack(route);
        c.fillStyle=gradient(c,0,h*.48,"#89cfe4","#b5e5e9","#f6f7d180","#fafbc500");
        c.fillRect(0,0,w,h*.48);
        const shade=c.createRadialGradient(w/2,h*.45,w*.22,w/2,h*.45,Math.hypot(w,h)*.6);
        shade.addColorStop(0,"#fff4c100"); shade.addColorStop(1,"#13555049");
        c.fillStyle=shade; c.fillRect(0,0,w,h);
        const x=w/2, y=horizon+tilt;
        c.beginPath(); c.ellipse(x,y,69,47,0,0,tau);
        c.fillStyle="#addcf349";c.fill();
        stroke(c,"#f4fcfcc0",2);
        c.beginPath(); c.ellipse(x,y,49,33,0,0,tau);
        stroke(c,"#ffffff65",1.2);
        targets.length=0;
        const nearest=stations.reduce((j,d,i)=>Math.abs(d-at)<Math.abs(stations[j]-at)?i:j,0);
        for(let offset=0;offset<stations.length;offset++){
            const i=(nearest+offset)%stations.length;
            const [px,py,r]=screen(...stops[i]);
            if(r>0 && py>76 && py<h-70 && px>4 && px<w-4) beacon(px,py,i,i===nearest);
        }
        const [u,v]=sample(clamp(at+facing*130,0,end));
        puck(c,x,y,Math.atan2(right(u,v),depth(u,v)));
        compass(c,w-27,89,Math.atan2(-fx,-fy));
        if(layers){
            c.font="11px Inter,system-ui";
            c.fillStyle="#21433f"; c.textAlign="right";
            c.fillText("© OpenStreetMap contributors · ODbL",w-10,h-6);
        }
    }
    function resize(){
        w=canvas.clientWidth;h=canvas.clientHeight;
        ratio=min(2,window.devicePixelRatio || 1,Math.sqrt(400000/(w*h)));
        canvas.width=Math.round(w*ratio);canvas.height=Math.round(h*ratio);
        draw();
    }
    let pinch, start, dragged, requested;
    function requestDraw() {
        if (!requested) requested=requestAnimationFrame(()=>{
            requested=0;
            draw();
        });
    }
    function recenter() {
        orbit=0; zoom=1; draw();
    }
    function magnify(ratio) {
        zoom=clamp(zoom*ratio,.6,3);requestDraw();
    }
    function span() {
        const [a,b]=touches.values();
        return Math.hypot(a.x-b.x,a.y-b.y);
    }
    canvas.addEventListener("wheel",e=>{
        e.preventDefault();magnify(Math.exp(-e.deltaY*.0015));
    },{...options,passive:false});
    canvas.addEventListener("pointerdown",e=>{
        canvas.setPointerCapture(e.pointerId);
        touches.set(e.pointerId,{x:e.clientX,y:e.clientY});
        start=touches.size===1?{x:e.clientX,y:e.clientY,angle:orbit}:null;
        dragged=false;
        if(touches.size===2)pinch=span();
    },options);
    canvas.addEventListener("pointermove",e=>{
        if(!touches.has(e.pointerId))return;
        touches.set(e.pointerId,{x:e.clientX,y:e.clientY});
        if(touches.size===2){
            const distance=span();
            if(pinch>0 && distance>0)magnify(distance/pinch);
            pinch=distance;
        } else if (start && (dragged || Math.abs(e.clientX-start.x)>10)) {
            // Orbit around the traveller. Never alter the underlying GPS fix.
            dragged=true;
            orbit=start.angle+(start.x-e.clientX)*Math.PI/w;
            requestDraw();
        }
    },options);
    canvas.addEventListener("pointerup",e=>{
        touches.delete(e.pointerId);
        if (!start || dragged || Math.hypot(e.clientX-start.x,e.clientY-start.y)>10) return;
        const rect=canvas.getBoundingClientRect();
        const x=e.clientX-rect.left,y=e.clientY-rect.top;
        const target=targets.find(t=>Math.abs(x-t.x)<59 && y>t.y-61 && y<t.y+38);
        if(Math.hypot(x-w+27,y-89)<24) recenter();
        else if(target)onSelect(target.index);
        start=null;
    },options);
    canvas.addEventListener("pointercancel",e=>{touches.delete(e.pointerId);start=null;},options);
    load().then(data=>{layers=data;draw();});
    resize();
    return {resize,draw,recenter,dispose(){
        disposed=true;
        cancelAnimationFrame(requested);
        events.abort();
        canvas.style.touchAction=touchAction;
    }};
}
