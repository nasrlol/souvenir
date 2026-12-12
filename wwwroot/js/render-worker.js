import { driver } from "./driver.js";

let renderer;
self.onmessage = ({data}) => {
    if(data.route) {
        const {route,length,stations}=data;
        renderer=driver(new OffscreenCanvas(1,1), d=>{
            const i=Math.round(d/10)*2;
            return [route[i],route[i+1]];
        },length,stations);
    } else if(data.resize) {
        renderer.resize(...data.resize);
    } else {
        renderer.frame(...data.frame);
        const bitmap=renderer.canvas.transferToImageBitmap();
        self.postMessage(bitmap,[bitmap]);
    }
};
