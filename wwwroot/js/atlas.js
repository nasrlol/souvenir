// Modern OSM features from the Geofabrik extracts in Drift (ODbL 1.0).
// The downloadable local subset includes attribution, source revision and units.
// Coordinates share the GPX parser's local equirectangular projection in metres.
let loading, layers, regional;
export const stationIcons = [];
let loadingIcons;

// Compact isometric views of the same meshes as the station viewer. Lessines
// has a trail-end marker because the ride stops north of the railway station.
export function loadIcons() {
    return loadingIcons ??= Promise.all(["ellezelles","flobecq","ogy"].map(async (name,i) => {
        const icon = new Image();
        icon.src = new URL("../train/"+name+".webp",import.meta.url);
        try { await icon.decode(); stationIcons[i] = icon; }
        catch { /* Leave the pin and text available without imagery. */ }
    }));
}

async function layerFile(name) {
    const response = await fetch(new URL("../trails/"+name+".json", import.meta.url));
    if (!response.ok) throw Error(response.statusText);
    return response.json();
}

// Both map projections share one parse of the local metre coordinates.
export function mapData() {
    return regional ??= Promise.all([
        layerFile("pays-des-collines"),
        layerFile("local-streets").catch(() => ({streets:[],paths:[]}))
    ]).then(([data,local]) => ({...data, streets:local.streets, paths:local.paths}))
        .catch(error => { regional = undefined; throw error; });
}

function path(lines) {
    const p = new Path2D();
    for (const xy of lines) {
        p.moveTo(xy[0], xy[1]);
        for (let i=2; i<xy.length; i+=2) p.lineTo(xy[i], xy[i+1]);
    }
    return p;
}

export async function preloadAtlas() {
    return loading ??= Promise.all([mapData(),loadIcons()])
        .then(([data]) => {
            layers = { towns: data.towns };
            for (const key of ["fields", "wood", "urban", "rivers", "roads", "lanes", "streets"])
                layers[key] = path(data[key]);
        })
        .catch(error => {
            loading = undefined;
            console.warn("Local map unavailable, using the trail only.", error);
        });
}

function stroke(c, shape, color, width) {
    c.strokeStyle = color;
    c.lineWidth = width;
    c.stroke(shape);
}

function circle(c, x, y, r, color) {
    c.fillStyle = color;
    c.beginPath();
    c.arc(x, y, r, 0, 2*Math.PI);
    c.fill();
}

function compass(c, w, h, angle, scale) {
    const x = w-33, y = 97;
    c.save();
    c.textAlign = "center";
    c.font = "bold 12px Georgia";
    c.fillStyle = "#26463c";
    c.fillText("N", x+Math.sin(angle)*24, y-Math.cos(angle)*24+4);
    c.translate(x,y);
    c.rotate(angle);
    c.fillStyle = "#a5442c";
    c.fill(new Path2D("M0 -16L5 2L0 0L-5 2Z"));
    c.fillStyle = "#26463c";
    c.fill(new Path2D("M0 16L5 2L0 0L-5 2Z"));
    c.restore();

    const metres = scale > .026 ? 1000 : 2000;
    c.save();
    c.translate(13, h-40);
    c.font = "bold 11px Georgia";
    c.fillStyle = "#294e43";
    c.fillText(metres/1000+" km", 0,-4);
    c.fillRect(0,0,metres*scale,2);
    c.fillRect(0,-2,1.5,6);
    c.fillRect(metres*scale,-2,1.5,6);
    c.restore();
}

function towns(c, screen, w, h, occupied) {
    c.font = "italic 13px Georgia";
    c.lineWidth = 3;
    c.strokeStyle = "#fff6df";
    for (const [name,lon,lat] of layers.towns) {
        const [x,y] = screen([(lon-3.6745)*70600,(50.745-lat)*111200]);
        const width = c.measureText(name).width;
        const left = x+width+12<w ? x+6 : x-width-6;
        if (x<5 || x>w-5 || y<78 || y>h-60 || left<4 ||
            occupied.some(([a,b,r,t]) => left+width>a-r && left<a+r && Math.abs(y-b)<t+9))
            continue;
        circle(c,x,y,2.4,"#655343");
        c.strokeText(name,left,y+4);
        c.fillStyle = "#59483a";
        c.fillText(name,left,y+4);
        occupied.push([left+width/2,y,width/2+6,10]);
    }
}

