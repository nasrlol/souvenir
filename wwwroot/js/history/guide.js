import { gestures } from "./gestures.js";
import { vertex, fragment } from "./guide-shaders.js";

export const stationNarrators = new WeakMap();

// File, mouth centre and roll, then eye midpoint and yaw, from the four
// different posed meshes in gaston_meshy.blend.
const poses = {
    ellezelles:["guide", [.041,1.428,.107,.316], [.021,1.535,.079,0]],
    flobecq:["guide-pointing", [-.032,1.444,.035,.223], [-.066,1.548,.003,.46]],
    ogy:["guide-remembering", [.050,1.434,.098,.288], [.014,1.538,.065,.32]],
    lessines:["guide-watch", [.033,1.401,.050,-.32], [.066,1.503,.048,.42]]
};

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
    for (const [type, code] of [[gl.VERTEX_SHADER,vertex(slug)],[gl.FRAGMENT_SHADER,fragment]]) {
        const shader=gl.createShader(type);
        gl.shaderSource(shader,code);
        gl.compileShader(shader);
        gl.attachShader(program,shader);
        gl.deleteShader(shader);
    }
    gl.linkProgram(program);
    if (!gl.getProgramParameter(program,gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(program));
    const perform=gestures(slug);
    const motion=gl.getUniformLocation(program,"motion[0]");
    const zoom=gl.getUniformLocation(program,"zoom");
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
        draw(voice, pose, angle=0, setCamera) {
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
            gl.uniform4fv(motion,perform(voice,pose.weight,pose.bend,pose.flight));
            gl.uniform1f(zoom,pose.zoom);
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
