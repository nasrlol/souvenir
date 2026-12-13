// Les lignes du souvenir : 3D (isometric) stations + train marker for a MapLibre map.
// Dependency free ES module. Needs a maplibre-gl Map instance and the maplibregl global
// (or pass { maplibregl } in the options).
//
//   import { addStations, addTrainMarker } from './stations.js';
//   const st = addStations(map, stops, { currentId, nextId, visitedIds, player, route, onSelect });
//   st.update({ currentId, nextId, visitedIds, player });
//   const train = addTrainMarker(map, { lng, lat, bearing });
//   train.setPosition({ lng, lat }, bearing); train.setAccuracy(25);
//
// stops: [{ id, name, lat, lng, order, side?: 'left' | 'right' }]

const CSS = `
.lds-st{position:relative;width:0;height:0;cursor:pointer;-webkit-tap-highlight-color:transparent;outline:none}
.lds-st__pin{position:absolute;left:-6px;top:-6px;width:12px;height:12px;border-radius:50%;background:#fffdf2;border:3px solid #1f2d3d;box-sizing:border-box;box-shadow:0 1px 3px rgba(0,0,0,.35)}
.lds-st__body{position:absolute;left:0;top:0;transform-origin:0 0;transition:transform .25s ease}
.lds-st__sprite{position:absolute;display:block;filter:drop-shadow(0 0 1.5px #fff) drop-shadow(0 0 1px #fff) drop-shadow(0 3px 3px rgba(0,0,0,.28));transition:filter .3s,opacity .3s}
.lds-st__label{position:absolute;white-space:nowrap;text-align:center;pointer-events:none;transition:opacity .2s;display:flex;flex-direction:column;align-items:center}
.lds-st__board{position:relative;background:#1d3557;color:#fffdf2;font:800 12px/1 Inter,"Helvetica Neue",Arial,system-ui,sans-serif;letter-spacing:.09em;text-transform:uppercase;
  padding:6px 10px 5px;border-radius:2px;border:2px solid #0f1f33;box-shadow:inset 0 0 0 1.5px #1d3557,inset 0 0 0 2.5px #efe3c8,0 3px 5px rgba(0,0,0,.3)}
.lds-st__posts{position:relative;width:62%;height:var(--post,34px);border-left:2.5px solid #2f3a33;border-right:2.5px solid #2f3a33;box-sizing:border-box}
.lds-st__label small{position:absolute;left:50%;top:7px;transform:translateX(-50%);display:block;font:800 10px/1 Inter,Arial,system-ui,sans-serif;letter-spacing:.04em;
  background:#fffdf2;color:#1d3557;padding:3px 6px;border-radius:2px;border:1.5px solid #1d3557;white-space:nowrap}
.lds-st__posts:before{content:"";position:absolute;left:-1px;right:-1px;top:0;height:2px;background:#2f3a33}
.lds-st__stamp{position:absolute;width:30px;height:30px;transform:rotate(-14deg) scale(0);transition:transform .45s cubic-bezier(.3,1.6,.5,1);pointer-events:none}
.lds-st__ring{position:absolute;left:0;top:0;width:56px;height:56px;margin:-28px 0 0 -28px;border-radius:50%;border:3px solid #E42127;opacity:0;pointer-events:none}
.lds-st__smoke{position:absolute;pointer-events:none;opacity:0}
.lds-st__smoke i{position:absolute;width:9px;height:9px;border-radius:50%;background:#fff;opacity:0}
/* states */
.lds-st--locked .lds-st__sprite{filter:grayscale(.9) brightness(1.08) drop-shadow(0 2px 2px rgba(0,0,0,.12));opacity:.72}
.lds-st--locked .lds-st__board{background:#7c8592;border-color:#5f6772;box-shadow:inset 0 0 0 1.5px #7c8592,inset 0 0 0 2.5px #e8e4d6,0 2px 3px rgba(0,0,0,.2)}
.lds-st--locked .lds-st__label{opacity:.85}
.lds-st--locked .lds-st__pin{border-color:#9a957a}
.lds-st--next .lds-st__label small{background:#E42127;color:#fffdf2;border-color:#fffdf2}
.lds-st--next .lds-st__sprite{animation:lds-bob 1.8s ease-in-out infinite}
.lds-st--current .lds-st__ring{animation:lds-ring 2s ease-out infinite}
.lds-st--current .lds-st__pin{border-color:#E42127}
.lds-st--current .lds-st__smoke{opacity:1}
.lds-st--current .lds-st__smoke i{animation:lds-smoke 2.4s ease-out infinite}
.lds-st--current .lds-st__smoke i:nth-child(2){animation-delay:.8s}
.lds-st--current .lds-st__smoke i:nth-child(3){animation-delay:1.6s}
.lds-st--visited .lds-st__stamp{transform:rotate(-14deg) scale(1)}
.lds-st--hidelabel .lds-st__label{opacity:0}
.lds-st:focus-visible .lds-st__board{outline:3px solid #f6b54a}
.lds-st:active .lds-st__body{transform:scale(var(--s)) translateY(2px)}
@keyframes lds-bob{0%,100%{transform:translateY(0)}50%{transform:translateY(-4px)}}
@keyframes lds-ring{0%{transform:scale(.4);opacity:.9}100%{transform:scale(1.25);opacity:0}}
@keyframes lds-smoke{0%{transform:translate(0,0) scale(.5);opacity:.85}100%{transform:translate(10px,-34px) scale(2.2);opacity:0}}
/* train */
.lds-train{position:relative;width:0;height:0;pointer-events:none}
.lds-train__acc{position:absolute;border-radius:50%;background:rgba(31,45,61,.10);border:1.5px solid rgba(31,45,61,.35);transform:translate(-50%,-50%);transition:width .4s,height .4s}
.lds-train__pulse{position:absolute;left:-30px;top:-30px;width:60px;height:60px;border-radius:50%;border:2px solid rgba(31,45,61,.5);animation:lds-pulse 2.2s ease-out infinite}
.lds-train__cone{position:absolute;left:0;top:0;width:0;height:0}
.lds-train__cone svg{position:absolute;left:-12px;top:-40px}
.lds-train__dot{position:absolute;left:-21px;top:-21px;width:42px;height:42px;border-radius:50%;background:#1f2d3d;border:3px solid #fffdf2;box-sizing:border-box;
  box-shadow:0 3px 8px rgba(0,0,0,.35);display:flex;align-items:center;justify-content:center}
@keyframes lds-pulse{0%{transform:scale(.6);opacity:1}100%{transform:scale(1.6);opacity:0}}
@media (prefers-reduced-motion: reduce){.lds-st *,.lds-train *{animation:none!important}}
`;

let cssDone = false;
function injectCss() {
  if (cssDone || typeof document === 'undefined') return;
  const s = document.createElement('style');
  s.id = 'lds-stations-css';
  s.textContent = CSS;
  document.head.appendChild(s);
  cssDone = true;
}

// ---------- geometry helpers ----------
const R = 6371008.8;
const rad = d => d * Math.PI / 180;
export function haversine(a, b) {
  const dLat = rad(b.lat - a.lat), dLng = rad(b.lng - a.lng);
  const h = Math.sin(dLat / 2) ** 2 + Math.cos(rad(a.lat)) * Math.cos(rad(b.lat)) * Math.sin(dLng / 2) ** 2;
  return 2 * R * Math.asin(Math.sqrt(h));
}

