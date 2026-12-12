// A miniature tank engine inspired by the double buffers, lamp and chimney
// on the Flobecq postcard. Local axes point forwards, across the rails and up.
const tau = Math.PI * 2;
const width = 112, height = 108, density = 2;
const longitudinal = .125, radial = .09;

function model(platform = false) {
    const points = [], faces = [];
    let linkage = 0;
    function vertex(x, y, z) {
        const index = points.length / 4;
        points.push(x, y, z, linkage);
        return index;
    }
    function packed(colour, light = 1) {
        // At the platform WebGL lights the surface normals in world space.
        if (platform) light = 1;
        const shade = n => Math.min(255, Math.round((n & 255) * light));
        return 0xff000000 | shade(colour) << 16 | shade(colour >> 8) << 8 | shade(colour >> 16);
    }
    function quad(a, b, c, d, colour, light = 1) {
        const pixel = packed(colour,light);
        faces.push(a, b, c, pixel, a, c, d, pixel);
    }
    function block(x, y, z, length, breadth, h, colour) {
        const a = vertex(x, y, z), u = x + length, v = y + breadth;
        vertex(u,y,z); vertex(u,v,z); vertex(x,v,z);
        vertex(x,y,z+h); vertex(u,y,z+h); vertex(u,v,z+h); vertex(x,v,z+h);
        for (let i=0; i<4; i++) {
            const j = (i+1) % 4;
            quad(a+i, a+j, a+j+4, a+i+4, colour, i%2 ? .77 : .96);
        }
        quad(a+4,a+5,a+6,a+7,colour,1.24);
    }
    // Sweep a circular profile along one axis. The first and last radii may differ.
    function drum(axis, x, y, z, length, r, colour, end = colour, r2 = r, segments = 16) {
        const start = points.length/4;
        const reverse = (length < 0) !== (axis === 'y');
        const cap = packed(end);
        for (let i=0; i<segments; i++) {
            const theta = tau*i/segments, a = Math.cos(theta), b = Math.sin(theta);
            for (const t of [0,1]) {
                const radius = t ? r2 : r, delta = t * length;
                if (axis === 'x') vertex(x+delta,y+radius*a,z+radius*b);
                if (axis === 'y') vertex(x+radius*a*(platform ? radial/longitudinal : 1),y+delta,z+radius*b);
                if (axis === 'z') vertex(x+radius*a,y+radius*b,z+delta);
            }
        }
        for (let i=0; i<segments; i++) {
            const a = start+2*i, b = start+2*((i+1)%segments);
            const theta = tau*(i+.5)/segments;
            const key = Math.sin(theta - (axis === 'z' ? 1 : .22));
            const shade = .86+.37*key+.6*Math.pow(Math.max(0,key),18);
            const u=reverse ? b : a, v=reverse ? a : b;
            quad(u,v,v+1,u+1,colour,shade);
            if (i>0 && i<segments-1)
                faces.push(start,v,u,cap, start+1,u+1,v+1,cap);
        }
    }
    const iron=0x202c32, coal=0x10191d, enamel=0x175c46, gold=0xe6a448;
    const red=0xc23a22, steel=0x778588, cream=0xffe6a3;
    block(-44,-6,6,88,12,6,coal);
    block(-45,-15,12,90,30,2,iron);
    block(-45,-15.1,12,90,30.2,.95,red);

    // Two leading axles, two coupled axles and one trailing axle. Positions
    // match the joint intervals in rail-sound.js at .125 m per model unit.
    const drivers=[-20.8,.8], driverRadius=platform ? 10 : 7.2;
    for (const side of [-1,1]) {
        block(44*side-1,-15,6,2,30,7,red);
        for (const y of [-10,10]) {
            drum('x',45*side,y,9,side*3,1.6,iron,steel);
            drum('x',48*side,y,9,side*1.6,3.3,steel,iron);
        }
        // Bring the wheels onto the railheads when scaled up from the map.
        const axle = platform ? 7 : 10;
        for (const x of [-39.2,...drivers,20.4,36]) {
            const r = drivers.includes(x) ? driverRadius : 5;
            drum('y',x,side*axle,r,side*3,r,iron,steel);
            drum('y',x,side*(axle+3),r,side*.6,r-1,red,red);
            drum('y',x,side*(axle+3.6),r,side*.3,r-2.2,coal,coal);
            drum('y',x,side*(axle+4),r,side*.5,2,gold,gold);
        }
        // Quartered crank pins and coupling rods on the two driven axles.
        linkage = side;
        block(drivers[0],side*(axle+5)-.55,driverRadius-1,drivers[1]-drivers[0],1.1,2,0xdedbc6);
        for (const x of drivers) drum('y',x,side*(axle+5),driverRadius,side*1.5,1.8,gold,cream,1.8,8);
        linkage = 0;
    }
    // Cab, coal bunker and raised roof vent.
    block(-44,-13,14,9,26,10,enamel);
    block(-43,-12,24,7,24,1,coal);
    block(-35,-14,14,20,28,21,enamel);
    for(const side of [-1,1]) {
        block(-33,side*14-.4,24,16,.8,10,gold);
        for(const x of [-32,-24.5]) block(x,side*14.5-.3,25,6.6,.6,8,0x26373e);
        for(const x of [-35.6,-14.5]) {
            drum('x',x,side*8,29,1,4.2,gold);
            drum('x',x-.15,side*8,29,1.3,3.2,coal);
        }
    }
    block(-38,-16,35,26,32,1,gold);
    block(-38,-16,36,26,32,2,iron);
    block(-36,-12,38,22,24,1,0x364951);
    block(-31,-7,39,12,14,1.6,iron);

    // Riveted boiler, side tanks and smokebox.
    drum('x',-15,0,22,41,10,enamel);
    for (const x of [-9,3,17]) drum('x',x,0,22,1.4,10.25,gold);
    for(const side of [-1,1]) {
        block(-15,side*10.4-3.6,14,37,7.2,11,enamel);
        block(-15,side*10.4-3.7,24,37,7.4,1,gold);
        block(-15,side*14-.25,16,37,.5,1.25,red);
        block(-3,side*14-.5,18,11,1,4,gold);
        drum('z',14,side*11,25,1.3,2.4,iron);
    }
    drum('x',26,0,22,12,10.4,iron);
    drum('x',38,0,22,1.5,9,steel,coal);
    drum('x',39.5,0,22,1.5,2,gold);
    drum('x',37,0,32,3,3.3,gold,cream);
    drum('z',-1,0,31,5,4.5,gold,gold,4);
    drum('z',-1,0,36,1.6,4,gold,cream,2.5);
    drum('z',31,0,31,3,6,iron,iron,4.2);
    drum('z',31,0,34,10,4.2,coal,iron,5.2);
    drum('z',31,0,44,2,6.5,gold);
    drum('z',31,0,46,2,5.5,iron,coal);
    // Reserve small fittings for the eye-level view, beyond marker resolution.
    if (platform) {
        drum('x',40,0,32,.6,2.55,iron,iron);
        drum('x',40.6,0,32,.3,2.13,steel,0xffedb6);
        drum('x',39.5,0,22,.55,7.75,steel,iron);
        drum('x',40.1,0,22,1.55,1.3,steel,gold);
        block(41,-.36,18.3,.5,.72,7.4,steel);
        block(41,-3.7,21.64,.5,7.4,.72,steel);
        for (let i=0; i<12; ++i) {
            const angle=tau*i/12;
            drum('x',39.5,8.35*Math.cos(angle),22+8.35*Math.sin(angle),.45,.32,iron,steel,.32,6);
        }
        block(45,-2,7,1.2,4,4,iron);
        block(46,-.44,4.2,1.5,.88,5.4,steel);
        block(46,-.44,4.2,3.8,.88,.84,steel);
        for (const side of [-1,1]) {
            drum('x',45,side*10,9,1,2.35,coal,iron);
            block(45.2,side*6-.23,4.8,1,.46,4.6,iron);
            block(44.6,side*6-1.6,4.7,3,3.2,.36,steel);
            for (const x of [25,31,37,43]) drum('z',x,side*13,14,5.4,.24,steel);
            drum('x',24.7,side*13,19.4,18.6,.24,steel);
            block(39.8,4.15,21.5+side*3,.6,4.6,1,coal);
            for (const x of [-30,-19]) drum('z',x,side*14.9,14,11,.2,gold);
        }
    }
    return { points: new Float32Array(points), faces: new Uint32Array(faces) };
}

