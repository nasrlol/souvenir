// Unit shapes use six floats per vertex. Reuse their flat normals and winding
// when baking all the station details into one unindexed WebGL triangle batch.
function quad(out, normal, a, b, c, d) {
    for (const p of [a, b, c, a, c, d]) out.push(...p, ...normal);
}

const cube = [];
const a = [-.5,-.5,-.5], b = [.5,-.5,-.5], c = [.5,.5,-.5], d = [-.5,.5,-.5];
const e = [-.5,-.5, .5], f = [.5,-.5, .5], g = [.5,.5, .5], h = [-.5,.5, .5];
quad(cube, [0,0,1], e,f,g,h);
const face = cube.slice();
quad(cube, [0,0,-1], b,a,d,c);
quad(cube, [1,0,0], f,b,c,g);
quad(cube, [-1,0,0], a,e,h,d);
quad(cube, [0,1,0], h,g,c,d);
quad(cube, [0,-1,0], a,b,f,e);

const drums = new Map();
function drum(sides) {
    if (drums.has(sides)) return drums.get(sides);
    const out = [], step = 2 * Math.PI / sides;
    let low = [1,0,-.5], high = [1,0,.5];
    for (let i=1; i<=sides; ++i) {
        const angle = (i % sides) * step;
        const x = Math.cos(angle), y = Math.sin(angle);
        const nextLow = [x,y,-.5], nextHigh = [x,y,.5];
        const mid = (i - .5) * step;
        quad(out, [Math.cos(mid),Math.sin(mid),0], low,nextLow,nextHigh,high);
        out.push(0,0,.5, 0,0,1, ...high,0,0,1, ...nextHigh,0,0,1);
        out.push(0,0,-.5, 0,0,-1, ...nextLow,0,0,-1, ...low,0,0,-1);
        low = nextLow;
        high = nextHigh;
    }
    drums.set(sides, out);
    return out;
}

const palette = new Map();
function rgb(hex) {
    if (palette.has(hex)) return palette.get(hex);
    let code = hex.slice(1);
    if (code.length === 3) code = code.replace(/./g, "$&$&");
    const n = parseInt(code, 16);
    const color = [(n >> 16 & 255) / 255, (n >> 8 & 255) / 255, (n & 255) / 255];
    palette.set(hex, color);
    return color;
}

// Each row contains five bits, most significant bit on the left.
const letters = {
    A:[14,17,17,31,17,17,17], B:[30,17,17,30,17,17,30], C:[14,17,16,16,16,17,14],
    D:[30,17,17,17,17,17,30], E:[31,16,16,30,16,16,31], F:[31,16,16,30,16,16,16],
    G:[14,17,16,23,17,17,14], H:[17,17,17,31,17,17,17], I:[14,4,4,4,4,4,14],
    J:[7,2,2,2,2,18,12], K:[17,18,20,24,20,18,17], L:[16,16,16,16,16,16,31],
    M:[17,27,21,21,17,17,17], N:[17,25,25,21,19,19,17], O:[14,17,17,17,17,17,14],
    P:[30,17,17,30,16,16,16], Q:[14,17,17,17,21,18,13], R:[30,17,17,30,20,18,17],
    S:[15,16,16,14,1,1,30], T:[31,4,4,4,4,4,4], U:[17,17,17,17,17,17,14],
    V:[17,17,17,17,17,10,4], W:[17,17,17,21,21,21,10], X:[17,17,10,4,10,17,17],
    Y:[17,17,10,4,4,4,4], Z:[31,1,2,4,8,16,31], "-":[0,0,0,31,0,0,0],
    0:[14,17,19,21,25,17,14], 1:[4,12,4,4,4,4,14], 2:[14,17,1,2,4,8,31],
    3:[30,1,1,14,1,1,30], 4:[2,6,10,18,31,2,2], 5:[31,16,16,30,1,1,30],
    6:[14,16,16,30,17,17,14], 7:[31,1,2,4,8,8,8], 8:[14,17,17,14,17,17,14],
    9:[14,17,17,15,1,1,14]
};

export class Mesh {
    #data = new Float32Array(9 * 4096);
    #length = 0;

    vertices() {
        return this.#data.subarray(0, this.#length);
    }

    #vertex(x,y,z,nx,ny,nz,color) {
        const i = this.#length;
        if (i === this.#data.length) {
            const larger = new Float32Array(i * 2);
            larger.set(this.#data);
            this.#data = larger;
        }
        const out = this.#data;
        out[i] = x; out[i+1] = y; out[i+2] = z;
        out[i+3] = nx; out[i+4] = ny; out[i+5] = nz;
        out[i+6] = color[0]; out[i+7] = color[1]; out[i+8] = color[2];
        this.#length = i+9;
    }

