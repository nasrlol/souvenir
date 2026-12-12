import { driver } from "./driver.js";

let renderer;
self.onmessage = ({data}) => {
    if(data.route) {
        renderer=driver(new OffscreenCanvas(1,1),data.route,data.stations,()=>self.postMessage("refresh"));
    } else if(data.resize) {
        renderer.resize(...data.resize);
    } else {
        renderer.frame(...data.frame);
        const bitmap=renderer.canvas.transferToImageBitmap();
        self.postMessage(bitmap,[bitmap]);
    }
};