// Put the map's engine into the station's single static batch. X follows
// the platform, Y is vertical and Z runs across the rails in this scene.
export function platformEngine(mesh, direction, track) {
    const {points, faces} = model(true);
    const vertices = [];
    for (let i=0; i<points.length; i+=4) {
        const link = points[i+3];
        const x = points[i]*longitudinal + (link > 0 ? 4*radial : 0);
        const height = points[i+2] + (link < 0 ? 4 : 0);
        vertices.push([direction*(x-11.84), height*radial-.05, track-direction*points[i+1]*radial]);
    }
    const colors = new Map();
    for (let i=0; i<faces.length; i+=4) {
        const pixel = faces[i+3];
        if (!colors.has(pixel)) colors.set(pixel, [(pixel&255)/255, (pixel>>8&255)/255, (pixel>>16&255)/255]);
        mesh.triangle(vertices[faces[i]], vertices[faces[i+1]], vertices[faces[i+2]], colors.get(pixel), false);
    }
}

// Rasterize only the small marker. A depth buffer resolves overlapping rods,
// tank sides and boiler bands from every angle without sorting or face flicker.
function createMarker() {
    const { points, faces } = model();
    const sprite = document.createElement('canvas');
    const w = sprite.width = width*density, h = sprite.height = height*density;
    const ctx = sprite.getContext('2d');
    const image = ctx.createImageData(w,h);
    const pixels = new Uint32Array(image.data.buffer);
    const depth = new Float32Array(w*h), projected = new Float32Array(points.length);
    let lastYaw, lastRoll;

    function render(yaw, roll) {
        if (yaw === lastYaw && roll === lastRoll) return sprite;
        lastYaw=yaw; lastRoll=roll;
        // Correct for the foreshortening of the ground plane so the axles
        // follow the on-screen track tangent even on diagonal segments.
        const tilt = .56, lift = Math.sqrt(1-tilt*tilt);
        const heading = Math.atan2(Math.sin(yaw), tilt*Math.cos(yaw));
        const cs = Math.cos(heading), sn = Math.sin(heading);
        const dx = 4*Math.cos(roll/8), dz = 4*Math.sin(roll/8);
        for (let i=0; i<points.length; i+=4) {
            const pin = points[i+3];
            const x = points[i]+(pin>0 ? dx : pin<0 ? -dz : 0), y = points[i+1];
            const z = points[i+2]+(pin>0 ? dz : pin<0 ? dx : 0);
            const far = x*sn+y*cs;
            projected[i] = w/2+density*(x*cs-y*sn);
            projected[i+1] = h-33*density+density*(far*tilt-z*lift);
            projected[i+2] = far*lift+z*tilt;
        }
        pixels.fill(0);
        depth.fill(-Infinity);
        for(let i=0; i<faces.length; i+=4) {
            const a=faces[i]*4,b=faces[i+1]*4,c=faces[i+2]*4;
            const x=projected[a],y=projected[a+1],z=projected[a+2];
            const u=projected[b]-x,v=projected[b+1]-y;
            const p=projected[c]-x,q=projected[c+1]-y;
            const det=u*q-v*p;
            if (det<.001) continue; // Edge-on or facing away from the viewer.
            const x0=Math.ceil(x+Math.min(0,u,p)), x1=x+Math.max(0,u,p);
            const y0=Math.ceil(y+Math.min(0,v,q)), y1=y+Math.max(0,v,q);
            const dz1=projected[b+2]-z, dz2=projected[c+2]-z;
            const inv=1/det;
            for(let j=y0;j<=y1;j++) {
                let s=(x0-x)*q-(j-y)*p,t=(j-y)*u-(x0-x)*v;
                for(let k=x0;k<=x1;k++,s+=q,t-=v) {
                    if(s<0 || t<0 || s+t>det) continue;
                    const d=z+(s*dz1+t*dz2)*inv, o=j*w+k;
                    if (d>=depth[o]) { depth[o]=d; pixels[o]=faces[i+3]; }
                }
            }
        }
        ctx.putImageData(image,0,0);
        return sprite;
    }
    return render;
}

let marker;
export function locomotive(ctx,yaw,roll) {
    marker ??= createMarker();
    ctx.save();
    ctx.fillStyle = '#372f2359';
    ctx.beginPath();
    ctx.ellipse(2,3,46*Math.hypot(Math.cos(yaw),.56*Math.sin(yaw)),12,yaw,0,tau);
    ctx.fill();
    // Subpixel changes of the pins need no new raster. Keep translation
    // smooth at browser frame rate even if the bearing is unchanged.
    const heading = Math.round(yaw*80)/80;
    const travel = Math.round(roll*1.25)/1.25;
    ctx.drawImage(marker(heading,travel),-width/2,33-height,width,height);
    ctx.restore();
}
