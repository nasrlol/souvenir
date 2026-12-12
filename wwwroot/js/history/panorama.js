// A camera ray is pitched up, then rotated around the vertical axis. Yaw is
// just a horizontal offset in the equirectangular photo, measured in turns.
const tau = 2 * Math.PI;
const clamp = (x, min, max) => Math.max(min, Math.min(max, x));

const vertex = `#version 300 es
uniform vec2 extent;
out vec2 ray;
void main() {
    vec2 p = vec2(gl_VertexID == 1 ? 3.0 : -1.0, gl_VertexID == 2 ? 3.0 : -1.0);
    ray = p * extent;
    gl_Position = vec4(p, 0.0, 1.0);
}`;

const fragment = `#version 300 es
precision highp float;
uniform sampler2D photo;
uniform vec3 camera;
in vec2 ray;
out vec4 color;
void main() {
    float y = camera.y + camera.z * ray.y;
    float z = camera.z - camera.y * ray.y;
    float longitude = atan(ray.x, z);
    float latitude = atan(y, length(vec2(ray.x, z)));
    color = texture(photo, vec2(camera.x + longitude * 0.159154943, 0.5 - latitude * 0.318309886));
}`;

function raster(image, limit) {
    const canvas = document.createElement("canvas");
    const scale = Math.min(1, limit / Math.max(image.naturalWidth, image.naturalHeight));
    canvas.width = Math.round(image.naturalWidth * scale);
    canvas.height = Math.round(image.naturalHeight * scale);
    const ctx = canvas.getContext("2d", { alpha:false });
    ctx.drawImage(image, 0, 0, canvas.width, canvas.height);
    return canvas;
}

function gpu(gl, images) {
    const program = gl.createProgram();
    const textures = [];
    function dispose() {
        gl.useProgram(null);
        for (const texture of textures) gl.deleteTexture(texture);
        gl.deleteProgram(program);
    }
    try {
        for (const [type, source] of [[gl.VERTEX_SHADER, vertex], [gl.FRAGMENT_SHADER, fragment]]) {
            const shader = gl.createShader(type);
            gl.shaderSource(shader, source);
            gl.compileShader(shader);
            gl.attachShader(program, shader);
            gl.deleteShader(shader);
        }
        gl.linkProgram(program);
        if (!gl.getProgramParameter(program, gl.LINK_STATUS)) throw Error(gl.getProgramInfoLog(program));
        gl.useProgram(program);
        const limit = gl.getParameter(gl.MAX_TEXTURE_SIZE);
        for (const image of images) {
            const texture = gl.createTexture();
            textures.push(texture);
            gl.bindTexture(gl.TEXTURE_2D, texture);
            gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
            gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.REPEAT);
            gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
            const src = Math.max(image.naturalWidth, image.naturalHeight) > limit ? raster(image, limit) : image;
            gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, src);
            if (gl.getError() !== gl.NO_ERROR) throw Error("Panorama texture unavailable");
        }
        gl.enable(gl.SCISSOR_TEST);
    } catch (error) {
        dispose();
        throw error;
    }
    const extent = gl.getUniformLocation(program, "extent");
    const camera = gl.getUniformLocation(program, "camera");
    return {
        draw(split, offsets, sin, cos, zoom) {
            const w = gl.drawingBufferWidth, h = gl.drawingBufferHeight;
            const size = Math.max(w, h) * zoom;
            // Both photos use the entire viewport. Only clip the output so
            // dragging the separator never changes the perspective.
            gl.viewport(0, 0, w, h);
            gl.uniform2f(extent, w / size, h / size);
            const cut = Math.round(w * split);
            for (let i = 0; i < textures.length; i++) {
                const width = i ? w - cut : cut;
                if (!width) continue;
                gl.scissor(i ? cut : 0, 0, width, h);
                gl.uniform3f(camera, offsets[i], sin, cos);
                gl.bindTexture(gl.TEXTURE_2D, textures[i]);
                gl.drawArrays(gl.TRIANGLES, 0, 3);
            }
        },
        dispose
    };
}