// Distance along a LineString (coords [[lng,lat],...]) from its start to the closest point to p.
function alongLine(coords, p) {
  const kx = Math.cos(rad(p.lat)) * R * Math.PI / 180, ky = R * Math.PI / 180;
  let best = Infinity, bestAlong = 0, acc = 0;
  for (let i = 0; i < coords.length - 1; i++) {
    const ax = coords[i][0] * kx, ay = coords[i][1] * ky, bx = coords[i + 1][0] * kx, by = coords[i + 1][1] * ky;
    const px = p.lng * kx, py = p.lat * ky;
    const dx = bx - ax, dy = by - ay, len2 = dx * dx + dy * dy, len = Math.sqrt(len2);
    let t = len2 ? ((px - ax) * dx + (py - ay) * dy) / len2 : 0;
    t = Math.max(0, Math.min(1, t));
    const qx = ax + t * dx, qy = ay + t * dy, d = Math.hypot(px - qx, py - qy);
    if (d < best) { best = d; bestAlong = acc + t * len; }
    acc += len;
  }
  return bestAlong;
}
function routeCoords(route) {
  if (!route) return null;
  const g = route.type === 'FeatureCollection' ? route.features[0]?.geometry
    : route.type === 'Feature' ? route.geometry : route;
  if (!g) return null;
  if (g.type === 'LineString') return g.coordinates;
  if (g.type === 'MultiLineString') return g.coordinates.flat();
  return null;
}
export function formatDistance(m) {
  if (m == null || !isFinite(m)) return '';
  if (m < 950) return `${Math.max(10, Math.round(m / 10) * 10)} m`;
  return `${(m / 1000).toFixed(1).replace('.', ',')} km`;
}

// ---------- isometric station art ----------
const C = Math.cos(Math.PI / 6), S = 0.5;
const iso = (x, y, z) => [(x - y) * C, (x + y) * S - z];
function shade(hex, f) {
  const n = parseInt(hex.slice(1), 16);
  const c = [n >> 16, (n >> 8) & 255, n & 255].map(v => Math.max(0, Math.min(255, Math.round(f < 1 ? v * f : v + (255 - v) * (f - 1)))));
  return '#' + c.map(v => v.toString(16).padStart(2, '0')).join('');
}
function hash(str) { let h = 2166136261; for (const ch of String(str)) { h ^= ch.charCodeAt(0); h = Math.imul(h, 16777619); } return h >>> 0; }

const PALETTES = [
  { brick: '#b4472f', roof: '#3d4654', canopy: '#2f5d50' },
  { brick: '#a63e2b', roof: '#4a3f3a', canopy: '#7a2e2a' },
  { brick: '#c0593a', roof: '#3b4756', canopy: '#2f4f6a' },
  { brick: '#9f4a33', roof: '#53463f', canopy: '#3f5f3a' },
];

