import { Mesh } from "./mesh.js";
import { grounds } from "./grounds.js";
import { conductor } from "./guide.js";
import { ease } from "./gestures.js";

const stations = {
    ellezelles: () => import("./ellezelles.js"),
    flobecq: () => import("./flobecq.js"),
    ogy: () => import("./ogy.js")
};

// A single static vertex buffer serves the orbit camera and a one-time sun pass.
// The orthographic sunlight projection uses the same basis as the shaded pass.
const vertex = `#version 300 es
layout(location=0) in vec3 position;
layout(location=1) in vec3 normal;
layout(location=2) in vec3 color;
out vec3 world, face, tint, light;
uniform bool fromSun;
uniform vec3 eye, right, up, back;
uniform vec2 lens;
const vec3 sun = normalize(vec3(-.62, 1., .57));
void main() {
    vec3 side = normalize(cross(vec3(0,1,0),sun));
    vec3 top = cross(sun,side);
    light = vec3(dot(position,side), dot(position,top), -dot(position,sun)) / vec3(32.,32.,62.);
    world = position;
    face = normal;
    tint = color;
    if (fromSun) gl_Position = vec4(light, 1.);
    else {
        vec3 p = position - eye;
        float z = -dot(back,p);
        gl_Position = vec4(vec2(dot(p,right),dot(p,up))*lens, z*1.00334-1.00167, z);
    }
}`;

const fragment = `#version 300 es
precision highp float;
precision highp sampler2DShadow;
in vec3 world, face, tint, light;
uniform sampler2DShadow shadows;
uniform bool conductorPresent;
uniform vec3 eye;
out vec4 pixel;
const vec3 sun = normalize(vec3(-.62, 1., .57));
void main() {
    float exposure = max(0., dot(face,sun));
    float lit = 1.;
    if (exposure > 0. && max(abs(light.x),abs(light.y))<.998) {
        vec3 uv = light*.5+.5;
        uv.z -= .00023 + .00052*(1.-exposure);
        lit = texture(shadows,uv);
    }
    vec3 ambient = vec3(.70,.74,.83) * (.93 + .07*face.y);
    vec3 warm = vec3(.56,.49,.35)*exposure*lit;
    vec3 rgb = tint*(ambient+warm);
    if(conductorPresent && abs(world.y)<.03) {
        vec2 d=(world.xz-vec2(.025,2.8))*vec2(1.7,2.8);
        rgb*=.62+.38*smoothstep(.03,1.,dot(d,d));
    }
    // Fine mineral grain to break up large expanses of paving and plaster.
    vec3 p = fract(floor(world*22.)*.1031);
    p += dot(p,p.yzx+33.33);
    rgb *= .963 + .074*fract((p.x+p.y)*p.z);
    float d = length(eye-world);
    float haze = smoothstep(26.,141.,d)*.86;
    pixel = vec4(mix(rgb,vec3(.959,.907,.764),haze),1.);
}`;

function programFor(gl, depth) {
    const program = gl.createProgram();
    function attach(type, src) {
        const shader = gl.createShader(type);
        gl.shaderSource(shader,src);
        gl.compileShader(shader);
        gl.attachShader(program,shader);
        gl.deleteShader(shader);
    }
    attach(gl.VERTEX_SHADER,vertex);
    attach(gl.FRAGMENT_SHADER,depth ? "#version 300 es\nvoid main(){}" : fragment);
    gl.linkProgram(program);
    if (!gl.getProgramParameter(program,gl.LINK_STATUS)) {
        const error = gl.getProgramInfoLog(program);
        gl.deleteProgram(program);
        throw new Error(error);
    }
    gl.useProgram(program);
    gl.uniform1i(gl.getUniformLocation(program, "fromSun"), depth ? 1 : 0);
    return program;
}

function upload(gl, data) {
    const buffer = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER,buffer);
    gl.bufferData(gl.ARRAY_BUFFER,data,gl.STATIC_DRAW);
    for (let i=0; i<3; i++) {
        gl.enableVertexAttribArray(i);
        gl.vertexAttribPointer(i,3,gl.FLOAT,false,36,i*12);
    }
    gl.enable(gl.DEPTH_TEST);
    gl.enable(gl.CULL_FACE);
    gl.clearColor(0,0,0,0);
    return buffer;
}

function sunlight(gl, count) {
    const sky = programFor(gl,true);
    const depth = gl.createTexture();
    const fb = gl.createFramebuffer();
    const size = Math.min(1536, gl.getParameter(gl.MAX_TEXTURE_SIZE));
    gl.bindTexture(gl.TEXTURE_2D,depth);
    gl.texStorage2D(gl.TEXTURE_2D,1,gl.DEPTH_COMPONENT16,size,size);
    for (const wrap of [gl.TEXTURE_WRAP_S,gl.TEXTURE_WRAP_T])
        gl.texParameteri(gl.TEXTURE_2D,wrap,gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MAG_FILTER,gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_COMPARE_MODE,gl.COMPARE_REF_TO_TEXTURE);
    gl.bindFramebuffer(gl.FRAMEBUFFER,fb);
    gl.framebufferTexture2D(gl.FRAMEBUFFER,gl.DEPTH_ATTACHMENT,gl.TEXTURE_2D,depth,0);
    gl.drawBuffers([gl.NONE]);
    gl.readBuffer(gl.NONE);
    gl.viewport(0,0,size,size);
    gl.clear(gl.DEPTH_BUFFER_BIT);
    gl.drawArrays(gl.TRIANGLES,0,count);
    gl.bindFramebuffer(gl.FRAMEBUFFER,null);
    gl.deleteFramebuffer(fb);
    gl.deleteProgram(sky);
    return depth;
}

