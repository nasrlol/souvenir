import { driver } from "./driver.js";

// Keep one frame in flight, coalescing stale GPS/animation updates on slow phones.
export function createCab(canvas,sample,length,stations) {
    let worker, fallback, size, latest, pending=false, dirty=false;
    const context=canvas.getContext("2d",{alpha:false});
    function local() {
        worker?.terminate();
        worker=null;
        fallback=driver(canvas,sample,length,stations);
        if(size) fallback.resize(...size);
        if(latest) fallback.frame(...latest);
    }
    function send() {
        pending=true;
        dirty=false;
        worker.postMessage({frame:latest});
    }
    if(typeof OffscreenCanvas==="undefined" || typeof Worker==="undefined") local();
    else try {
        worker=new Worker(new URL("./render-worker.js",import.meta.url),{type:"module"});
        worker.onerror=event=>{event.preventDefault();local();};
        worker.onmessage=({data})=>{
            if(data.width===canvas.width && data.height===canvas.height) context.drawImage(data,0,0);
            data.close();
            pending=false;
            if(dirty) send();
        };
        const route=new Float32Array(2*(Math.ceil(length/10)+1));
        for(let i=0;i<route.length;i+=2) route.set(sample(i*5),i);
        worker.postMessage({route,length,stations},[route.buffer]);
    } catch {local();}
    return {
        resize() {
            const w=canvas.clientWidth,h=canvas.clientHeight,ratio=Math.min(2,devicePixelRatio);
            if(!w||!h) return;
            size=[w,h,ratio];
            if(fallback) fallback.resize(...size);
            else {
                canvas.width=Math.round(w*ratio);
                canvas.height=Math.round(h*ratio);
                worker.postMessage({resize:size});
            }
        },
        frame(...args) {
            latest=args;
            if(fallback) fallback.frame(...args);
            else if(pending) dirty=true;
            else send();
        },
        dispose(){worker?.terminate();}
    };
}
