import { Mesh } from "./mesh.js";
import { grounds } from "./grounds.js";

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
    const size = 1536;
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

export async function station(canvas, slug, signal) {
    const module = await stations[slug]();
    if (signal.aborted) return;
    const gl = canvas.getContext("webgl2", { alpha:true, antialias:true, powerPreference:"low-power" });
    if (!gl) throw new Error("WebGL 2 unavailable");
    const data = scenery(module[slug], slug);
    const count = data.length / 9;
    const buffer = upload(gl,data);
    const depth = sunlight(gl,count);
    const program = programFor(gl,false);
    const uniforms = Object.fromEntries(["eye","right","up","back","lens"].map(
        name => [name,gl.getUniformLocation(program,name)]));

    let yaw, elevation, scale;
    function reset() {
        yaw = slug === "ogy" ? .69 : -.48;
        elevation = .22;
        scale = 1;
    }
    reset();
    return {
        reset,
        move(dx,dy) {
            yaw -= dx*.009;
            elevation = Math.min(1.34, Math.max(-.065, elevation+dy*.007));
        },
        zoom(factor) { scale = Math.max(.69,Math.min(3.2,scale*factor)); },
        side() { yaw += Math.PI; },
        draw() {
            const aspect = canvas.width / canvas.height;
            const sin = Math.sin(yaw), cos = Math.cos(yaw);
            const c = Math.cos(elevation), s = Math.sin(elevation);
            const lens = Math.max(1.54, aspect * 1.91) * scale;
            const d = 30;
            gl.viewport(0,0,canvas.width,canvas.height);
            gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
            gl.uniform3f(uniforms.eye,d*c*sin,4.0+d*s,-1.7+d*c*cos);
            gl.uniform3f(uniforms.back,c*sin,s,c*cos);
            gl.uniform3f(uniforms.right,cos,0,-sin);
            gl.uniform3f(uniforms.up,-sin*s,c,-cos*s);
            gl.uniform2f(uniforms.lens,lens/aspect,lens);
            gl.drawArrays(gl.TRIANGLES,0,count);
        },
        dispose() {
            gl.deleteBuffer(buffer);
            gl.deleteTexture(depth);
            gl.deleteProgram(program);
            gl.getExtension("WEBGL_lose_context")?.loseContext();
        }
    };
}