function buildStationSvg(seed) {
  const pal = PALETTES[seed % PALETTES.length];
  const tall = (seed >> 3) % 3 === 0;           // some stations get an extra half storey
  const wallTop = tall ? 34 : 30;
  const out = [];
  const pts = [];
  const poly = (p, fill, extra = '') => {
    const xy = p.map(q => iso(...q));
    xy.forEach(v => pts.push(v));
    out.push(`<polygon points="${xy.map(v => v[0].toFixed(1) + ',' + v[1].toFixed(1)).join(' ')}" fill="${fill}" ${extra}/>`);
  };
  const line = (a, b, stroke, w = 0.6, extra = '') => {
    const p = iso(...a), q = iso(...b);
    out.push(`<line x1="${p[0].toFixed(1)}" y1="${p[1].toFixed(1)}" x2="${q[0].toFixed(1)}" y2="${q[1].toFixed(1)}" stroke="${stroke}" stroke-width="${w}" ${extra}/>`);
  };
  const box = (x1, x2, y1, y2, z1, z2, top, left, right) => {
    poly([[x1, y1, z2], [x2, y1, z2], [x2, y2, z2], [x1, y2, z2]], top);
    poly([[x1, y2, z1], [x2, y2, z1], [x2, y2, z2], [x1, y2, z2]], left);   // +y face (front left)
    poly([[x2, y1, z1], [x2, y2, z1], [x2, y2, z2], [x2, y1, z2]], right);  // +x face (front right)
  };
  // window on the +y face (arched)
  const winY = (y, xa, xb, za, zb, frame = '#efe3c8', glass = '#2b3440') => {
    poly([[xa - .6, y, za - .6], [xb + .6, y, za - .6], [xb + .6, y, zb], [(xa + xb) / 2, y, zb + 1.8], [xa - .6, y, zb]], frame);
    poly([[xa, y, za], [xb, y, za], [xb, y, zb - .3], [(xa + xb) / 2, y, zb + 1.1], [xa, y, zb - .3]], glass);
  };
  const winX = (x, ya, yb, za, zb, frame = '#e2d5b8', glass = '#222a34') => {
    poly([[x, ya - .6, za - .6], [x, yb + .6, za - .6], [x, yb + .6, zb], [x, (ya + yb) / 2, zb + 1.8], [x, ya - .6, zb]], frame);
    poly([[x, ya, za], [x, yb, za], [x, yb, zb - .3], [x, (ya + yb) / 2, zb + 1.1], [x, ya, zb - .3]], glass);
  };

  const brick = pal.brick, brickL = brick, brickR = shade(brick, .78), stone = '#efe3c8', stoneR = '#d6c8a8';

  // ground shadow + platform
  poly([[3, 3, 0], [79, 3, 0], [79, 40, 0], [3, 40, 0]], 'rgba(30,40,30,.16)');
  box(0, 76, 0, 37, 0, 3, '#e8dec2', '#cbbd97', '#b9ab86');
  poly([[0, 34, 3], [76, 34, 3], [76, 35.2, 3], [0, 35.2, 3]], '#e9c341'); // safety line
  // paving joints
  for (let x = 8; x < 76; x += 8) line([x, 0, 3], [x, 37, 3], 'rgba(120,100,60,.18)', .5);

  // tree behind (back left)
  const t = iso(5, 6, 3);
  out.push(`<line x1="${t[0]}" y1="${t[1]}" x2="${t[0]}" y2="${t[1] - 12}" stroke="#6b4a2e" stroke-width="2"/>`);
  out.push(`<circle cx="${t[0] - 1}" cy="${t[1] - 18}" r="8" fill="#4f8a3c"/><circle cx="${t[0] + 3}" cy="${t[1] - 21}" r="6" fill="#6aa84f"/><circle cx="${t[0] - 4}" cy="${t[1] - 22}" r="4" fill="#7dbb5c"/>`);
  pts.push([t[0] - 10, t[1] - 30]);

  // ---- main building ----
  const mx1 = 16, mx2 = 46, my1 = 6, my2 = 22;
  box(mx1, mx2, my1, my2, 3, wallTop, brick, brickL, brickR);
  // mortar lines
  for (let z = 6; z < wallTop; z += 3) {
    line([mx1, my2, z], [mx2, my2, z], 'rgba(60,20,10,.13)', .5);
    line([mx2, my1, z], [mx2, my2, z], 'rgba(60,20,10,.13)', .5);
  }
  // plinth + stone band + corner quoins
  poly([[mx1, my2, 3], [mx2, my2, 3], [mx2, my2, 5], [mx1, my2, 5]], '#8c8577');
  poly([[mx2, my1, 3], [mx2, my2, 3], [mx2, my2, 5], [mx2, my1, 5]], '#77705f');
  const band = 17.5;
  poly([[mx1, my2, band], [mx2, my2, band], [mx2, my2, band + 1.6], [mx1, my2, band + 1.6]], stone);
  poly([[mx2, my1, band], [mx2, my2, band], [mx2, my2, band + 1.6], [mx2, my1, band + 1.6]], stoneR);
  for (let z = 5; z < wallTop - 1; z += 4) {
    poly([[mx2 - 1.6, my2, z], [mx2, my2, z], [mx2, my2, z + 2], [mx2 - 1.6, my2, z + 2]], stone);
    poly([[mx1, my2, z + 2], [mx1 + 1.6, my2, z + 2], [mx1 + 1.6, my2, z + 4], [mx1, my2, z + 4]], stone);
  }
  // windows front (two floors) + door
  const upZ1 = 21, upZ2 = wallTop - 4;
  [19.5, 26, 34, 40.5].forEach(x => winY(my2, x, x + 3.4, upZ1, upZ2));
  [19.5, 40.5].forEach(x => winY(my2, x, x + 3.4, 6.5, 14));
  winY(my2, 28.5, 33.5, 3, 14.5, stone, '#5a3524');
  // side windows on +x face, upper floor
  [9.5, 16].forEach(y => winX(mx2, y, y + 3, upZ1, upZ2));

  // gable roof, ridge along x, gable end visible on +x
  const ez = wallTop, rz = wallTop + 14, ry = (my1 + my2) / 2;
  const roof = pal.roof, roofF = shade(roof, 1.18), roofB = shade(roof, .9);
  poly([[mx1 - 2, my1 - 2, ez], [mx2 + 2, my1 - 2, ez], [mx2 + 2, ry, rz], [mx1 - 2, ry, rz]], roofB);
  poly([[mx2, my1, ez], [mx2, my2, ez], [mx2, ry, rz - 1.5]], brickR); // gable wall
  // oculus in gable
  const oc = [];
  for (let a = 0; a < 16; a++) { const th = a / 16 * Math.PI * 2; oc.push([mx2, ry + 2.6 * Math.cos(th), ez + 4.6 + 2.6 * Math.sin(th)]); }
  poly(oc, stone);
  poly(oc.map(([x, y, z]) => [x, ry + (y - ry) * .62, ez + 4.6 + (z - ez - 4.6) * .62]), '#2b3440');
  poly([[mx1 - 2, my2 + 2, ez], [mx2 + 2, my2 + 2, ez], [mx2 + 2, ry, rz], [mx1 - 2, ry, rz]], roofF);
  // roof tiles lines
  for (let k = 1; k < 4; k++) {
    const f = k / 4;
    line([mx1 - 2, my2 + 2 - f * (my2 + 2 - ry), ez + f * 14], [mx2 + 2, my2 + 2 - f * (my2 + 2 - ry), ez + f * 14], 'rgba(0,0,0,.14)', .5);
  }
  poly([[mx2 + 2, my2 + 2, ez], [mx2 + 2, my2 + 2, ez - 1], [mx2 + 2, ry, rz - 1], [mx2 + 2, ry, rz]], shade(roof, .7)); // barge board
  // chimneys
  box(21, 24, ry - 1.5, ry + 1.5, rz - 4, rz + 4, '#7d3524', brick, brickR);
  const chimTop = iso(39.5, ry, rz + 4);
  box(38, 41, ry - 1.5, ry + 1.5, rz - 4, rz + 4, '#7d3524', brick, brickR);

  // ---- wing (single storey, hip roof) ----
  const wx1 = 46, wx2 = 66, wy1 = 9, wy2 = 21, wz = 20;
  box(wx1, wx2, wy1, wy2, 3, wz, brick, brickL, brickR);
  for (let z = 6; z < wz; z += 3) { line([wx1, wy2, z], [wx2, wy2, z], 'rgba(60,20,10,.13)', .5); line([wx2, wy1, z], [wx2, wy2, z], 'rgba(60,20,10,.13)', .5); }
  poly([[wx1, wy2, 3], [wx2, wy2, 3], [wx2, wy2, 5], [wx1, wy2, 5]], '#8c8577');
  poly([[wx2, wy1, 3], [wx2, wy2, 3], [wx2, wy2, 5], [wx2, wy1, 5]], '#77705f');
  [49.5, 55, 60.5].forEach(x => winY(wy2, x, x + 3, 7, 14.5));
  winX(wx2, 13.5, 16.5, 7, 14.5);
  const wr = 28, wry = (wy1 + wy2) / 2;
  poly([[wx1 - 1, wy1 - 2, wz], [wx2 + 1, wy1 - 2, wz], [wx2 - 5, wry, wr], [wx1 + 4, wry, wr]], roofB);
  poly([[wx2 + 1, wy1 - 2, wz], [wx2 + 1, wy2 + 2, wz], [wx2 - 5, wry, wr]], shade(roof, .95));
  poly([[wx1 - 1, wy2 + 2, wz], [wx2 + 1, wy2 + 2, wz], [wx2 - 5, wry, wr], [wx1 + 4, wry, wr]], roofF);

  // ---- platform canopy (marquise) ----
  const cz = 18.5;
  [17, 31, 45, 59, 71].forEach(x => line([x, 31.5, 3], [x, 31.5, cz], '#2c2c2c', 1.1));
  poly([[13, 23, cz + 2], [74, 23, cz + 2], [74, 33, cz], [13, 33, cz]], pal.canopy);
  // valance with scallops on the front edge
  const val = [];
  val.push([13, 33, cz]); val.push([74, 33, cz]);
  for (let x = 74; x >= 13; x -= 2.5) { val.push([x, 33, cz - 1.6]); val.push([x - 1.25, 33, cz - 2.6]); }
  val.push([13, 33, cz - 1.6]);
  poly(val, '#fffdf2');
  poly([[74, 23, cz + 2], [74, 33, cz], [74, 33, cz - 1.6], [74, 23, cz + .4]], shade(pal.canopy, .7));
  // stripes on canopy
  for (let x = 16; x < 74; x += 6) line([x, 23.3, cz + 1.95], [x, 32.7, cz + .05], 'rgba(255,253,242,.35)', 1.2);
  // name board on canopy
  poly([[32, 33.05, cz + .3], [54, 33.05, cz + .3], [54, 33.05, cz + 4.5], [32, 33.05, cz + 4.5]], '#1f2d3d');
  poly([[33, 33.1, cz + 1.2], [53, 33.1, cz + 1.2], [53, 33.1, cz + 3.6], [33, 33.1, cz + 3.6]], 'none', 'stroke="#efe3c8" stroke-width=".5"');
  // bench + lamp post on platform
  box(5, 12, 27, 29, 3, 5.5, '#7a5634', '#6b4a2e', '#5a3d25');
  line([71.5, 6, 3], [71.5, 6, 22], '#2c2c2c', 1);
  const lamp = iso(71.5, 6, 23.5);
  out.push(`<circle cx="${lamp[0].toFixed(1)}" cy="${lamp[1].toFixed(1)}" r="2" fill="#f6d77a" stroke="#2c2c2c" stroke-width=".7"/>`);

  // bounds
  let minX = Infinity, minY = Infinity, maxX = -Infinity, maxY = -Infinity;
  pts.forEach(([x, y]) => { minX = Math.min(minX, x); minY = Math.min(minY, y); maxX = Math.max(maxX, x); maxY = Math.max(maxY, y); });
  minX -= 2; minY -= 2; maxX += 2; maxY += 2;
  const anchor = iso(0, 37, 0);          // front-left corner of the platform: sits next to the track
  return {
    body: out.join(''),
    vb: [minX, minY, maxX - minX, maxY - minY],
    anchor: [anchor[0] - minX, anchor[1] - minY],
    chimney: [chimTop[0] - minX, chimTop[1] - minY],
    roofTop: [iso(31, ry, rz)[0] - minX, 0],
  };
}

