// Posed Blender meshes in metres. Move the saluting hand with the visor.
export const stationNarrators = new WeakMap();
// File, mouth centre and roll, then eye midpoint and yaw, from the four
// different posed meshes in gaston_meshy.blend.
const poses = {
    ellezelles:["guide", [.051,1.425,.104,.316], [.021,1.537,.078,0]],
    flobecq:["guide-pointing", [-.038,1.444,.038,.223], [-.067,1.548,.003,.46]],
    ogy:["guide-remembering", [.052,1.436,.099,.288], [.014,1.538,.065,.32]],
    lessines:["guide-watch", [.037,1.404,.053,-.32], [.066,1.503,.048,.42]]
};
const vertex = `#version 300 es
layout(location=0) in vec3 point;
layout(location=1) in vec3 normal;
layout(location=2) in vec2 uv;
uniform vec4 pose; // seconds, spoken syllable, landing compression, close-up
uniform vec4 lips, gaze;
uniform vec3 eye, right, up, back;
uniform vec2 lens;
uniform float heading;
uniform bool placed;
out vec2 tex;
out vec3 face;
mat2 turn(float a) { float c=cos(a), s=sin(a); return mat2(c,s,-s,c); }
void main() {
    float time=pose.x, talk=pose.y;
    vec3 p=point, n=normal;
    // Work in the tilted plane of the face for the lower lip and eyelids.
    vec3 local=p-lips.xyz;
    local.xz=turn(gaze.w)*local.xz;
    vec2 mouth=turn(-lips.w)*local.xy;
    float front=1.-smoothstep(.017,.045,abs(local.z));
    float jaw=front*(1.-smoothstep(.013,.052,abs(mouth.x))) *
        (1.-smoothstep(-.006,.004,mouth.y))*smoothstep(-.079,-.027,mouth.y);
    p.xy += turn(lips.w)*vec2(0.,-.012)*talk*jaw;
    float blink=1.-smoothstep(.0,.105,abs(mod(time+.33*sin(time*.8),3.7)-2.5));
    local=p-gaze.xyz;
    local.xz=turn(gaze.w)*local.xz;
    vec2 eyes=turn(-lips.w)*local.xy;
    float lid=1.-smoothstep(.012,.030,length(vec3(abs(eyes.x)-.044,eyes.y,local.z)));
    p.xy-=turn(lips.w)*vec2(0.,lid*blink*eyes.y*.92);
    float head=smoothstep(1.27,1.425,p.y);
    mat2 look=turn((.08*sin(time*1.12)+.045*sin(time*.63))*head);
    mat2 nod=turn((.022*sin(time*3.1)+.052*talk)*head);
    p.xz=look*(p.xz-vec2(.044,-.035))+vec2(.044,-.035);
    p.yz=nod*(p.yz-vec2(1.34,-.03))+vec2(1.34,-.03);
    n.xz=look*n.xz;
    n.yz=nod*n.yz;
    // Gentle weight shift at the hips and a slight bend of the knees on landing.
    float weight=smoothstep(.14,1.28,p.y);
    p.x+=weight*.016*sin(time*1.86);
    p.y+=weight*(.007*sin(time*2.7)-pose.z*.085);
    p.z+=pose.z*.078*(1.-smoothstep(.0,.42,abs(p.y-.52)));
    p.z+=.021*sin(time*2.45)*smoothstep(.17,.24,p.x)*(1.-smoothstep(.65,1.26,p.y));
    tex=uv;
    face=n;
    if (placed) {
        p.xz=turn(-heading)*p.xz;
        face.xz=turn(-heading)*face.xz;
        p+=vec3(0.,0.,2.8)-eye;
        float depth=-dot(back,p);
        gl_Position=vec4(vec2(dot(p,right),dot(p,up))*lens,depth*1.00334-1.00167,depth);
        return;
    }
    float zoom=1.+pose.w*.68;
    p.xz=turn(-heading)*p.xz;
    face.xz=turn(-heading)*face.xz;
    float z=3.45-p.z;
    vec2 screen=vec2((p.x-.012)*1.47,p.y-.875);
    screen.y-=pose.w*.34;
    gl_Position=vec4(screen*zoom*3.45, z*1.4-4.8, z);
}`;

