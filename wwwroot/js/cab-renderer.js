import { driver, sampleRoute } from "./driver.js";

// Keep one frame in flight, coalescing stale GPS/animation updates on slow phones.
export function createCab(canvas,sample,length,stations) {
    const route = sampleRoute(sample,length);
    let worker, fallback, size, latest, pending=false, dirty=false;
    const context=canvas.getContext("2d",{alpha:false});
    function paint() {
        if (!canvas.hasAttribute("data-painted")) canvas.setAttribute("data-painted","");
    }
    function invalidate() {
        if(!latest) return;
        if(fallback) { fallback.frame(...latest); paint(); }
        else if(pending) dirty=true;
        else if(worker) send();
    }
    function local() {
        worker?.terminate();
        worker=null;
        pending=dirty=false;
        fallback=driver(canvas,route,stations,invalidate);
        if(size) fallback.resize(...size);
        if(latest) invalidate();
    }
    function send() {
        pending=true;
        dirty=false;
        worker.postMessage({frame:latest});
    }
    if(typeof OffscreenCanvas==="undefined" || typeof Worker==="undefined" || typeof createImageBitmap==="undefined") local();
    else try {
        worker=new Worker(new URL("./render-worker.js",import.meta.url),{type:"module"});
        worker.onerror=event=>{event.preventDefault();local();};
        worker.onmessage=({data})=>{
            if(data==="refresh"){invalidate();return;}
            if(data.width===canvas.width && data.height===canvas.height) {
                context.drawImage(data,0,0);
                paint();
            }
            data.close();
            pending=false;
            if(dirty) send();
        };
        // Keep the ~10 KB route available if module loading fails asynchronously.
        worker.postMessage({route,stations});
    } catch {local();}
    return {
        resize() {
            const w=canvas.clientWidth,h=canvas.clientHeight;
            if(!w || !h) return;
            // Bound full-frame rasterisation and transfers independently of map
            // and UI density, especially on 3x phones and large tablet displays.
            const ratio=Math.min(1.5,devicePixelRatio,Math.sqrt(330000/(w*h)));
            if(size && w===size[0] && h===size[1] && ratio===size[2]) return;
            size=[w,h,ratio];
            canvas.removeAttribute("data-painted");
            if(fallback) fallback.resize(...size);
            else {
                canvas.width=Math.round(w*ratio);
                canvas.height=Math.round(h*ratio);
                worker.postMessage({resize:size});
            }
        },
        frame(...args) {
            latest=args;
            invalidate();
        },
        dispose(){worker?.terminate();latest=null;}
    };
}