const STAMP_SVG = `<svg viewBox="0 0 30 30" width="30" height="30"><circle cx="15" cy="15" r="13.5" fill="#E42127" stroke="#fffdf2" stroke-width="2"/>
<circle cx="15" cy="15" r="10" fill="none" stroke="#fffdf2" stroke-width="1" stroke-dasharray="2 1.6"/>
<path d="M9.5 15.5l3.6 3.6 7.4-8" fill="none" stroke="#fffdf2" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"/></svg>`;

// ---------- stations ----------
const SCALE = 1.0;           // art px -> css px at zoom 15
function zoomScale(z) { return Math.max(0.38, Math.min(1.25, Math.pow(2, (z - 15) * 0.42))); }

function pointAlong(coords, dist) {
  let acc = 0;
  for (let i = 0; i < coords.length - 1; i++) {
    const a = { lng: coords[i][0], lat: coords[i][1] }, b = { lng: coords[i + 1][0], lat: coords[i + 1][1] };
    const d = haversine(a, b);
    if (acc + d >= dist && d > 0) { const t = (dist - acc) / d; return [a.lng + (b.lng - a.lng) * t, a.lat + (b.lat - a.lat) * t]; }
    acc += d;
  }
  return coords[coords.length - 1];
}

// Place the sprite above the pin, on the right (or mirrored on the left), so it never covers the track.
function layout(it, side) {
  if (it.side === side) return;
  it.side = side;
  const { art, w, h, el } = it, mirror = side === 'left', gap = 7;
  const left = mirror ? -gap - w : gap, top = -h - 3;
  const cx = left + w / 2;
  const sprite = el.querySelector('.lds-st__sprite');
  Object.assign(sprite.style, { left: left + 'px', top: top + 'px', transform: mirror ? 'scaleX(-1)' : '' });
  const ax = mirror ? left + w - art.anchor[0] * SCALE : left + art.anchor[0] * SCALE;
  const chimX = mirror ? left + w - art.chimney[0] * SCALE : left + art.chimney[0] * SCALE;
  Object.assign(el.querySelector('.lds-st__smoke').style, { left: (chimX - 4) + 'px', top: (top + art.chimney[1] * SCALE - 8) + 'px' });
  Object.assign(el.querySelector('.lds-st__stamp').style, { left: (mirror ? left - 2 : left + w - 28) + 'px', top: (top + 2) + 'px' });
  // name board on two posts at the pin, shifted away from the building so they don't overlap
  Object.assign(el.querySelector('.lds-st__label').style, { left: '0px', top: '0px', transform: mirror ? 'translate(-22%,-100%)' : 'translate(-78%,-100%)' });
  void ax;
}

export function addStations(map, stops, opts = {}) {
  injectCss();
  const ml = opts.maplibregl || (typeof window !== 'undefined' && window.maplibregl);
  if (!ml) throw new Error('addStations: maplibregl not found, pass { maplibregl }');
  let state = { currentId: null, nextId: null, visitedIds: [], player: null, ...opts };
  const coords = routeCoords(opts.route);
  const sorted = [...stops].sort((a, b) => (a.order ?? 0) - (b.order ?? 0));
  const items = sorted.map((stop, i) => {
    const art = buildStationSvg(hash(stop.id ?? stop.name));
    const el = document.createElement('div');
    el.className = 'lds-st';
    el.tabIndex = 0;
    el.setAttribute('role', 'button');
    el.setAttribute('aria-label', `Gare de ${stop.name}`);
    const w = art.vb[2] * SCALE, h = art.vb[3] * SCALE;
    el.innerHTML = `
      <div class="lds-st__ring"></div>
      <div class="lds-st__pin"></div>
      <div class="lds-st__body">
        <svg class="lds-st__sprite" viewBox="${art.vb.join(' ')}" width="${w}" height="${h}">${art.body}</svg>
        <div class="lds-st__smoke"><i></i><i></i><i></i></div>
        <div class="lds-st__stamp">${STAMP_SVG}</div>
        <div class="lds-st__label"><div class="lds-st__board lds-st__name"></div><div class="lds-st__posts"><small></small></div></div>
      </div>`;
    el.querySelector('.lds-st__name').textContent = stop.name;
    const fire = e => { e.stopPropagation(); state.onSelect && state.onSelect(stop); };
    el.addEventListener('click', fire);
    el.addEventListener('keydown', e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); fire(e); } });
    const along = coords ? alongLine(coords, stop) : null;
    // put the pin on the track itself; the building then stands beside it
    const at = coords && opts.snapToRoute !== false ? pointAlong(coords, along) : [stop.lng, stop.lat];
    const marker = new ml.Marker({ element: el, anchor: 'center', pitchAlignment: 'viewport', rotationAlignment: 'viewport' })
      .setLngLat(at).addTo(map);
    // two route points around the stop give the local track direction
    let tangent = null;
    if (coords && along != null) tangent = [pointAlong(coords, Math.max(0, along - 120)), pointAlong(coords, along + 120)];
    const it = { stop, el, marker, along, tangent, at, art, w, h, fixedSide: stop.side || null, side: null,
      body: el.querySelector('.lds-st__body'), small: el.querySelector('.lds-st__label small') };
    layout(it, it.fixedSide || 'right');
    return it;
  });

  function distanceTo(it) {
    const p = state.player;
    if (!p) return null;
    if (coords && it.along != null) return Math.abs(it.along - alongLine(coords, p));
    return haversine(p, it.stop);
  }

  function render() {
    const visited = new Set(state.visitedIds || []);
    const z = map.getZoom();
    const crowded = z < 12.2;
    items.forEach(it => {
      const id = it.stop.id;
      const cur = id === state.currentId, nxt = id === state.nextId, vis = visited.has(id);
      const locked = !cur && !nxt && !vis;
      it.el.classList.toggle('lds-st--current', cur);
      it.el.classList.toggle('lds-st--next', nxt);
      it.el.classList.toggle('lds-st--visited', vis);
      it.el.classList.toggle('lds-st--locked', locked);
      it.el.classList.toggle('lds-st--hidelabel', crowded && !cur && !nxt);
      let sub = '';
      if (cur) sub = 'Vous êtes ici';
      else if (!nxt && !vis) sub = '';
      else { const d = distanceTo(it); sub = d != null ? formatDistance(d) : (vis ? 'Cachet obtenu' : ''); }
      it.small.textContent = sub;
      it.small.style.display = sub ? '' : 'none';
    });
  }

  function onZoom() {
    // straight from above the isometric art acts as an icon: a bit smaller so it covers less of the map
    const s = zoomScale(map.getZoom()) * (map.getPitch() < 15 ? 0.8 : 1);
    items.forEach(it => { it.body.style.setProperty('--s', s); it.body.style.transform = `scale(${s})`; });
    render();
  }
  // keep southern (lower on screen) stations in front of northern ones
  function onMoveEnd() {
    items.forEach(it => {
      const p = map.project(it.at);
      it.marker.getElement().style.zIndex = String(1000 + Math.round(p.y));
      if (!it.fixedSide && it.tangent) {
        const a = map.project(it.tangent[0]), b = map.project(it.tangent[1]);
        const dx = b.x - a.x, dy = b.y - a.y;
        // track running up-right (or down-left) on screen would cut through a right-hand sprite
        layout(it, dx * dy < 0 ? 'left' : 'right');
      }
    });
  }
  // boards are screen-aligned (always upright); while the view turns, re-pick each station's side live
  let raf = 0;
  const onTurn = () => { if (!raf) raf = requestAnimationFrame(() => { raf = 0; onMoveEnd(); }); };
  map.on('zoom', onZoom);
  map.on('pitchend', onZoom);
  map.on('moveend', onMoveEnd);
  map.on('rotateend', onMoveEnd);
  map.on('rotate', onTurn);
  map.on('pitch', onTurn);
  onZoom(); onMoveEnd();

  return {
    update(next = {}) { state = { ...state, ...next }; render(); },
    flyTo(id, o = {}) { const it = items.find(i => i.stop.id === id); if (it) map.flyTo({ center: it.at, zoom: 15.5, ...o }); },
    getElement(id) { return items.find(i => i.stop.id === id)?.el; },
    remove() { cancelAnimationFrame(raf); map.off('zoom', onZoom); map.off('pitchend', onZoom); map.off('moveend', onMoveEnd); map.off('rotateend', onMoveEnd); map.off('rotate', onTurn); map.off('pitch', onTurn); items.forEach(i => i.marker.remove()); },
  };
}