    #shape(shape,x,y,z,w,h,d,color,rz,rx,ry) {
        // Right-handed rotations in Z, X, Y order. The scale preserves the
        // face normals because the drum has equal radii and box faces are axial.
        const cz = Math.cos(rz), sz = Math.sin(rz);
        const cx = Math.cos(rx), sx = Math.sin(rx);
        const cy = Math.cos(ry), sy = Math.sin(ry);
        const xx = cy*cz+sy*sx*sz, xy = sy*sx*cz-cy*sz, xz = sy*cx;
        const yx = cx*sz, yy = cx*cz, yz = -sx;
        const zx = cy*sx*sz-sy*cz, zy = cy*sx*cz+sy*sz, zz = cy*cx;
        for (let i=0; i<shape.length; i+=6) {
            const u = shape[i]*w, v = shape[i+1]*h, t = shape[i+2]*d;
            const nx = shape[i+3], ny = shape[i+4], nz = shape[i+5];
            this.#vertex(
                x + xx*u + xy*v + xz*t, y + yx*u + yy*v + yz*t, z + zx*u + zy*v + zz*t,
                xx*nx + xy*ny + xz*nz, yx*nx + yy*ny + yz*nz, zx*nx + zy*ny + zz*nz, color);
        }
    }

    box(x,y,z,width,height,depth,hex,rz=0,rx=0,ry=0) {
        this.#shape(cube,x,y,z,width,height,depth,rgb(hex),rz,rx,ry);
    }

    cylinder(x,y,z,radius,height,hex,axis="y",sides=12) {
        this.#shape(drum(sides),x,y,z,radius,radius,height,rgb(hex),0,
            axis === "y" ? -Math.PI/2 : 0, axis === "x" ? Math.PI/2 : 0);
    }

    triangle(a,b,c,tint,bothSides = true) {
        const ux=b[0]-a[0], uy=b[1]-a[1], uz=b[2]-a[2];
        const vx=c[0]-a[0], vy=c[1]-a[1], vz=c[2]-a[2];
        const x=uy*vz-uz*vy, y=uz*vx-ux*vz, z=ux*vy-uy*vx;
        const length = Math.hypot(x,y,z);
        if (!length) return;
        const nx=x/length, ny=y/length, nz=z/length, color=typeof tint === "string" ? rgb(tint) : tint;
        for (const p of [a,b,c]) this.#vertex(p[0],p[1],p[2],nx,ny,nz,color);
        if (bothSides) for (const p of [a,c,b]) this.#vertex(p[0],p[1],p[2],-nx,-ny,-nz,color);
    }

    sign(x,y,z,width,height,text,ry=0) {
        const sin = Math.sin(ry), cos = Math.cos(ry);
        const depth = height*.07, lift = height*.014;
        this.box(x-sin*depth/2,y,z-cos*depth/2,width,height,depth,"#133555",0,0,ry);
        const ivory = rgb("#fff6d8");
        const rect = (u,v,w,h) => this.#shape(face,
            x + cos*u + sin*lift, y+v, z - sin*u + cos*lift, w,h,0,ivory,0,0,ry);
        const rim = height*.032, borderW = width-height*.115, borderH = height*.885;
        for (const side of [-1,1]) {
            rect(0,side*(borderH-rim)/2,borderW,rim);
            rect(side*(borderW-rim)/2,0,rim,borderH-2*rim);
        }

        // Extend equal rows and neighbouring lit pixels into single quads.
        const label = text.toUpperCase().normalize("NFD").replace(/\p{M}/gu, "");
        const cols = label.length*6-1;
        const dx = Math.min(height*.105, (width-height*.38)/cols), dy = height*.092;
        for (let i=0; i<label.length; ++i) {
            const glyph = letters[label[i]];
            if (!glyph) continue;
            for (let row=0; row<7;) {
                const bits = glyph[row];
                let end = row+1;
                while (glyph[end] === bits) ++end;
                for (let k=0; k<5; ++k) {
                    if (!(bits & (16>>k))) continue;
                    const first = k;
                    while (k<4 && (bits & (8>>k))) ++k;
                    rect((i*6 + (first+k+1-cols)/2)*dx, (7-row-end)*dy/2,
                        (k-first+1)*dx, (end-row)*dy);
                }
                row = end;
            }
        }
    }
}
