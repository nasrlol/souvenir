// Landscape is generated once at viewport size. Trees and buildings are separate
// transparent sprites so an entire passing village needs no per-frame path work.
function oval(c, color, x, y, rx, ry) {
    c.fillStyle = color;
    c.beginPath();
    c.ellipse(x, y, rx, ry, 0, 0, Math.PI * 2);
    c.fill();
}

function poly(c, color, ...xy) {
    c.fillStyle = color;
    c.beginPath();
    for (let i = 0; i < xy.length; i += 2) c.lineTo(xy[i], xy[i + 1]);
    c.closePath();
    c.fill();
}

function rect(c, color, ...bounds) {
    c.fillStyle = color;
    c.fillRect(...bounds);
}

function wash(c, top, bottom, ...colors) {
    const g = c.createLinearGradient(0, top, 0, bottom);
    colors.forEach((color, i) => g.addColorStop(i / (colors.length - 1), color));
    return g;
}

export function backdrop(c, w, h) {
    const horizon = 0.34 * h;
    c.save();
    rect(c, wash(c, 0, horizon, '#75bbd9', '#bde7ee', '#fff2cd'), 0, 0, w, horizon + 1);

    const r = Math.min(w, h) * .047;
    const sun = c.createRadialGradient(w*.74, h*.155, r, w*.74, h*.155, r*4);
    sun.addColorStop(0, '#fff3b3af');
    sun.addColorStop(1, '#fff3b300');
    oval(c, sun, w*.74, h*.155, r*4, r*4);
    oval(c, '#fffbdd', w*.74, h*.155, r, r);

    for (const [px, py, scale] of [[.14,.135,1.12], [.43,.195,.53], [.96,.19,1], [.63,.235,.45]]) {
        const x = w*px, y = h*py, s = r*scale;
        oval(c, '#fffaf0', x, y, 3*s, .46*s);
        oval(c, '#fffaf0', x-.7*s, y-.54*s, 1.15*s, 1.03*s);
        oval(c, '#fffaf0', x+.62*s, y-.43*s, .86*s, .72*s);
        oval(c, '#e1f1ef', x-.24*s, y+.22*s, 2.43*s, .29*s);
    }

    // Different ridgelines meet in a shallow valley around the vanishing point.
    c.translate(0, horizon);
    c.scale(w / 500, h / 800);
    function hill(color, y, ...curve) {
        c.fillStyle = color;
        c.beginPath();
        c.moveTo(0, y);
        for (let i=0; i<curve.length; i+=6) c.bezierCurveTo(...curve.slice(i,i+6));
        c.lineTo(500, 3);
        c.lineTo(0, 3);
        c.fill();
    }
    hill('#87b8ac', -63, 81,-95, 155,-24, 242,-43, 369,-81, 410,-45, 500,-70);
    hill('#79a68e', -47, 105,-80, 182,-12, 286,-31, 384,-50, 447,-79, 500,-51);
    hill('#b0c578', -44, 90,-53, 201,-24, 264,-21, 357,-16, 423,-62, 500,-47);
    hill('#d3d781', -23, 80,-45, 168,-19, 255,-12, 348,-14, 458,-48, 500,-36);
    // Distant church spire and village.
    rect(c, '#d6c5a1', 372,-41, 12,24);
    poly(c, '#527676', 370,-41, 378,-66, 386,-41);
    rect(c, '#64877c', 377,-37, 2,6);
    for (let i=0;i<10;i++) {
        const x=332+i*10, y=-17-i*.95+Math.sin(i*7)*2;
        rect(c, '#e7d9b2', x,y-6, 12,9);
        poly(c, i%2 ? '#a67455' : '#697c70', x-1,y-6, x+3,y-11, x+10,y-11, x+14,y-6);
    }
    for (let i=0; i<107; i++) {
        const x=i*5, y=-6-18*Math.cos(x/78)**2;
        oval(c, '#689566', x, y, 6, 4+3*Math.sin(i*4));
    }
    hill('#a7c768', -22, 111,-8, 201,-3, 250,-4, 346,-5, 455,-29, 500,-23);
    rect(c, wash(c, 0,528,'#a7c768','#93b95d','#719755'), 0,0,500,529);
    c.restore();
}