// ---------- train / player marker: little loco with Gaston leaning out of the cab ----------
// Side view, faces right in the art; flipped and tilted to follow the track direction on screen.
const LOCO_ART = `<svg viewBox="0 0 76 50" width="68" height="45" aria-hidden="true">
<ellipse cx="38" cy="47" rx="31" ry="3" fill="rgba(0,0,0,.22)"/>
<g class="lds-loco__steam"><circle cx="54" cy="6" r="3.2" fill="#fff"/><circle cx="58" cy="2.5" r="2.4" fill="#fff"/></g>
<rect x="5" y="36" width="64" height="4" rx="1.5" fill="#2a2a2a"/>
<rect x="67" y="30" width="5" height="7" rx="1" fill="#E42127"/>
<rect x="68" y="31" width="5" height="2" fill="#c9a24a"/><rect x="68" y="35" width="5" height="2" fill="#c9a24a"/>
<rect x="24" y="17" width="40" height="17" rx="7" fill="#2f6b4f"/>
<rect x="24" y="17" width="40" height="5" rx="2.5" fill="#4b8c6a"/>
<rect x="34" y="16.5" width="2" height="17.5" fill="#c9a24a"/><rect x="48" y="16.5" width="2" height="17.5" fill="#c9a24a"/>
<rect x="60" y="16" width="6" height="19" rx="2" fill="#1f2a2a"/>
<rect x="51" y="7" width="6" height="11" fill="#1f2a2a"/><rect x="49.5" y="5" width="9" height="3" rx="1" fill="#c9a24a"/>
<path d="M39 17 q4 -7 8 0 z" fill="#c9a24a"/>
<rect x="6" y="8" width="20" height="28" rx="1.5" fill="#25573f"/>
<rect x="4" y="5" width="24" height="4" rx="1.5" fill="#1b2a22"/>
<rect x="9" y="12" width="13" height="11" rx="1.5" fill="#fffdf2"/>
<rect x="6" y="25" width="20" height="1.6" fill="#c9a24a"/>
<g class="lds-loco__gaston">
  <path d="M15 24 q3 -6 9 -5 l2 6 z" fill="#5d6470"/>
  <circle cx="21" cy="15.5" r="5" fill="#f1c9a5"/>
  <path d="M17 13.5 q-1 4 1 6" stroke="#fff" stroke-width="2" fill="none" stroke-linecap="round"/>
  <path d="M21.5 18.2 q2.2 -1.2 4.6 .4 q-2.3 1.2 -4.6 -.4z" fill="#fff"/>
  <circle cx="23.3" cy="14.8" r=".9" fill="#2b2b2b"/>
  <path d="M15.2 12.2 h11.6 l-.6 -4.6 q-5.2 -2.2 -10.4 0 z" fill="#5d6470"/>
  <rect x="15.4" y="10.3" width="11.2" height="2" fill="#E42127"/>
  <path d="M25.5 12.2 q3.2 0 4.4 1.3 h-4.8z" fill="#1d1d1d"/>
  <circle cx="21" cy="8.6" r="1" fill="#c9a24a"/>
</g>
<g fill="#1d1d1d" stroke="#c9a24a" stroke-width="1.3">
<circle cx="15" cy="39" r="5.5"/><circle cx="36" cy="38.5" r="6.5"/><circle cx="52" cy="38.5" r="6.5"/><circle cx="64" cy="40.5" r="3.8"/></g>
<rect x="34" y="37" width="20" height="2.4" rx="1.2" fill="#c9c9c9"/>
<g fill="#c9a24a"><circle cx="15" cy="39" r="1.3"/><circle cx="36" cy="38.5" r="1.5"/><circle cx="52" cy="38.5" r="1.5"/></g>
</svg>`;

const TRAIN_CSS = `
.lds-loco{position:absolute;left:0;top:0;width:0;height:0;transition:opacity .4s}
.lds-loco__turn{position:absolute;left:0;top:0;transform-origin:0 0;transition:transform .5s ease}
.lds-loco__art{position:absolute;left:-34px;top:-41px;filter:drop-shadow(0 0 1.5px #fff) drop-shadow(0 0 1px #fff)}
.lds-loco__steam circle{animation:lds-steam 1.6s ease-out infinite;transform-box:fill-box;transform-origin:center}
.lds-loco__steam circle:nth-child(2){animation-delay:.8s}
.lds-train--off .lds-loco{opacity:.5}
.lds-train--off .lds-train__dot{display:block}
.lds-train__dot{display:none;position:absolute;left:-6px;top:-6px;width:12px;height:12px;border-radius:50%;background:#1f2d3d;border:2px solid #fff;box-sizing:border-box}
@keyframes lds-steam{0%{transform:translate(0,0) scale(.6);opacity:.9}100%{transform:translate(-6px,-8px) scale(1.8);opacity:0}}
`;

