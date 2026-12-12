// Run with Node and Playwright's Chromium installed:
//   node tools/locomotive/station-icons.cjs
// All module requests are served from disk. Only the map markers use the
// shortened platform below; the orbit viewer keeps the complete landscape.
const fs = require("node:fs/promises");
const path = require("node:path");
const { chromium } = require("playwright");

const web = path.resolve(__dirname, "../../wwwroot");
const stations = ["ellezelles", "flobecq", "ogy"];

function grounds(mesh, slug) {
    const [center, width] = slug === "ogy" ? [1.2, 30] : [0, 25];
    const box = (...args) => mesh.box(...args);
    box(center, -.42, -2.22, width, .72, 12.52, "#795542");
    box(center, -.075, -2.22, width, .15, 12.52, "#e5c595");
    for (let i=0; i<width; ++i)
        box(center-width/2+i+.5, -.055, 3.91, .978, .175, .38, "#fff0ce");

    box(center, -.56, 5.52, width, .44, 3.05, "#756657");
    const count = Math.round(width / .72);
    for (let i=0; i<count; ++i)
        box(center-width/2+(i+.5)*width/count, -.26, 5.52, .26, .15, 2.64, "#432e25");
    for (const z of [4.78, 6.26]) {
        box(center, -.15, z, width, .14, .14, "#403d37");
        box(center, -.06, z, width, .06, .16, "#d5d9d4");
    }
}

async function render(slug) {
    const { station } = await import("./station.js");
    const canvas = document.createElement("canvas");
    canvas.width = 2304;
    canvas.height = 1536;
    const viewer = await station(canvas, slug, new AbortController().signal);
    try {
        // Solve for a common camera direction using the public orbit controls.
        const initialYaw = slug === "ogy" ? .69 : -.48;
        viewer.move((initialYaw + .48)/.009, (28*Math.PI/180 - .22)/.007);
        viewer.zoom(.69);
        viewer.draw();

        // Trim alpha before downsampling. Keep the same pixel aspect ratio
        // and a small transparent gutter even for Ogy's tall telegraph pole.
        const source = document.createElement("canvas");
        source.width = canvas.width;
        source.height = canvas.height;
        const ctx = source.getContext("2d", {willReadFrequently:true});
        ctx.drawImage(canvas,0,0);
        const {data} = ctx.getImageData(0,0,source.width,source.height);
        let x0=source.width, y0=source.height, x1=0, y1=0;
        for (let y=0;y<source.height;y++) {
            for(let x=0;x<source.width;x++) {
                if(!data[4*(y*source.width+x)+3]) continue;
                x0=Math.min(x0,x); y0=Math.min(y0,y);
                x1=Math.max(x1,x); y1=Math.max(y1,y);
            }
        }
        if (x1<=x0 || y1<=y0 || x0===0 || y0===0 || x1===source.width-1 || y1===source.height-1)
            throw Error("Empty or clipped station: "+[slug,x0,y0,x1,y1]);

        const out = document.createElement("canvas");
        out.width=300;
        out.height=170;
        const target = out.getContext("2d");
        target.imageSmoothingQuality="high";
        target.filter="saturate(1.24) contrast(1.12) brightness(1.04)";
        const w=x1-x0+1, h=y1-y0+1;
        const scale=Math.min((out.width-6)/w,(out.height-6)/h);
        target.drawImage(source,x0,y0,w,h,(out.width-w*scale)/2,(out.height-h*scale)/2,w*scale,h*scale);
        const result = out.toDataURL("image/webp",.96);
        if (!result.startsWith("data:image/webp;")) throw Error("WebP encoding unavailable");
        return result.split(",")[1];
    } finally {
        viewer.dispose();
    }
}

async function main() {
    const browser = await chromium.launch({args:["--enable-unsafe-swiftshader"]});
    try {
        const page = await browser.newPage();
        await page.route("**/*", async route => {
            const file = new URL(route.request().url()).pathname.slice(1);
            if (!file) return route.fulfill({ contentType:"text/html", body:"<!doctype html>" });
            if (file==="station.js") {
                // In-memory orthographic projection for the map. Parallel
                // rails retain a constant width at both ends of a marker.
                const source = await fs.readFile(path.join(web,"js/history",file),"utf8");
                const perspective = "z*1.00334-1.00167, z";
                if (!source.includes(perspective)) throw Error("Station projection changed");
                const body = source.replace(perspective,"z-30., 30.");
                return route.fulfill({contentType:"text/javascript",body});
            }
            if (file==="grounds.js")
                return route.fulfill({contentType:"text/javascript", body:"export "+grounds.toString()});
            if (!/^[a-z-]+\.js$/.test(file)) return route.abort();
            return route.fulfill({contentType:"text/javascript", path:path.join(web,"js/history",file)});
        });
        await page.goto("https://line87.invalid/");
        await fs.mkdir(path.join(web,"train"),{recursive:true});
        for (const slug of stations) {
            const bytes = Buffer.from(await page.evaluate(render,slug),"base64");
            await fs.writeFile(path.join(web,"train",slug+".webp"),bytes);
            console.log(slug, "300 × 170", bytes.length, "bytes");
        }
    } finally {
        await browser.close();
    }
}

main().catch(error => { console.error(error); process.exitCode = 1; });
