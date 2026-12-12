// Offline map build only. Run "node tools/local-streets.mjs" (Node 20+), or
// pass the saved Overpass JSON as the first argument to replay a snapshot.
// The regional atlas already includes tertiary roads and larger highways.
import { readFile, writeFile } from "node:fs/promises";

const trails = new URL("../wwwroot/trails/", import.meta.url);
const endpoint = "https://overpass-api.de/api/interpreter";
const query = '[out:json][timeout:35];way["highway"~"^(residential|unclassified|living_street|pedestrian|service|road|cycleway|track|path|footway)$"]["area"!="yes"]["access"!~"^(private|no)$"]["service"!="driveway"](50.712,3.661,50.765,3.850);out geom;';
const radius = 700; // Metres on either side of the GPX.
const paths = new Set(["cycleway", "track", "footway", "path", "pedestrian"]);
const project = ({ lon, lat }) => [(lon - 3.6745) * 70600, (50.745 - lat) * 111200];
const xml = await readFile(new URL("trails.gpx", trails), "utf8");
const route = Array.from(xml.matchAll(/<trkpt\s+lat="([^"]+)"\s+lon="([^"]+)"/g),
    ([, lat, lon]) => project({ lat, lon }))
    .filter(([x, y], i, a) => !i || x !== a[i - 1][0] || y !== a[i - 1][1]);
if (route.length < 2) throw Error("No usable GPX route");

async function download() {
    const response = await fetch(endpoint + "?data=" + encodeURIComponent(query), {
        headers: { "User-Agent": "LignesDuSouvenir-offline-atlas/1.0" },
        signal: AbortSignal.timeout(90000)
    });
    if (!response.ok) throw Error("Overpass HTTP " + response.status);
    return response.json();
}

const source = process.argv[2] ? JSON.parse(await readFile(process.argv[2], "utf8")) : await download();
if (source.remark || !source.osm3s?.timestamp_osm_base || !source.elements?.length)
    throw Error(source.remark || "Incomplete Overpass response");

function squaredDistance([x, y], [ax, ay], [bx, by]) {
    const dx = bx - ax, dy = by - ay;
    const t = Math.max(0, Math.min(1, ((x - ax) * dx + (y - ay) * dy) / (dx * dx + dy * dy || 1)));
    return (x - ax - t * dx) ** 2 + (y - ay - t * dy) ** 2;
}

function inside(point) {
    for (let i = 1; i < route.length; i++)
        if (squaredDistance(point, route[i - 1], route[i]) < radius * radius) return true;
    return false;
}

// Keep shared nodes fixed so the two sides of a junction still meet after
// Douglas-Peucker simplification. Coordinates are rounded once at export.
const seen = new Set(), junctions = new Set();
for (const way of source.elements)
    for (const id of way.nodes)
        if (seen.has(id)) junctions.add(id);
        else seen.add(id);

function simplify(points, out, left, right) {
    let split, max = 1.5 ** 2;
    for (let i = left + 1; i < right; i++) {
        const d = squaredDistance(points[i], points[left], points[right]);
        if (d > max) { split = i; max = d; }
    }
    if (split) {
        simplify(points, out, left, split);
        simplify(points, out, split, right);
    } else {
        const [x, y] = points[right].map(Math.round);
        if (x !== out.at(-2) || y !== out.at(-1)) out.push(x, y);
    }
}

const data = {
    attribution: "© OpenStreetMap contributors · https://www.openstreetmap.org/copyright · https://opendatacommons.org/licenses/odbl/1-0/",
    source: endpoint, timestamp: source.osm3s.timestamp_osm_base,
    projection: "WGS84 to local metre pairs [70600*(longitude-3.6745),111200*(50.745-latitude)]",
    streets: [], paths: []
};
for (const way of source.elements) {
    const layer = paths.has(way.tags.highway) ? data.paths : data.streets;
    let part = [], line = [];
    function emit() {
        if (part.length > 1) simplify(part, line, 0, part.length - 1);
        if (line.length >= 4) layer.push(line);
        part = []; line = [];
    }
    function sample(point, junction) {
        if (!inside(point)) {
            if (part.length) emit();
            return;
        }
        if (!part.length) line.push(...point.map(Math.round));
        part.push(point);
        if (junction && part.length > 1) {
            simplify(part, line, 0, part.length - 1);
            part = [point];
        }
    }
    // Sample long edges before clipping so a crossing street survives even if
    // both ends fall outside the strip. Never join separate runs across a gap.
    const points = way.geometry.map(project);
    for (let i = 0; i < points.length; i++) {
        if (i) {
            const [x, y] = points[i - 1], dx = points[i][0] - x, dy = points[i][1] - y;
            const count = Math.ceil(Math.hypot(dx, dy) / 50);
            for (let j = 1; j < count; j++) sample([x + dx * j / count, y + dy * j / count], false);
        }
        sample(points[i], junctions.has(way.nodes[i]));
    }
    emit();
}
if (!data.streets.length || !data.paths.length) throw Error("No nearby streets or paths found");
await writeFile(new URL("local-streets.json", trails), JSON.stringify(data) + "\n");
console.log(data.timestamp, data.streets.length, "streets,", data.paths.length, "paths");