// For WebViews without WebGL2, bound the CPU projection independently of the
// device pixel ratio. Reuse the output buffer and update just the swept strip
// when moving the separator without changing the camera.
function software(canvas, images) {
    const target = canvas.getContext("2d", { alpha:false });
    const buffer = document.createElement("canvas");
    const ctx = buffer.getContext("2d", { alpha:false });
    const sources = images.map(image => {
        const src = raster(image, 2048);
        const {width, height} = src;
        const rgba = src.getContext("2d").getImageData(0, 0, width, height);
        src.width = 0;
        return {width, height, pixels:new Uint32Array(rgba.data.buffer)};
    });
    let frame, pixels, oldCut, oldOffset, oldSin, oldZoom;
    return {
        draw(split, offsets, sin, cos, zoom) {
            const scale = Math.min(1, Math.sqrt(240000 / (canvas.width * canvas.height)));
            const w = Math.max(1, Math.round(canvas.width * scale));
            const h = Math.max(1, Math.round(canvas.height * scale));
            if (!frame || frame.width !== w || frame.height !== h) {
                buffer.width = w;
                buffer.height = h;
                frame = ctx.createImageData(w, h);
                pixels = new Uint32Array(frame.data.buffer);
                oldCut = undefined;
            }
            const cut = Math.round(w * split);
            const same = oldCut !== undefined && oldOffset === offsets[0] && oldSin === sin && oldZoom === zoom;
            const left = same ? Math.min(oldCut, cut) : 0, right = same ? Math.max(oldCut, cut) : w;
            const step = 2 / (Math.max(w, h) * zoom);
            const span = .05 / step;
            for (let row = 0; row < h && left < right; row++) {
                const up = (h / 2 - row - .5) * step;
                const y = sin + cos * up, z = cos - sin * up;
                let x = (left + .5 - w / 2) * step;
                let lon = Math.atan2(x, z) / tau;
                let lat = .5 - Math.atan2(y, Math.sqrt(x * x + z * z)) / Math.PI;
                for (let col = left; col < right;) {
                    // Interpolate short spans along the scanline. Fall back to
                    // individual rays near a pole and unwrap the 360° seam.
                    const count = Math.min(12, right - col, Math.max(1, Math.floor(span * Math.max(Math.abs(x), Math.abs(z)))));
                    const next = col + count;
                    x = (next + .5 - w / 2) * step;
                    const endLon = Math.atan2(x, z) / tau;
                    const endLat = .5 - Math.atan2(y, Math.sqrt(x * x + z * z)) / Math.PI;
                    const du = (endLon - lon - Math.round(endLon - lon)) / count;
                    const dv = (endLat - lat) / count;
                    for (; col < next; col++) {
                        const i = col < cut ? 0 : 1, source = sources[i];
                        const u = offsets[i] + lon;
                        const sx = Math.floor((u - Math.floor(u)) * source.width);
                        const sy = Math.min(source.height - 1, Math.floor(lat * source.height));
                        pixels[row * w + col] = source.pixels[sy * source.width + sx];
                        lon += du;
                        lat += dv;
                    }
                    lon = endLon;
                    lat = endLat;
                }
            }
            if (left < right) ctx.putImageData(frame, 0, 0, left, 0, right - left, h);
            target.drawImage(buffer, 0, 0, canvas.width, canvas.height);
            oldCut = cut;
            oldOffset = offsets[0];
            oldSin = sin;
            oldZoom = zoom;
        },
        dispose() {
            sources.length = 0;
            buffer.width = 0;
            pixels = frame = null;
        }
    };
}

export async function panorama(canvas, photos, initialHeading, signal, redraw) {
    signal?.throwIfAborted();
    if (photos.length < 1 || photos.length > 2) throw Error("Expected one or two panoramic photos");
    const images = photos.map(() => new Image());
    const offsets = new Float64Array(photos.length);
    const start = initialHeading / 360;
    let yaw = start, pitch = 0, zoom = 1;
    let gl, renderer, disposed = false;
    function lost(event) {
        event.preventDefault();
        renderer = null;
    }
    function restored() {
        renderer = gpu(gl, images);
        redraw?.();
    }
    function dispose() {
        if (disposed) return;
        disposed = true;
        signal?.removeEventListener("abort", dispose);
        canvas.removeEventListener("webglcontextlost", lost);
        canvas.removeEventListener("webglcontextrestored", restored);
        for (const image of images) image.removeAttribute("src");
        images.length = 0;
        renderer?.dispose();
        renderer = null;
        gl?.getExtension("WEBGL_lose_context")?.loseContext();
    }
    // Removing src during a pending network request can leave decode()
    // unsettled in a WebView. Reject the load explicitly before cleanup.
    let cancel;
    const aborted = new Promise((_, reject) => {
        cancel = () => reject(signal.reason);
        signal?.addEventListener("abort", cancel, {once:true});
    });
    try {
        const decoded = Promise.all(images.map((image, i) => {
            image.src = photos[i].src;
            return image.decode();
        }));
        await Promise.race([decoded, aborted]);
        signal?.throwIfAborted();
        signal?.addEventListener("abort", dispose, {once:true});
        gl = canvas.getContext("webgl2", { alpha:false, depth:false, antialias:false, powerPreference:"low-power" });
        if (gl) {
            canvas.addEventListener("webglcontextlost", lost);
            canvas.addEventListener("webglcontextrestored", restored);
            renderer = gpu(gl, images);
        } else {
            renderer = software(canvas, images);
            images.length = 0;
        }
    } catch (error) {
        dispose();
        throw error;
    } finally {
        signal?.removeEventListener("abort", cancel);
    }
    return {
        draw(split = .5) {
            if (!renderer || !canvas.width || !canvas.height) return;
            // A small relative correction aligns the distant road across lanes.
            for (let i = 0; i < photos.length; i++)
                offsets[i] = .5 + yaw + ((photos[i].alignment || 0) - photos[i].heading) / 360;
            renderer.draw(photos.length === 1 ? 1 : clamp(split, 0, 1), offsets, Math.sin(pitch), Math.cos(pitch), zoom);
        },
        move(dx, dy) {
            const size = Math.max(canvas.clientWidth, canvas.clientHeight) || Math.max(canvas.width, canvas.height);
            if (!size) return;
            const step = 2 / (size * zoom);
            yaw = (yaw - dx * step / tau) % 1;
            pitch = clamp(pitch + dy * step, -Math.PI / 2, Math.PI / 2);
        },
        zoom(scale) { zoom = clamp(zoom * scale, .65, 4); },
        reset() { yaw = start; pitch = 0; zoom = 1; },
        dispose
    };
}