export function drawLand(c,w,h,a,b,tx,ty,scale) {
    c.fillStyle = "#eee6c9";
    c.fillRect(0,0,w,h);
    c.lineJoin = c.lineCap = "round";
    if (layers) {
        c.save();
        c.transform(a,b,-b,a,tx,ty);
        for (const [key,color] of [["fields","#e8d89e"],["urban","#dcbda0"],["wood","#9fbc88"]]) {
            c.fillStyle = color;
            c.fill(layers[key],"evenodd");
        }
        stroke(c,layers.rivers,"#77acb4",3/scale);
        stroke(c,layers.streets,"#fff9e6",.8/scale);
        stroke(c,layers.lanes,"#bfaf8e",2.4/scale);
        stroke(c,layers.roads,"#be9767",3.9/scale);
        stroke(c,layers.lanes,"#fffbef",1.5/scale);
        stroke(c,layers.roads,"#fbd99a",2.6/scale);
        c.restore();
    }
}

// Render to the cached map only when its viewport changes. Rotate the whole
// projection rather than stretching one axis on a tall phone.
export function drawAtlas(c, w, h, track, stations, labels) {
    const first = track[0], last = track.at(-1);
    const dx = last[0]-first[0], dy = last[1]-first[1];
    const innerW = Math.max(50,w-94), innerH = Math.max(50,h-180);
    const angle = Math.atan2(innerH,innerW)-Math.atan2(dy,dx);
    const scale = Math.hypot(innerW,innerH)/Math.hypot(dx,dy);
    const a = scale*Math.cos(angle), b = scale*Math.sin(angle);
    const tx = (w-innerW)/2-(a*first[0]-b*first[1]);
    const ty = 99-(b*first[0]+a*first[1]);
    const screen = ([x,y]) => [tx+a*x-b*y, ty+b*x+a*y];
    screen.scale = scale;

    c.save();
    drawLand(c,w,h,a,b,tx,ty,scale);

    const route = new Path2D();
    for (const point of track) route.lineTo(...screen(point));
    const occupied = [[w-33,97,30,30]];
    let i=0;
    stations.forEach((distance,j) => {
        while (i+2<track.length && track[i+1][2]<distance) i++;
        const p=track[i], q=track[i+1];
        const f=Math.max(0, Math.min(1, (distance-p[2])/(q[2]-p[2])));
        const [x,y]=screen([p[0]+f*(q[0]-p[0]), p[1]+f*(q[1]-p[1])]);
        const side = j===0 || j===2 ? 1 : -1;
        const left=Math.max(51, Math.min(w-51, x+side*81));
        const shift = j===0 ? -9 : j===3 ? 9 : j===2 && h<415 ? -46 : 0;
        const top=Math.max(89, Math.min(h-70, y+shift));
        labels[j].dataset.index=j;
        labels[j].style.left=left+"px";
        labels[j].style.top=top+"px";
        occupied.push([left,top,50,21],[x,y,20,20]);
        c.strokeStyle="#855036";
        c.lineWidth=1.5;
        c.beginPath();
        c.moveTo(x,y);
        c.lineTo(left,top);
        c.stroke();
        circle(c,x,y,10,"#fff9e7");
        const icon=stationIcons[j];
        if (icon) {
            const width=h<400?68:83;
            const px=left+side*(w<350?5:13);
            const py=top<145?top+15:top-15-width*17/30;
            c.drawImage(icon,Math.max(3,Math.min(w-width-3,px-width/2)),py,width,width*17/30);
        }
    });
    stroke(c,route,"#fffae9",10);
    stroke(c,route,"#231f20",6);
    c.setLineDash([4,3]);
    stroke(c,route,"#fcf2ce",2.5);
    c.setLineDash([]);
    for(let i=2;i<occupied.length;i+=2){
        const [x,y]=occupied[i];
        circle(c,x,y,8,"#e42127");
        circle(c,x,y,4,"#fff9e7");
    }

    compass(c,w,h,angle,scale);
    if(layers) {
        towns(c,screen,w,h,occupied);
        c.font="11px system-ui";
        c.fillStyle="#23473e";
        c.textAlign="right";
        c.fillText("© OpenStreetMap contributors · ODbL",w-10,h-34);
    }
    c.restore();
    return screen;
}