function scenery(build, slug) {
    const mesh = new Mesh();
    build(mesh);
    grounds(mesh,slug);
    return mesh.vertices();
}

export async function station(canvas, slug, signal, withGuide = false) {
    const module = await stations[slug]();
    if (signal.aborted) return;
    const gl = canvas.getContext("webgl2", { alpha:true, antialias:true, powerPreference:"low-power" });
    if (!gl) throw new Error("WebGL 2 unavailable");
    const data = scenery(module[slug], slug);
    const count = data.length / 9;
    const buffer = upload(gl,data);
    const depth = sunlight(gl,count);
    const program = programFor(gl,false);
    const uniforms = Object.fromEntries(["eye","right","up","back","lens","conductorPresent"].map(
        name => [name,gl.getUniformLocation(program,name)]));

    // Keep scenery and conductor in separate vertex arrays. Both draw through
    // the same camera and depth buffer, so columns correctly hide the figure.
    let actor;
    if (withGuide) {
        try { actor = await conductor(gl,signal,slug); }
        catch (error) { if (!signal.aborted) console.warn("Station without conductor",error); }
    }
    const heading=slug==="ogy" ? 1.18 : -1.18;
    const [gx, gy, gz] = actor?.gaze ?? [0,1.54,0];
    const eyeX = gx*Math.cos(heading)+gz*Math.sin(heading);
    const eyeZ = gz*Math.cos(heading)-gx*Math.sin(heading);
    const pose={zoom:0,weight:0,bend:0,flight:0};
    let yaw, elevation, scale, subject = "station", speech, sample, release=0;
    function reset() {
        yaw = subject === "eyes" ? heading+Math.PI : subject === "guide" ? heading :
            slug === "ogy" ? .69 : -.48;
        elevation = subject === "eyes" ? -.03 : subject === "guide" ? .11 : .22;
        scale = 1;
    }
    function focus(next) {
        subject=next;
        reset();
    }
    reset();
    return {
        reset, focus, hasGuide:!!actor,
        speak(readVoice) {
            speech=readVoice;
            release=performance.now();
            return speech || !sample ? 0 : release+320;
        },
        move(dx,dy) {
            yaw -= dx*.009;
            const min=subject==="station"?-.065:subject==="eyes"?-1.24:-.32;
            elevation = Math.min(1.34, Math.max(min, elevation+dy*.007));
        },
        zoom(factor) { scale = Math.max(.69,Math.min(3.2,scale*factor)); },
        side() { yaw += Math.PI; },
        draw(platform = false) {
            const aspect = canvas.width / canvas.height;
            const close = platform === true;
            const guide=subject==="guide"||close, eyes=subject==="eyes";
            const angle = close ? heading : yaw;
            const tilt = close ? .11 : elevation;
            const sin = Math.sin(angle), cos = Math.cos(angle);
            const c = Math.cos(tilt), s = Math.sin(tilt);
            const lens = (guide ? Math.min(1.8,aspect*3.1) : eyes ? Math.min(1.22,aspect*2.15) : Math.max(1.54, aspect * 1.91))*scale;
            const d = guide ? 2 : eyes ? 0 : 30;
            // Zoom towards the face, keeping cap and eyes inside the frame.
            const zoom = Math.max(0,1-1/scale);
            const centerY = guide ? .875 + .85*zoom : eyes ? gy : 4;
            const shift = eyes ? 1 : guide ? Math.min(1,zoom*1.65) : 0;
            const centerZ = guide || eyes ? 2.8+eyeZ*shift : -1.7;
            function camera(u) {
                gl.uniform3f(u.eye,eyeX*shift+d*c*sin,centerY+d*s,centerZ+d*c*cos);
                gl.uniform3f(u.back,c*sin,s,c*cos);
                gl.uniform3f(u.right,cos,0,-sin);
                gl.uniform3f(u.up,-sin*s,c,-cos*s);
                gl.uniform2f(u.lens,lens/aspect,lens);
            }
            gl.viewport(0,0,canvas.width,canvas.height);
            gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
            gl.useProgram(program);
            gl.bindVertexArray(null);
            gl.bindTexture(gl.TEXTURE_2D,depth);
            gl.uniform1i(uniforms.conductorPresent,actor ? 1 : 0);
            camera(uniforms);
            gl.drawArrays(gl.TRIANGLES,0,count);
            if (actor && !eyes) {
                if (speech) sample=speech();
                pose.weight=speech ? 1 : 1-ease(0,320,performance.now()-release);
                if (!pose.weight) sample=null;
                actor.draw(sample,pose,heading,camera);
            }
        },
        dispose(releaseContext = true) {
            actor?.dispose();
            gl.deleteBuffer(buffer);
            gl.deleteTexture(depth);
            gl.deleteProgram(program);
            if (releaseContext) gl.getExtension("WEBGL_lose_context")?.loseContext();
        }
    };
}