function paintTree(c, v) {
    const [dark, mid, light, tip] = [
        ['#336754','#4d8850','#85af4b','#bad764'],
        ['#305e53','#3b7856','#6e9a47','#a1bd50'],
        ['#51683e','#839441','#c1b741','#f0d260'],
        ['#245d54','#39806a','#66a55d','#a2c362']
    ][v];
    oval(c, '#385a394d', -6, -1, 41, 6);
    poly(c, '#654b35', -5,0, -2,-46, 2,-46, 6,0);
    poly(c, '#a4814b', 1,-36, 2,-36, 6,0, 2,0);
    poly(c, '#654b35', -1,-13, -22,-40, 0,-23, 19,-46, 2,-13);
    const narrow = v % 2;
    if (narrow) c.scale(.55, 1);
    const base = narrow ? -16 : -25;
    oval(c, dark, 0,-56, 35, 56+base);
    for (const [x,y,a,b] of [[-21,-48,22,22],[10,-43,22,19],[24,-55,19,19],[-14,-69,23,21],[14,-70,24,21],[0,-80,21,20]]) {
        const row = narrow ? y + (y+100)*.115 : y;
        oval(c, dark, x, row, a, b);
        oval(c, mid, x+2,row-3, a-2,b-3);
        oval(c, light, x+6,row-8, a*.68,b*.58);
        oval(c, tip, x+9,row-12, a*.37,b*.29);
    }
}

function paintHouse(c, v) {
    const wall = ['#d18157','#f7deaa','#cc744b','#fff1ce'][v];
    const side = ['#a45941','#c7aa7b','#9e5441','#d4b992'][v];
    const roof = v % 2 ? '#b54f34' : '#475462';
    const trim = '#fff0cc', glass = '#305261';
    oval(c, '#34592f52', -7, -2, 91, 8);
    rect(c, side, -70,-58, 89,58);
    rect(c, wall, 19,-58, 53,58);
    poly(c,wall, 19,-58, 45,-91, 72,-58);
    rect(c, '#77665c', -70,-6,142,6);
    rect(c, side, -70,-56,89,6);
    rect(c, wall, -45,-99,12,30);
    rect(c, side, -45,-99,7,30);
    rect(c, '#734534', -47,-100,16,4);
    poly(c, roof, -77,-56, -49,-93, 46,-93, 17,-56);
    for(let i=1;i<6;i++) {
        const x=-49-i*4.6;
        rect(c,'#ffffff25',x,-93+i*6,92,1);
    }
    poly(c,'#533f37',-77,-56,17,-56,45,-93,78,-56,73,-56,45,-86,19,-52,-77,-52);
    oval(c,trim,45,-67,7,7);
    oval(c,glass,45,-67,5,5);
    rect(c,trim,44,-72,2,10);
    rect(c,trim,40,-68,10,2);
    for(const x of [-60,-31,-2,31,53]) {
        for(const y of [-47,-23]) {
            if(x===-31 && y===-23) continue;
            rect(c,trim,x-2,y-2,15,18);
            rect(c,glass,x,y,11,14);
            rect(c,trim,x+5,y,1,14);
            rect(c,trim,x,y+5,11,1);
            rect(c,trim,x-3,y+15,17,2);
        }
    }
    rect(c,trim,-34,-26,20,26);
    rect(c,'#235b53',-32,-24,16,24);
    rect(c,'#346d58',-30,-22,12,8);
    rect(c,'#f3c467',-20,-11,2,2);

    for(const x of [-69,-59,57,67,75]) {
        oval(c,'#427041',x,-4,9,7);
        oval(c,'#8eac45',x+2,-7,7,5);
        oval(c,'#ffb25d',x+4,-8,2,2);
    }
}

// One atlas, four variants each. Quantized source resolution bounds GPU memory.
const cell = 384, height = 216;
let atlas;
function makeAtlas() {
    atlas = typeof OffscreenCanvas !== 'undefined' ? new OffscreenCanvas(1,1) : document.createElement('canvas');
    atlas.width = cell*2;
    atlas.height = height*4;
    const c = atlas.getContext('2d');
    for (let i=0;i<4;i++) {
        c.setTransform(2,0,0,2,cell/2,i*height+202);
        paintTree(c,i);
        c.setTransform(i&2 ? -2 : 2,0,0,2,cell*1.5,i*height+202);
        paintHouse(c,i);
    }
}

export function tree(ctx, x, y, size, variant) {
    if (size < 1 || x < -size*.5 || x > ctx.canvas.width+size*.5) return;
    if (!atlas) makeAtlas();
    ctx.drawImage(atlas, 92, (variant&3)*height, 200, height,
        x-size*.5, y-size*1.01, size, size*1.08);
}

export function house(ctx, x, y, size, variant) {
    if (size < 1 || x < -size || x > ctx.canvas.width+size) return;
    if (!atlas) makeAtlas();
    ctx.drawImage(atlas, cell, (variant&3)*height, cell, height,
        x-size*.96, y-size*1.01, size*1.92, size*1.08);
}