export function nearestOnRoute(coords, p) {
  const kx = Math.cos(rad(p.lat)) * R * Math.PI / 180, ky = R * Math.PI / 180;
  let best = { d: Infinity };
  let acc = 0;
  for (let i = 0; i < coords.length - 1; i++) {
    const ax = coords[i][0] * kx, ay = coords[i][1] * ky, bx = coords[i + 1][0] * kx, by = coords[i + 1][1] * ky;
    const px = p.lng * kx, py = p.lat * ky, dx = bx - ax, dy = by - ay, len2 = dx * dx + dy * dy, len = Math.sqrt(len2);
    let t = len2 ? ((px - ax) * dx + (py - ay) * dy) / len2 : 0; t = Math.max(0, Math.min(1, t));
    const qx = ax + t * dx, qy = ay + t * dy, d = Math.hypot(px - qx, py - qy);
    if (d < best.d) best = { d, along: acc + t * len, lng: qx / kx, lat: qy / ky, bearing: (Math.atan2(dx, dy) * 180 / Math.PI + 360) % 360 };
    acc += len;
  }
  return best;
}

export function addTrainMarker(map, opts = {}) {
  injectCss();
  if (!document.getElementById('lds-train-css')) { const st = document.createElement('style'); st.id = 'lds-train-css'; st.textContent = TRAIN_CSS; document.head.appendChild(st); }
  const ml = opts.maplibregl || (typeof window !== 'undefined' && window.maplibregl);
  if (!ml) throw new Error('addTrainMarker: maplibregl not found, pass { maplibregl }');
  const coords = routeCoords(opts.route);
  const snapM = opts.snapMeters ?? 30;
  const el = document.createElement('div');
  el.className = 'lds-train';
  el.innerHTML = `<div class="lds-train__acc"></div><div class="lds-train__dot"></div>
    <div class="lds-loco"><div class="lds-loco__turn"><div class="lds-loco__art">${LOCO_ART}</div></div></div>`;
  el.setAttribute('aria-label', 'Votre position');
  const acc = el.querySelector('.lds-train__acc'), turn = el.querySelector('.lds-loco__turn');
  let pos = { lng: opts.lng ?? 0, lat: opts.lat ?? 0 }, bearing = opts.bearing ?? 90, accuracy = opts.accuracy ?? 0, anim = 0, lastAlong = null, dir = 1;
  const marker = new ml.Marker({ element: el, anchor: 'center', pitchAlignment: 'viewport', rotationAlignment: 'viewport' })
    .setLngLat([pos.lng, pos.lat]).addTo(map);
  marker.getElement().style.zIndex = '5000';

  // point the sprite along the travel direction as seen on screen (works pitched and top-down)
  function drawHeading() {
    const p = map.project([pos.lng, pos.lat]);
    const b = rad(bearing), step = 0.0003;
    const q = map.project([pos.lng + Math.sin(b) * step / Math.cos(rad(pos.lat)), pos.lat + Math.cos(b) * step]);
    let dx = q.x - p.x, dy = q.y - p.y;
    if (!dx && !dy) return;
    const flip = dx < 0;
    let ang = Math.atan2(dy, flip ? -dx : dx) * 180 / Math.PI;
    ang = Math.max(-35, Math.min(35, flip ? -ang : ang));
    turn.style.transform = `scaleX(${flip ? -1 : 1}) rotate(${flip ? -ang : ang}deg)`;
  }
  function drawAcc() {
    const mpp = 40075016.686 * Math.cos(rad(pos.lat)) / Math.pow(2, map.getZoom() + 9);
    const d = accuracy > 0 ? Math.min(400, 2 * accuracy / mpp) : 0;
    acc.style.width = acc.style.height = d + 'px';
    acc.style.display = d > 60 ? '' : 'none';
  }
  const redraw = () => { drawHeading(); drawAcc(); };
  map.on('rotate', drawHeading); map.on('pitch', drawHeading); map.on('zoom', drawAcc);

  function resolve(gps, b) {
    // snap to the line within snapMeters; else keep the real GPS spot (faded) so the map never lies
    if (coords) {
      const n = nearestOnRoute(coords, gps);
      if (n.d <= snapM) {
        if (lastAlong != null && Math.abs(n.along - lastAlong) > 2) dir = n.along > lastAlong ? 1 : -1;
        else if (b != null) { const diff = Math.abs(((b - n.bearing + 540) % 360) - 180); dir = diff < 90 ? 1 : -1; }
        lastAlong = n.along;
        return { lng: n.lng, lat: n.lat, bearing: dir > 0 ? n.bearing : (n.bearing + 180) % 360, snapped: true, offTrack: n.d, along: n.along };
      }
      return { lng: gps.lng, lat: gps.lat, bearing: b ?? bearing, snapped: false, offTrack: n.d, along: n.along };
    }
    return { lng: gps.lng, lat: gps.lat, bearing: b ?? bearing, snapped: true, offTrack: 0 };
  }

  const api = {
    setPosition(gps, b, { animate = true, duration = 700 } = {}) {
      const r = resolve(gps, b);
      bearing = r.bearing;
      el.classList.toggle('lds-train--off', !r.snapped);
      const from = { ...pos }, to = { lng: r.lng, lat: r.lat };
      cancelAnimationFrame(anim);
      if (!animate) { pos = to; marker.setLngLat([to.lng, to.lat]); redraw(); return r; }
      const t0 = performance.now();
      const step = now => {
        const k = Math.min(1, (now - t0) / duration), e = k < .5 ? 2 * k * k : 1 - Math.pow(-2 * k + 2, 2) / 2;
        pos = { lng: from.lng + (to.lng - from.lng) * e, lat: from.lat + (to.lat - from.lat) * e };
        marker.setLngLat([pos.lng, pos.lat]); drawHeading();
        if (k < 1) anim = requestAnimationFrame(step);
      };
      anim = requestAnimationFrame(step);
      return r;   // { lng, lat, bearing, snapped, offTrack (m), along (m) }
    },
    setBearing(b) { bearing = b; drawHeading(); },
    setAccuracy(m) { accuracy = m || 0; drawAcc(); },
    getPosition() { return { ...pos, bearing }; },
    remove() { cancelAnimationFrame(anim); map.off('rotate', drawHeading); map.off('pitch', drawHeading); map.off('zoom', drawAcc); marker.remove(); },
  };
  api.setPosition({ lng: pos.lng, lat: pos.lat }, opts.bearing ?? null, { animate: false });
  return api;
}