const fragment = `#version 300 es
precision highp float;
uniform sampler2D uniformColor;
in vec2 tex;
in vec3 face;
out vec4 outColor;
void main() {
    vec3 n=normalize(face);
    vec3 albedo=texture(uniformColor,tex).rgb;
    float sun=max(0.,dot(n,normalize(vec3(-.62,.92,.72))));
    float rim=max(0.,dot(n,normalize(vec3(.64,.39,-.8))));
    vec3 light=vec3(.83,.84,.89)+sun*vec3(.33,.295,.22);
    outColor=vec4(albedo*light+vec3(.24,.18,.097)*rim*rim,1.);
}`;

async function asset(name, signal) {
    const r=await fetch(new URL("../../gaston/"+name,import.meta.url),{signal});
    if (!r.ok) throw new Error("Cannot load conductor "+name);
    return name.endsWith(".bin") ? r.arrayBuffer() : r.blob();
}

export async function conductor(gl, signal, slug) {
    const [name, lips, gaze]=poses[slug];
    const [data, color] = await Promise.all([asset(name+".bin",signal),asset("guide.webp",signal)]);
    const [count, indices] = new Uint32Array(data,0,2);
    if (count > 65536 || data.byteLength !== 8 + count*32 + indices*2) throw new Error("Invalid conductor mesh");
    const image=await createImageBitmap(color);
    if (signal.aborted) { image.close(); return; }
    const texture=gl.createTexture();
    gl.activeTexture(gl.TEXTURE0);
    gl.bindTexture(gl.TEXTURE_2D,texture);
    gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,gl.RGBA,gl.UNSIGNED_BYTE,image);
    image.close();
    gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR_MIPMAP_LINEAR);
    gl.generateMipmap(gl.TEXTURE_2D);
    const program=gl.createProgram();
    for (const [type, code] of [[gl.VERTEX_SHADER,vertex],[gl.FRAGMENT_SHADER,fragment]]) {
        const shader=gl.createShader(type);
        gl.shaderSource(shader,code);
        gl.compileShader(shader);
        gl.attachShader(program,shader);
        gl.deleteShader(shader);
    }
    gl.linkProgram(program);
    if (!gl.getProgramParameter(program,gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(program));
    const pose=gl.getUniformLocation(program,"pose");
    const heading=gl.getUniformLocation(program,"heading");
    const placed=gl.getUniformLocation(program,"placed");
    const camera=Object.fromEntries(["eye","right","up","back","lens"].map(k=>[k,gl.getUniformLocation(program,k)]));
    const vao=gl.createVertexArray();
    gl.bindVertexArray(vao);
    const vertices=gl.createBuffer(), triangles=gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER,vertices);
    gl.bufferData(gl.ARRAY_BUFFER,new Uint8Array(data,8,count*32),gl.STATIC_DRAW);
    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER,triangles);
    gl.bufferData(gl.ELEMENT_ARRAY_BUFFER,new Uint16Array(data,8+count*32,indices),gl.STATIC_DRAW);
    gl.useProgram(program);
    gl.uniform4fv(gl.getUniformLocation(program,"lips"),lips);
    gl.uniform4fv(gl.getUniformLocation(program,"gaze"),gaze);
    gl.enable(gl.DEPTH_TEST);
    gl.enable(gl.CULL_FACE);
    for(let i=0;i<3;i++) {
        gl.enableVertexAttribArray(i);
        gl.vertexAttribPointer(i,i===2?2:3,gl.FLOAT,false,32,i*12);
    }
    return {
        gaze,
        draw(time, level, landing, zoom, angle=0, setCamera) {
            gl.useProgram(program);
            gl.bindVertexArray(vao);
            gl.bindTexture(gl.TEXTURE_2D,texture);
            gl.uniform1i(placed,setCamera ? 1 : 0);
            if (setCamera) setCamera(camera);
            else {
                gl.viewport(0,0,gl.drawingBufferWidth,gl.drawingBufferHeight);
                gl.clear(gl.COLOR_BUFFER_BIT|gl.DEPTH_BUFFER_BIT);
            }
            gl.uniform1f(heading,angle);
            gl.uniform4f(pose,time,level,landing,zoom);
            gl.drawElements(gl.TRIANGLES,indices,gl.UNSIGNED_SHORT,0);
        },
        dispose() {
            gl.deleteVertexArray(vao);
            gl.deleteBuffer(vertices);
            gl.deleteBuffer(triangles);
            gl.deleteTexture(texture);
            gl.deleteProgram(program);
        }
    };
}