// ---------- historic landmarks (secondary, smaller, same visual family) ----------
// landmarks: [{ id, name, lat, lng, type: 'mine'|'mill'|'church'|'castle'|'quarry'|'generic', note? }]
function isoArt(draw) {
  const out = [], pts = [];
  const add = xy => { pts.push(xy); return xy; };
  const fmt = v => v[0].toFixed(1) + ',' + v[1].toFixed(1);
  const g = {
    poly(p, fill, extra = '') { const xy = p.map(q => add(iso(...q))); out.push(`<polygon points="${xy.map(fmt).join(' ')}" fill="${fill}" ${extra}/>`); },
    line(a, b, stroke, w = .8) { const p = add(iso(...a)), q = add(iso(...b)); out.push(`<line x1="${p[0].toFixed(1)}" y1="${p[1].toFixed(1)}" x2="${q[0].toFixed(1)}" y2="${q[1].toFixed(1)}" stroke="${stroke}" stroke-width="${w}" stroke-linecap="round"/>`); },
    circle(c, r, fill, extra = '') { const p = iso(...c); add([p[0] - r, p[1] - r]); add([p[0] + r, p[1] + r]); out.push(`<circle cx="${p[0].toFixed(1)}" cy="${p[1].toFixed(1)}" r="${r}" fill="${fill}" ${extra}/>`); },
    box(x1, x2, y1, y2, z1, z2, top, left, right) {
      g.poly([[x1, y1, z2], [x2, y1, z2], [x2, y2, z2], [x1, y2, z2]], top);
      g.poly([[x1, y2, z1], [x2, y2, z1], [x2, y2, z2], [x1, y2, z2]], left);
      g.poly([[x2, y1, z1], [x2, y2, z1], [x2, y2, z2], [x2, y1, z2]], right);
    },
    pyramid(x1, x2, y1, y2, z, apex, cl, cr) {
      const a = [(x1 + x2) / 2, (y1 + y2) / 2, apex];
      g.poly([[x1, y2, z], [x2, y2, z], a], cl); g.poly([[x2, y1, z], [x2, y2, z], a], cr);
    },
    ground(w, d) { g.poly([[0, 0, 0], [w, 0, 0], [w, d, 0], [0, d, 0]], '#e3dcc6'); g.poly([[0, d, 0], [w, d, 0], [w, d, -1.5], [0, d, -1.5]], '#c9bd9a'); g.poly([[w, 0, 0], [w, d, 0], [w, d, -1.5], [w, 0, -1.5]], '#b8ab87'); },
  };
  draw(g);
  let minX = Infinity, minY = Infinity, maxX = -Infinity, maxY = -Infinity;
  pts.forEach(([x, y]) => { minX = Math.min(minX, x); minY = Math.min(minY, y); maxX = Math.max(maxX, x); maxY = Math.max(maxY, y); });
  minX -= 2; minY -= 2; maxX += 2; maxY += 2;
  return { body: out.join(''), vb: [minX, minY, maxX - minX, maxY - minY] };
}
const BR = '#b4472f', BRr = shade('#b4472f', .78), STONE = '#d9d0bd', STONEr = '#b9ae97', SLATE = '#3d4654';
const LANDMARK_ART = {
  mine: g => { // headframe (chevalement) over a shaft, winding house, slag heap
    g.ground(44, 30);
    g.poly([[24, 2, 0], [44, 2, 0], [44, 26, 0], [34, 14, 16]], '#3e3a36'); g.poly([[24, 26, 0], [44, 26, 0], [34, 14, 16]], '#57514a');
    g.box(4, 18, 14, 26, 0, 10, BR, BR, BRr); g.poly([[3, 27, 10], [19, 27, 10], [19, 20, 15], [3, 20, 15]], SLATE);
    g.poly([[3, 13, 10], [3, 27, 10], [3, 20, 15]], shade(SLATE, .85));
    g.line([12, 8, 0], [16, 12, 34], '#2b2f36', 1.6); g.line([22, 8, 0], [16, 12, 34], '#2b2f36', 1.6);
    g.line([12, 16, 0], [16, 12, 34], '#2b2f36', 1.6); g.line([22, 16, 0], [16, 12, 34], '#2b2f36', 1.6);
    g.line([13, 9, 10], [21, 15, 10], '#2b2f36', 1); g.line([14, 10, 20], [19, 14, 20], '#2b2f36', 1);
    g.circle([16, 12, 35], 4, 'none', 'stroke="#2b2f36" stroke-width="1.6"'); g.circle([16, 12, 35], 1.2, '#E42127');
  },
  quarry: g => { // stone quarry (porphyry around Lessines): stepped pit + crane
    g.ground(40, 30);
    g.poly([[6, 6, 0], [34, 6, 0], [34, 24, 0], [6, 24, 0]], '#8f8a80'); g.poly([[10, 10, -.1], [30, 10, -.1], [30, 20, -.1], [10, 20, -.1]], '#6f6a62');
    g.box(28, 34, 2, 8, 0, 6, STONE, STONE, STONEr);
    g.line([31, 5, 6], [31, 5, 26], '#2b2f36', 1.6); g.line([31, 5, 26], [16, 14, 22], '#2b2f36', 1.4); g.line([16, 14, 22], [16, 14, 8], '#5a5a5a', .7);
    g.box(14.5, 17.5, 12.5, 15.5, 5, 8, '#c9a24a', '#b18b3a', '#9b7a33');
  },
  mill: g => { // brick tower mill with sails
    g.ground(30, 30);
    g.box(9, 21, 9, 21, 0, 26, '#efe3c8', '#efe3c8', '#d6c8a8');
    g.pyramid(8, 22, 8, 22, 26, 36, '#7a3b2a', '#5f2e21');
    g.poly([[13, 21, 0], [17, 21, 0], [17, 21, 7], [13, 21, 7]], '#5a3524');
    g.poly([[14, 21, 14], [16, 21, 14], [16, 21, 17], [14, 21, 17]], '#2b3440');
    const hub = [15, 23, 27];
    [[-16, 0, 16], [16, 0, -16], [-15, 0, -15], [15, 0, 15]].forEach(([dx, , dz], i) => {
      const end = [hub[0] + dx * .9, hub[1], hub[2] + (i < 2 ? dz : dz)];
      g.line(hub, end, '#6b4a2e', 1.4);
      const m = [(hub[0] + end[0]) / 2, hub[1], (hub[2] + end[2]) / 2];
      g.poly([[m[0] - 1.5, hub[1] + .1, m[2] - 1.5], [end[0], hub[1] + .1, end[2]], [end[0] + 2, hub[1] + .1, end[2] + 2], [m[0] + .5, hub[1] + .1, m[2] + .5]], 'rgba(255,253,242,.9)', 'stroke="#6b4a2e" stroke-width=".5"');
    });
    g.circle(hub, 1.8, '#2b2b2b');
  },
  church: g => { // nave + west tower with spire
    g.ground(40, 26);
    g.box(4, 30, 7, 19, 0, 14, STONE, STONE, STONEr);
    g.poly([[3, 20, 14], [31, 20, 14], [31, 13, 21], [3, 13, 21]], SLATE); g.poly([[31, 6, 14], [31, 20, 14], [31, 13, 21]], STONEr);
    [9, 15, 21].forEach(x => g.poly([[x, 19, 5], [x + 2.4, 19, 5], [x + 2.4, 19, 10], [x + 1.2, 19, 11.5], [x, 19, 10]], '#2b3440'));
    g.box(29, 37, 9, 17, 0, 26, STONE, STONE, STONEr);
    g.poly([[32, 17, 18], [34, 17, 18], [34, 17, 22], [33, 17, 23], [32, 17, 22]], '#2b3440');
    g.pyramid(28.5, 37.5, 8.5, 17.5, 26, 42, SLATE, shade(SLATE, .8));
    g.line([33, 13, 42], [33, 13, 46], '#c9a24a', 1); g.line([31.5, 13, 44.5], [34.5, 13, 44.5], '#c9a24a', 1);
  },
  castle: g => { // keep with crenellations + corner tower
    g.ground(40, 34);
    g.box(6, 30, 6, 28, 0, 8, STONE, STONE, STONEr);
    g.box(10, 24, 10, 24, 0, 22, STONE, STONE, STONEr);
    for (let x = 10; x < 24; x += 3) g.box(x, x + 1.6, 22.4, 24, 22, 24.5, STONE, STONE, STONEr);
    for (let y = 10; y < 24; y += 3) g.box(22.4, 24, y, y + 1.6, 22, 24.5, STONE, STONE, STONEr);
    g.poly([[15, 24, 12], [18, 24, 12], [18, 24, 17], [16.5, 24, 18.5], [15, 24, 17]], '#2b3440');
    g.box(27, 33, 23, 29, 0, 18, STONE, STONE, STONEr); g.pyramid(26.5, 33.5, 22.5, 29.5, 18, 27, SLATE, shade(SLATE, .8));
    g.poly([[16, 28, 0], [20, 28, 0], [20, 28, 6], [18, 28, 7.5], [16, 28, 6]], '#5a3524');
    g.line([31, 26, 27], [31, 26, 32], '#2b2b2b', .8); g.poly([[31, 26, 32], [35, 26, 30.8], [31, 26, 29.6]], '#E42127');
  },
  generic: g => { // memorial stone / monument
    g.ground(22, 22);
    g.box(6, 16, 6, 16, 0, 3, STONEr, STONE, STONEr);
    g.box(8.5, 13.5, 8.5, 13.5, 3, 18, STONE, STONE, STONEr);
    g.pyramid(8.5, 13.5, 8.5, 13.5, 18, 22, STONE, STONEr);
    g.poly([[9.5, 13.5, 9], [12.5, 13.5, 9], [12.5, 13.5, 11], [9.5, 13.5, 11]], '#c9a24a');
  },
};
LANDMARK_ART.heritage = g => { // old brick hall with stepped (Flemish) gable, e.g. a medieval hospital
  g.ground(38, 26);
  g.box(4, 30, 6, 20, 0, 13, BR, BR, BRr);
  g.poly([[3, 21, 13], [31, 21, 13], [31, 13, 22], [3, 13, 22]], '#7a3b2a');
  // stepped gable on the +x end
  g.poly([[30, 6, 13], [30, 20, 13], [30, 20, 15], [30, 17.5, 15], [30, 17.5, 18], [30, 15, 18], [30, 15, 22], [30, 11, 22], [30, 11, 18], [30, 8.5, 18], [30, 8.5, 15], [30, 6, 15]], BRr);
  g.poly([[30, 12, 15.5], [30, 14, 15.5], [30, 14, 19], [30, 12, 19]], '#2b3440');
  [7, 12, 17, 22].forEach(x => g.poly([[x, 20, 4], [x + 2.4, 20, 4], [x + 2.4, 20, 9], [x + 1.2, 20, 10.3], [x, 20, 9]], '#2b3440'));
  g.poly([[26, 20, 0], [28.6, 20, 0], [28.6, 20, 6], [26, 20, 6]], '#5a3524');
  g.line([10, 13, 22], [10, 13, 27], '#3a3a3a', 1.2); g.poly([[8.5, 13, 27], [11.5, 13, 27], [10, 13, 30]], '#7a3b2a');
};
LANDMARK_ART.mine_shaft = LANDMARK_ART.mine;
LANDMARK_ART.hospital = LANDMARK_ART.heritage;
LANDMARK_ART.windmill = LANDMARK_ART.mill;
LANDMARK_ART.chapel = LANDMARK_ART.church;
LANDMARK_ART.monument = LANDMARK_ART.generic;
const artCache = {};
export function landmarkSvg(type, scale = 1) { const a = landmarkArt(type); return `<svg viewBox="${a.vb.join(' ')}" width="${a.vb[2] * scale}" height="${a.vb[3] * scale}">${a.body}</svg>`; }
function landmarkArt(type) { const k = LANDMARK_ART[type] ? type : 'generic'; return artCache[k] || (artCache[k] = isoArt(LANDMARK_ART[k])); }

const LM_CSS = `
.lds-lm{position:relative;width:0;height:0;cursor:pointer;-webkit-tap-highlight-color:transparent;outline:none}
.lds-lm__body{position:absolute;left:0;top:0;transform-origin:0 0}
.lds-lm__art{position:absolute;display:block;filter:drop-shadow(0 0 1.2px #fff) drop-shadow(0 0 .8px #fff) drop-shadow(0 2px 2px rgba(0,0,0,.22))}
.lds-lm__label{position:absolute;transform:translate(-50%,0);white-space:nowrap;background:rgba(255,253,242,.94);color:#4a4733;
  font:600 11px/1.1 Inter,system-ui,-apple-system,"Segoe UI",Roboto,sans-serif;padding:3px 7px;border-radius:7px;border:1px solid #cfc8a6;pointer-events:none;transition:opacity .2s}
.lds-lm--hidelabel .lds-lm__label{opacity:0}
.lds-lm:focus-visible .lds-lm__label{box-shadow:0 0 0 2px #f6b54a}
`;

export function addLandmarks(map, landmarks, opts = {}) {
  injectCss();
  if (!document.getElementById('lds-lm-css')) { const st = document.createElement('style'); st.id = 'lds-lm-css'; st.textContent = LM_CSS; document.head.appendChild(st); }
  const ml = opts.maplibregl || (typeof window !== 'undefined' && window.maplibregl);
  if (!ml) throw new Error('addLandmarks: maplibregl not found, pass { maplibregl }');
  const ART = 0.85;   // smaller than stations: visually secondary
  const items = landmarks.map(lm => {
    const art = landmarkArt(lm.type);
    const w = art.vb[2] * ART, h = art.vb[3] * ART;
    const el = document.createElement('div');
    el.className = 'lds-lm'; el.tabIndex = 0; el.setAttribute('role', 'button'); el.setAttribute('aria-label', lm.name);
    // art stands on the point (bottom centre), label just below it
    el.innerHTML = `<div class="lds-lm__body"><svg class="lds-lm__art" viewBox="${art.vb.join(' ')}" width="${w}" height="${h}" style="left:${-w / 2}px;top:${-h * .88}px">${art.body}</svg>
      <div class="lds-lm__label" style="left:0;top:${h * .12 + 2}px"></div></div>`;
    el.querySelector('.lds-lm__label').textContent = lm.name;
    const fire = e => { e.stopPropagation(); opts.onSelect && opts.onSelect(lm); };
    el.addEventListener('click', fire);
    el.addEventListener('keydown', e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); fire(e); } });
    const marker = new ml.Marker({ element: el, anchor: 'center', pitchAlignment: 'viewport', rotationAlignment: 'viewport' }).setLngLat([lm.lng, lm.lat]).addTo(map);
    marker.getElement().style.zIndex = '500';   // below stations (1000+) and the train (5000)
    return { lm, el, marker, body: el.querySelector('.lds-lm__body') };
  });
  const minZoom = opts.minZoom ?? 11.5, labelZoom = opts.labelZoom ?? 13.2;
  function onZoom() {
    const z = map.getZoom();
    const s = zoomScale(z) * (map.getPitch() < 15 ? 0.8 : 1);
    items.forEach(it => {
      it.body.style.transform = `scale(${s})`;
      it.el.style.display = z < minZoom ? 'none' : '';
      it.el.classList.toggle('lds-lm--hidelabel', z < labelZoom);
    });
  }
  map.on('zoom', onZoom); map.on('pitchend', onZoom); onZoom();
  return {
    remove() { map.off('zoom', onZoom); map.off('pitchend', onZoom); items.forEach(i => i.marker.remove()); },
    getElement(id) { return items.find(i => i.lm.id === id)?.el; },
  };
}
