// 페이퍼 로드트립 — a paper camper van drives a winding road; the world pops up around it as it arrives.
// Built on the xikhar/papercraft kit (MIT): harness.js + lib/ as they are, this scene is our own.
//
// PAPER SPEC
// BRIEF    a road-trip mood film: a small camper van drives through meadow -> pine forest -> mountains & lake, and
//          the models (hills, trees, mountains, animals) fold up out of the printed page as the van approaches.
//          Ends at a lakeside camp at golden hour. 24 s, 16:9, felt-piano score.
// SUBJECT  the coral & cream van (what the eye follows), always mid-frame; the world rises ahead of it on the right.
// PALETTE  ground sage/straw #d3cc9f #bcc08a, forest moss #9fa877, rocky straw #cdbb94; road taupe #8a7f73 with a cream
//          shoulder; lead family greens #7ea05a #3f6a4c; accents van coral #d9583b, mustard #e0a63c; blue-grey
//          mountains #7d8fa6 with cream snow; ink #3a2412.
// LIGHT    day key from the left (harness default), mixing to 'golden' from 13 s.
// LENS     fov 28, pitch 41 -> 45, focus on the van; big blurred bushes overlap the bottom edge.
// LAYOUT   the road runs left -> right (+x) with two gentle bends; tall things behind it, only low things in front
//          of it (sheep, flowers, rocks) so the van is never hidden; landmarks: barn & farmhouse, deer glade,
//          mountain range, lake + camp.
// MOTION   van pops up first (0.4 s), its ring rises 0.9-2 s, then each piece rises when the van is ~15 units away.
// LIFE     a flock of birds, butterflies, drifting petals, cloud shadows.
import * as P2 from 'papercraft/lib/paperkit-2d.js';
import { makeCard, clusterLayout } from 'papercraft/lib/paperkit-3d.js';
import * as EX from 'papercraft/examples/countryside.js';
import { boxHouse } from 'papercraft/examples/built-ground.js';
import { createLife } from 'papercraft/lib/paper-life.js';
import { glideSchedule, smootherstep, checkContinuity } from 'papercraft/lib/paper-motion.js';
import { renderScoreOffline } from 'papercraft/lib/paper-music.js';
import { createHarness } from './harness.js';

const C = {
  ground: '#cfcca2', meadowA: '#b8c08e', meadowB: '#c8c79c', forestA: '#9fa877', forestB: '#8e9a6c', rockyA: '#c2c4a4', rockyB: '#b7b89a',
  road: '#8a7f73', roadEdge: '#efe3c3', roadLine: '#f4e7c4',
  leafA: '#7ea05a', leafB: '#a7b45a', leafC: '#d0913a', pine: '#3f6a4c', pineB: '#56794a', bush: '#4f8a6a', bushB: '#93a356',
  trunk: '#6e4429', ink: '#3a2412', stone: '#b8a68a', snow: '#f3ece0', mtnA: '#6f829c', mtnB: '#8b9ab0', mtnC: '#a9b2bb',
  van: '#d9583b', vanCream: '#f2e3c4', vanWin: '#6d98a0', vanTrim: '#3b2b22', chrome: '#cfc6b2', mustard: '#e0a63c', teal: '#3f7a78',
  sheep: '#f1e8d6', wool2: '#e4d9c3', face: '#3a2c26', deer: '#b5713f', goat: '#d9cfbd', water: '#6fa3a6', waterDeep: '#4f8588',
  tent: '#e2a33b', tentB: '#c7612f', barn: '#b9443a', flowerA: '#e9c446', flowerB: '#e27a8a',
};

// ---- the road: a gentle double bend along +x ----------------------------------------------------------------------
const roadZ = (x) => 2.4 * Math.sin(x * 0.035 + 0.4) + 1.4 * Math.sin(x * 0.083 + 2.1);
const roadSlope = (x) => (roadZ(x + 0.25) - roadZ(x - 0.25)) / 0.5;
const ROAD_HALF = 2.3;
const X0 = 0, X1 = 170, D = 24;                       // the van's start, stop, the film's length
const biome = (x) => (x < 50 ? 'meadow' : x < 112 ? 'forest' : 'mountain');
const LAKE = { x: 192, z: -10.5, rx: 11, rz: 4.2 };
const CAMP = { x: 177, dz: -5.2 };

const H = createHarness({
  ground: C.ground, autoOpen: false, roam: true, crossTurn: 24,
  view: { pitch: 41, dist: 36, target: [X0 + 4, 1.5, roadZ(X0) - 2] },
  bounds: { x0: -45, x1: 245, z0: -48, z1: 32 },
});

// ---- the van's drive and the camera -------------------------------------------------------------------------------
const glide = glideSchedule({ duration: D, fps: 60, holdStart: 1.7, easeIn: 2.4, easeOut: 3.2, holdEnd: 3.6 });
const vanX = (t) => X0 + (X1 - X0) * glide(t);
const endK = (t) => smootherstep(18.8, 23.6, t);       // the closing pull-back
const cam = (t) => {
  const vx = vanX(t), e = endK(t), open = smootherstep(0.3, 3.6, t);
  const tgt = [vx + 4 + 4.5 * e, 1.4, roadZ(vx) - 2 - 3.5 * e];
  const dist = 30 + 6 * open + 15 * e, pitchDeg = 41 + 4 * e, azim = -0.1 + 0.16 * (t / D);
  const p = pitchDeg * Math.PI / 180, hz = dist * Math.cos(p);
  const pos = [tgt[0] + Math.sin(azim) * hz, tgt[1] + dist * Math.sin(p), tgt[2] + Math.cos(azim) * hz];
  return { tgt, pos, dist, pitchDeg, yaw: azim };
};
{ const chk = checkContinuity(cam, { duration: D, fps: 30, maxPosStep: 1.2 }); if (!chk.ok) console.warn('camera path jumps', chk.issues.slice(0, 5)); }

// ---- the printed ground -------------------------------------------------------------------------------------------
const roadPts = []; for (let x = H.bounds.x0 - 4; x <= H.bounds.x1 + 4; x += 0.5) roadPts.push([x, roadZ(x)]);
const regionPts = (xa, xb, seed) => {                     // a band across the whole sheet with torn, wavy ends
  const L = [], R = [];
  for (let z = H.bounds.z0 - 6; z <= H.bounds.z1 + 6; z += 1) {
    L.push([xa + 3 * Math.sin(z * 0.21 + seed) + 1.6 * Math.sin(z * 0.53 + seed * 2), z]);
    R.push([xb + 3 * Math.sin(z * 0.19 + seed * 3) + 1.6 * Math.sin(z * 0.47 + seed), z]);
  }
  return [...L, ...R.reverse()];
};
H.printGround(({ g, ppu, X, Z, rnd, washes, torn, bandOf, drifts, water, W }) => {
  washes([C.meadowA, C.meadowA, C.meadowB, C.meadowB, '#c9c08e']);
  torn(regionPts(48, 116, 1.3), P2.rgba(C.forestA, 0.85));           // the forest floor
  torn(regionPts(64, 108, 2.1), P2.rgba(C.forestB, 0.55));
  torn(regionPts(110, 260, 0.7), P2.rgba(C.rockyA, 0.9));            // the mountain foothills
  // field patches in the meadow: torn ochre paper with furrows
  for (const [fx, fz, fw, fd, fa, col] of [[6, -13, 14, 7, 0.12, '#d8bd6e'], [-26, -9, 11, 6, -0.2, '#c9b56a'], [38, -15, 12, 6, -0.1, '#b9b46c']]) {
    const ca = Math.cos(fa), sa = Math.sin(fa), corner = ([u, v]) => [fx + u * ca - v * sa, fz + u * sa + v * ca];
    torn([[-fw / 2, -fd / 2], [fw / 2, -fd / 2], [fw / 2, fd / 2], [-fw / 2, fd / 2]].map(corner), P2.rgba(col, 0.85));
    g.save(); g.translate(X(fx), Z(fz)); g.rotate(fa); g.strokeStyle = P2.rgba(P2.shade(col, -0.3), 0.45); g.lineWidth = 0.22 * ppu;
    for (let k = -fd / 2 + 0.7; k < fd / 2 - 0.4; k += 0.9) { g.beginPath(); g.moveTo((-fw / 2 + 0.6) * ppu, k * ppu); g.lineTo((fw / 2 - 0.6) * ppu, (k + 0.2) * ppu); g.stroke(); }
    g.restore();
  }
  // grass ticks, flowers in the meadow, needles in the forest, pebbles in the foothills: gathered in drifts
  drifts((px, py) => {
    const x = px / ppu + H.bounds.x0, b = biome(x + (rnd() - 0.5) * 8);
    if (b === 'meadow' && rnd() < 0.3) { g.fillStyle = [C.flowerA, C.flowerB, '#f3e6c8'][Math.floor(rnd() * 3)]; for (let q = 0; q < 5; q++) { const t = q / 5 * 6.283; g.beginPath(); g.arc(px + Math.cos(t) * 2.2, py + Math.sin(t) * 2.2, 1.6, 0, 7); g.fill(); } return; }
    if (b === 'mountain' && rnd() < 0.5) { g.fillStyle = P2.rgba(rnd() < 0.5 ? '#8f8270' : '#efe4cc', 0.7); g.beginPath(); g.ellipse(px, py, 2.4, 1.7, rnd() * 3, 0, 7); g.fill(); return; }
    g.strokeStyle = P2.rgba(b === 'forest' ? (rnd() < 0.5 ? '#4f6b44' : '#7a6a3e') : (rnd() < 0.5 ? '#6c7c4a' : '#8d9a58'), 0.75); g.lineWidth = 1.5;
    g.beginPath(); g.moveTo(px, py); g.lineTo(px + (rnd() - 0.5) * 3, py - 5 - rnd() * 5); g.stroke();
  }, { n: 26000 });
  // the lake below the mountains
  const lakePts = Array.from({ length: 48 }, (_, i) => { const a = i / 48 * Math.PI * 2, w = 1 + 0.08 * Math.sin(a * 3 + 1) + 0.05 * Math.sin(a * 5); return [LAKE.x + Math.cos(a) * LAKE.rx * w, LAKE.z + Math.sin(a) * LAKE.rz * w]; });
  water(lakePts, { colors: [C.water, C.waterDeep], rim: '#efe4c8', foam: 'rgba(250,244,228,0.7)', flow: 0.1 });
  // the road: a pale torn shoulder, the taupe road sheet, a darker worn middle, cream dashes
  torn(bandOf(roadPts, ROAD_HALF + 0.6), C.roadEdge);
  torn(bandOf(roadPts, ROAD_HALF), C.road, 'rgba(250,240,220,0.45)');
  g.lineCap = 'round';
  for (let x = H.bounds.x0; x < H.bounds.x1; x += 2.6) {
    g.strokeStyle = P2.rgba(C.roadLine, 0.9); g.lineWidth = 0.2 * ppu;
    g.beginPath(); g.moveTo(X(x), Z(roadZ(x))); g.lineTo(X(x + 1.3), Z(roadZ(x + 1.3))); g.stroke();
  }
  for (let k = 0; k < 2600; k++) {                                   // grit on the road
    const x = H.bounds.x0 + rnd() * (H.bounds.x1 - H.bounds.x0), z = roadZ(x) + (rnd() - 0.5) * 2 * (ROAD_HALF - 0.3);
    g.fillStyle = rnd() < 0.6 ? P2.rgba('#5f564c', 0.5) : P2.rgba('#efe3c8', 0.5);
    g.beginPath(); g.ellipse(X(x), Z(z), 0.07 * ppu, 0.05 * ppu, rnd() * 3, 0, 7); g.fill();
  }
});

// ---- the pieces -----------------------------------------------------------------------------------------------------
let rnd = P2.rng(11);
const between = (a, b) => a + rnd() * (b - a);
const D2 = P2.draw2;
const mound = (w, h, lobes = 7, depth = 0.18) => P2.shape.mound(rnd, { w, h, lobes, depth });
const domeOutline = (w, h, n = 24) => { const p = [[-w / 2, 0], [w / 2, 0]]; for (let i = 1; i < n; i++) { const a = (i / n) * Math.PI; p.push([Math.cos(a) * w / 2, Math.sin(a) * h]); } return p; };
const peak = (w, h, lean = 0.15, bumps = 0) => { const p = [[w / 2, 0]]; for (let i = 1; i < 36; i++) { const t = i / 36, x = w / 2 - t * w, k = Math.min(1, Math.abs(x / (w / 2) - lean)); p.push([x, h * (1 - Math.pow(k, 1.5)) * (0.94 + 0.06 * Math.sin(t * 13 + bumps))]); } p.push([-w / 2, 0]); return p; };

const paintMountain = (col, snow = true) => (P) => {
  const { box } = P, cx = box.x0 + box.w * 0.5;
  P.gradient(P2.shade(col, 0.14), P2.shade(col, -0.08), 0.5); P.felt(0.5);
  P.layer((g) => { g.fillStyle = P2.shade(col, -0.22); g.beginPath(); g.moveTo(cx + box.w * 0.02, box.y1 + 0.2); g.lineTo(box.x1 + 0.2, box.y0 - 0.2); g.lineTo(cx + box.w * 0.08, box.y0 - 0.2); g.lineTo(cx + box.w * 0.12, box.y0 + box.h * 0.45); g.closePath(); g.fill(); }, P2.shade(col, -0.22), { lip: 0.7 });
  if (snow) P.layer((g) => {
    const y = box.y1 - box.h * 0.3; g.fillStyle = C.snow; g.beginPath(); g.moveTo(box.x0 - 0.5, box.y1 + 1); g.lineTo(box.x1 + 0.5, box.y1 + 1); g.lineTo(box.x1 + 0.5, y);
    for (let i = 0; i <= 12; i++) { const x = box.x1 - (i / 12) * box.w; g.lineTo(x, y + (i % 2 ? -box.h * 0.07 : box.h * 0.02)); }
    g.closePath(); g.fill();
  }, C.snow, { lip: 0.8 });
  P.marks('tick', { color: P2.shade(col, -0.4), alpha: 0.3, size: 0.04, angle: 0.9 });
};
const paintSpire = (col) => (P) => {
  const { box } = P;
  P.gradient(P2.shade(col, 0.16), P2.shade(col, -0.08), 0.5); P.felt(0.5);
  P.layer((g) => { g.fillStyle = P2.shade(col, -0.24); g.beginPath(); g.moveTo(box.x0 + box.w * 0.52, box.y1); g.lineTo(box.x1 + 0.1, box.y0 - 0.1); g.lineTo(box.x0 + box.w * 0.42, box.y0 - 0.1); g.closePath(); g.fill(); }, P2.shade(col, -0.24), { lip: 0.7 });
  P.marks('tick', { color: P2.shade(col, -0.4), alpha: 0.35, size: 0.05, angle: 0.9 });
};

// animals, drawn and printed as layered cut paper (each faces +x, the way the van drives)
const sheep = () => P2.drawnPiece((g, ink) => {
  g.fillStyle = ink(C.face); for (const x of [-0.6, -0.3, 0.35, 0.6]) D2.rect(g, x - 0.08, 0, 0.16, 0.7, 0.05);
  g.fillStyle = ink(C.sheep); D2.ell(g, 0, 1.0, 0.85, 0.5); D2.ell(g, -0.6, 1.08, 0.38, 0.38); D2.ell(g, -0.1, 1.32, 0.45, 0.32); D2.ell(g, 0.42, 1.12, 0.4, 0.38);
  g.fillStyle = ink(C.wool2, 'print'); for (const [x, y] of [[-0.45, 0.9], [0.05, 1.05], [0.35, 0.85], [-0.15, 1.3]]) D2.ell(g, x, y, 0.13, 0.09);
  g.fillStyle = ink(C.face); D2.ell(g, 0.95, 1.18, 0.3, 0.22, -0.4); D2.ell(g, 0.78, 1.38, 0.16, 0.08, 0.4);
  g.fillStyle = ink('#f3ead6', 'print'); D2.ell(g, 1.02, 1.24, 0.05, 0.05);
}, { w: 2.6, h: 1.9, name: 'sheep' });
const cow = () => P2.drawnPiece((g, ink) => {
  const hide = '#efe6d6', spot = rnd() < 0.5 ? '#6a4a32' : '#3e3028';
  g.fillStyle = ink(P2.shade(hide, -0.12)); for (const x of [-0.95, -0.65, 0.55, 0.85]) D2.rect(g, x - 0.12, 0, 0.24, 0.9, 0.06);
  g.fillStyle = ink(hide); D2.rect(g, -1.25, 0.75, 2.35, 1.15, 0.45); D2.rect(g, -1.42, 1.1, 0.22, 0.75, 0.08);
  g.fillStyle = ink(spot, 'print'); D2.ell(g, -0.6, 1.35, 0.35, 0.28); D2.ell(g, 0.25, 1.55, 0.3, 0.22); D2.ell(g, 0.5, 1.05, 0.22, 0.18);
  g.fillStyle = ink(hide); D2.rect(g, 0.95, 1.4, 0.62, 0.72, 0.22);
  g.fillStyle = ink('#e3a899'); D2.rect(g, 1.2, 1.38, 0.42, 0.3, 0.12);
  g.fillStyle = ink('#f0dcb0'); D2.poly(g, [[1.0, 2.05], [0.88, 2.35], [1.12, 2.1]]); D2.poly(g, [[1.4, 2.05], [1.55, 2.35], [1.5, 2.05]]);
  g.fillStyle = ink(spot); D2.ell(g, 0.92, 1.92, 0.18, 0.09, 0.3);
  g.fillStyle = ink('#2a1608', 'print'); D2.ell(g, 1.3, 1.85, 0.05, 0.05);
}, { w: 3.4, h: 2.5, name: 'cow' });
const deer = () => P2.drawnPiece((g, ink) => {
  g.fillStyle = ink(P2.shade(C.deer, -0.15)); for (const x of [-0.6, -0.38, 0.42, 0.62]) D2.rect(g, x - 0.08, 0, 0.16, 1.15, 0.05);
  g.fillStyle = ink(C.deer); D2.ell(g, 0, 1.35, 0.85, 0.42);
  D2.poly(g, [[0.5, 1.4], [0.85, 2.3], [1.1, 2.2], [0.82, 1.3]]);
  D2.ell(g, 1.05, 2.3, 0.3, 0.2, -0.3);
  g.fillStyle = ink('#f1e2c4', 'print'); D2.ell(g, -0.1, 1.12, 0.55, 0.13); for (const [x, y] of [[-0.4, 1.5], [-0.1, 1.6], [0.2, 1.5], [-0.25, 1.35]]) D2.ell(g, x, y, 0.06, 0.06);
  g.fillStyle = ink('#f1e2c4'); D2.ell(g, -0.85, 1.45, 0.14, 0.18);
  g.fillStyle = ink(C.deer); D2.ell(g, 0.82, 2.5, 0.16, 0.08, 0.6);
  g.fillStyle = ink('#e8d3a8'); D2.poly(g, [[0.95, 2.45], [0.8, 3.0], [0.92, 3.02], [1.0, 2.78], [1.15, 2.95], [1.22, 2.88], [1.05, 2.45]]);
  g.fillStyle = ink('#2a1608', 'print'); D2.ell(g, 1.12, 2.34, 0.05, 0.05); D2.ell(g, 1.33, 2.24, 0.05, 0.04);
}, { w: 2.8, h: 3.2, name: 'deer' });
const goat = () => P2.drawnPiece((g, ink) => {
  g.fillStyle = ink(P2.shade(C.goat, -0.2)); for (const x of [-0.5, -0.25, 0.3, 0.52]) D2.rect(g, x - 0.08, 0, 0.16, 0.75, 0.05);
  g.fillStyle = ink(C.goat); D2.ell(g, 0, 0.98, 0.72, 0.4); D2.poly(g, [[0.45, 1.05], [0.75, 1.65], [0.98, 1.55], [0.72, 0.95]]); D2.ell(g, 0.92, 1.62, 0.25, 0.18, -0.5);
  g.fillStyle = ink('#7a5a3a'); D2.poly(g, [[0.78, 1.75], [0.55, 2.05], [0.62, 2.1], [0.9, 1.82]]);
  g.fillStyle = ink(P2.shade(C.goat, -0.25)); D2.poly(g, [[1.0, 1.45], [1.02, 1.2], [1.1, 1.42]]);
  g.fillStyle = ink(P2.shade(C.goat, -0.12), 'print'); D2.rect(g, -0.6, 0.9, 1.1, 0.08);
  g.fillStyle = ink('#2a1608', 'print'); D2.ell(g, 0.98, 1.68, 0.04, 0.04);
}, { w: 2.4, h: 2.2, name: 'goat' });
const rabbit = () => P2.drawnPiece((g, ink) => {
  const fur = '#a88a6e';
  g.fillStyle = ink(fur); D2.ell(g, 0, 0.35, 0.42, 0.33); D2.ell(g, 0.32, 0.65, 0.2, 0.18);
  D2.ell(g, 0.22, 1.0, 0.07, 0.26, 0.2); D2.ell(g, 0.36, 1.0, 0.07, 0.26, -0.15);
  g.fillStyle = ink('#f3ead6'); D2.ell(g, -0.42, 0.42, 0.11, 0.11);
  g.fillStyle = ink('#2a1608', 'print'); D2.ell(g, 0.38, 0.7, 0.04, 0.04);
}, { w: 1.2, h: 1.4, name: 'rabbit' });
const tent = () => P2.drawnPiece((g, ink) => {
  g.fillStyle = ink(C.tent); D2.poly(g, [[-1.6, 0], [1.6, 0], [0, 2.3]]);
  g.fillStyle = ink(C.tentB); D2.poly(g, [[0, 2.3], [1.6, 0], [0.35, 0]]);
  g.fillStyle = ink('#3a2a22'); D2.poly(g, [[-0.5, 0], [0.4, 0], [-0.05, 1.3]]);
  g.fillStyle = ink('#f3e6c8', 'print'); D2.rect(g, -1.2, 0.35, 2.4, 0.1);
  g.fillStyle = ink('#6e4429'); D2.rect(g, -0.05, 2.15, 0.1, 0.35);
}, { w: 3.4, h: 2.6, name: 'tent' });
const campfire = () => P2.drawnPiece((g, ink) => {
  g.fillStyle = ink('#6e4429'); D2.poly(g, [[-0.8, 0], [-0.62, 0], [0.75, 0.32], [0.6, 0.42]]); D2.poly(g, [[0.8, 0], [0.62, 0], [-0.75, 0.32], [-0.6, 0.42]]);
  g.fillStyle = ink('#e2552e'); D2.poly(g, [[-0.42, 0.18], [0.42, 0.18], [0.3, 0.7], [0.12, 0.55], [0, 1.15], [-0.18, 0.6], [-0.32, 0.75]]);
  g.fillStyle = ink('#f2b33a'); D2.poly(g, [[-0.22, 0.2], [0.24, 0.2], [0.12, 0.6], [0, 0.85], [-0.12, 0.55]]);
  g.fillStyle = ink('#fbe7a8'); D2.ell(g, 0, 0.3, 0.1, 0.14);
}, { w: 1.8, h: 1.3, name: 'campfire' });
const signpost = () => P2.drawnPiece((g, ink) => {
  g.fillStyle = ink('#8a5634'); D2.rect(g, -0.08, 0, 0.16, 2.6, 0.04);
  g.fillStyle = ink(C.mustard); D2.poly(g, [[-0.9, 1.75], [0.7, 1.75], [1.0, 2.05], [0.7, 2.35], [-0.9, 2.35]]);
  g.fillStyle = ink(C.teal); D2.poly(g, [[0.9, 1.0], [-0.7, 1.0], [-1.0, 1.3], [-0.7, 1.6], [0.9, 1.6]]);
  g.fillStyle = ink('#f3e6c8', 'print'); D2.rect(g, -0.6, 2.0, 1.1, 0.08); D2.rect(g, -0.5, 1.25, 1.1, 0.08);
}, { w: 2.2, h: 2.7, name: 'signpost' });

const K = {
  tree: () => { const h = between(6.5, 8.5), w = h * between(0.74, 0.86); return [P2.roughen(EX.shape.tree(rnd, { w, h, lobes: 7 + Math.floor(rnd() * 3), canopy: 0.74, trunk: 0.24 }), rnd), EX.paintTree({ leaf: [C.leafA, C.leafB, C.leafA, C.leafC][Math.floor(rnd() * 4)], trunk: C.trunk, ink: C.ink }, { trunkTop: 0.26 })]; },
  pine: () => { const h = between(7.5, 10.5); return [P2.roughen(EX.shape.pine(rnd, { w: h * 0.56, h }), rnd), EX.paintPine({ leaf: rnd() < 0.6 ? C.pine : C.pineB, trunk: C.trunk, ink: C.ink })]; },
  smallPine: () => { const h = between(4.5, 6); return [P2.roughen(EX.shape.pine(rnd, { w: h * 0.58, h, tiers: 3 }), rnd), EX.paintPine({ leaf: C.pineB, trunk: C.trunk, ink: C.ink }, { tiers: 3 })]; },
  bush: () => { const w = between(4, 5.5), col = rnd() < 0.55 ? C.bush : C.bushB; return [P2.roughen(mound(w, w * 0.58, 8, 0.14), rnd), EX.paintBush({ leaf: col }, { bands: 2 })]; },
  flowers: () => [P2.roughen(mound(5, 1.8, 11, 0.25), rnd), EX.paintBush({ leaf: '#6f8f5a' }, { bands: 0, flowers: true, motifs: false })],
  tuft: () => [P2.shape.mound(rnd, { w: 3.2, h: 2.3, lobes: 7, depth: 0.42 }), EX.paintBush({ leaf: '#8f9c5c' }, { bands: 2, flowers: false, motifs: false })],
  fern: () => [P2.shape.mound(rnd, { w: 3.4, h: 2.6, lobes: 9, depth: 0.45 }), EX.paintBush({ leaf: '#5a7a48' }, { bands: 1, flowers: false, motifs: false })],
  rock: () => { const w = between(3.2, 4.6); return [P2.roughen(mound(w, w * 0.55, 4, 0.1), rnd), EX.paintRock({ stone: C.stone, ink: C.ink })]; },
  mushroom: () => [EX.props.mushroom(between(1.8, 2.3)), EX.paintMushroom()],
  hay: () => [P2.roughen(domeOutline(3.2, 2.3), rnd), (P) => { const c = '#dcb055'; P.gradient(P2.shade(c, 0.15), P2.shade(c, -0.18), 0.5); P.marks('hatch', { color: P2.shade(c, -0.4), alpha: 0.4, size: 0.05, angle: 0.5 }); P.marks('hatch', { color: P2.shade(c, 0.35), alpha: 0.35, size: 0.07, angle: -0.4 }); P.innerShade(P2.shade(c, -0.6), { alpha: 0.4, blurPx: 8 }); }],
  fence: () => [EX.shape.fence({ w: 5.4, h: 1.9, pickets: 6 }), EX.paintWood({ wood: '#b07a48' }, { planks: 1 })],
  sheep, cow, deer, goat, rabbit, signpost,
  fox: () => EX.critter.fox(2.0),
  stump: () => [P2.fromDrawing((g) => { D2.rect(g, -0.9, 0, 1.8, 0.55, 0.12); D2.ell(g, 0, 0.55, 0.9, 0.18); }, { w: 2.0, h: 0.8, name: 'log' }), EX.paintWood({ wood: '#8a5634' }, { planks: 2 })],
};
const CROSS = { tree: true, pine: true, smallPine: true };
const SWAY = { tree: 0.8, pine: 0.5, smallPine: 0.5, bush: 0.5, flowers: 0.6, tuft: 0.6, fern: 0.6 };
const N_VAR = { tree: 6, pine: 6, smallPine: 4, bush: 5, flowers: 4, tuft: 3, fern: 3, rock: 4, mushroom: 3, hay: 2, fence: 2, sheep: 3, cow: 3, deer: 3, goat: 3, rabbit: 2, fox: 1, signpost: 1 };
// print each kind a few times and stamp those prints on many cards (a forest from a handful of prints)
const LIB = {};
for (const [k, n] of Object.entries(N_VAR)) LIB[k] = Array.from({ length: n }, () => { const [pts, paint] = K[k](); return { pts, paint, mat: H.printed(pts, paint, { cross: !!CROSS[k] }) }; });

const pieces = [];                                       // every piece and where it stands: its rise is timed from x
const track = (h, x, z, o = {}) => { pieces.push({ h, x, z, ...o }); return h; };
const place = (k, x, z, o = {}) => {
  const v = LIB[k][Math.floor(rnd() * LIB[k].length)];
  const yaw = o.yaw ?? (CROSS[k] ? (rnd() < 0.5 ? -1 : 1) * between(0.36, 0.52) : (rnd() - 0.5) * 0.45);   // the camera always looks from +z
  const h = H.popup(v.pts, v.paint, { x, z, materials: v.mat, cross: CROSS[k] || false, scale: o.scale ?? between(0.86, 1.12), sway: o.sway ?? SWAY[k] ?? 0, yaw });
  return track(h, x, z, o);
};
const keepOut = [], mark = (x, z, r) => keepOut.push([x, z, r]);
const free = (x, z, m = 0) => keepOut.every(([kx, kz, r]) => Math.hypot(x - kx, z - kz) > r + m);
const inLake = (x, z, k = 1.25) => ((x - LAKE.x) / (LAKE.rx * k)) ** 2 + ((z - LAKE.z) / (LAKE.rz * k)) ** 2 < 1;
const flowerSpots = [];

// ---- the van: a box of printed cards (sides, nose, tail, roof), wheels that turn, luggage on the rack ---------------
const VL = 6.2, VD = 2.5, VB = 0.58, VT = 3.35, T = 0.07;    // length, depth, body bottom / top, card thickness
const vanOpts = { paper: H.paper, thickness: T, edgeWidth: 0.05, pxPerUnit: 72, effects: 1 };
const vanSide = P2.drawnPiece((g, ink) => {
  g.fillStyle = ink(C.van); D2.rect(g, -VL / 2, VB, VL, VT - VB, 0.6);
  g.fillStyle = ink(C.vanCream); D2.rect(g, -VL / 2 + 0.05, 1.95, VL - 0.1, VT - 1.95 - 0.05, 0.55);
  g.fillStyle = ink(C.van); D2.rect(g, -VL / 2 + 0.05, 1.82, VL - 0.1, 0.22, 0.05);
  g.fillStyle = ink(C.vanWin); D2.rect(g, -2.65, 2.25, 1.15, 0.78, 0.14); D2.rect(g, -1.3, 2.25, 1.15, 0.78, 0.14); D2.rect(g, 0.05, 2.25, 1.0, 0.78, 0.14);
  D2.poly(g, [[1.35, 2.25], [2.6, 2.25], [2.85, 2.6], [2.85, 3.0], [1.35, 3.0]]);
  g.fillStyle = ink('#a9c6c4', 'print'); for (const x of [-2.5, -1.15, 0.2, 1.5]) D2.poly(g, [[x, 2.35], [x + 0.18, 2.35], [x + 0.5, 2.9], [x + 0.32, 2.9]]);
  g.fillStyle = ink(P2.shade(C.van, -0.25), 'print'); D2.rect(g, 1.25, 0.75, 0.05, 1.05); D2.rect(g, 0.05, 0.75, 0.05, 1.05); D2.rect(g, 0.55, 1.35, 0.35, 0.07);
  g.fillStyle = ink(C.chrome); D2.rect(g, -VL / 2 - 0.12, VB - 0.02, 0.6, 0.28, 0.08); D2.rect(g, VL / 2 - 0.48, VB - 0.02, 0.6, 0.28, 0.08);
  g.fillStyle = ink('#fbe7a8'); D2.ell(g, VL / 2 - 0.2, 1.25, 0.16, 0.2);
  g.fillStyle = ink('#c8452d'); D2.rect(g, -VL / 2 - 0.02, 1.1, 0.16, 0.36, 0.05);
  g.fillStyle = ink(C.vanTrim, 'print'); D2.ell(g, -1.85, VB + 0.05, 0.78, 0.5); D2.ell(g, 1.85, VB + 0.05, 0.78, 0.5);
  g.fillStyle = ink(C.mustard, 'print'); D2.rect(g, -VL / 2 + 0.3, 1.55, VL - 0.6, 0.09);
}, { w: VL + 0.6, h: VT + 0.1, name: 'van side' });
const wheelArt = P2.drawnPiece((g, ink) => {
  g.fillStyle = ink('#33261e'); D2.ell(g, 0, 0.6, 0.6, 0.6);
  g.fillStyle = ink(C.chrome); D2.ell(g, 0, 0.6, 0.32, 0.32);
  g.fillStyle = ink('#7a6c5c', 'print'); for (let i = 0; i < 4; i++) { const a = i * Math.PI / 2; D2.ell(g, Math.cos(a) * 0.18, 0.6 + Math.sin(a) * 0.18, 0.06, 0.06); }
  g.fillStyle = ink('#f3e6c8', 'print'); D2.ell(g, 0, 0.6, 0.07, 0.07);
}, { w: 1.3, h: 1.3, name: 'wheel' });
const plain = (c, c2 = null) => (P) => { P.gradient(P2.shade(c, 0.08), P2.shade(c, -0.1), 0.5); if (c2) P.draw((g) => { const { box } = P; g.fillStyle = c2; g.fillRect(box.x0 - 1, box.y0 + box.h * 0.48, box.w + 2, box.h); }); P.felt(); P.innerShade(P2.shade(c, -0.5), { alpha: 0.25, blurPx: 8 }); };
const vanNose = P2.drawnPiece((g, ink) => {
  g.fillStyle = ink(C.van); D2.rect(g, -VD / 2, VB, VD, VT - VB, 0.4);
  g.fillStyle = ink(C.vanCream); D2.rect(g, -VD / 2 + 0.05, 1.95, VD - 0.1, VT - 2.0, 0.35);
  g.fillStyle = ink(C.vanWin); D2.rect(g, -1.0, 2.25, 2.0, 0.78, 0.14);
  g.fillStyle = ink('#fbe7a8'); D2.ell(g, -0.78, 1.25, 0.2, 0.2); D2.ell(g, 0.78, 1.25, 0.2, 0.2);
  g.fillStyle = ink(C.chrome); D2.rect(g, -VD / 2 - 0.05, VB - 0.02, VD + 0.1, 0.28, 0.08);
  g.fillStyle = ink(C.vanCream); D2.ell(g, 0, 1.45, 0.3, 0.3);
}, { w: VD + 0.3, h: VT + 0.1, name: 'van nose' });
const luggage = P2.drawnPiece((g, ink) => {
  g.fillStyle = ink(C.vanTrim); D2.rect(g, -2.6, 0, 5.0, 0.14, 0.04); D2.rect(g, -2.4, 0, 0.12, 0.35); D2.rect(g, 2.2, 0, 0.12, 0.35);
  g.fillStyle = ink(C.mustard); D2.rect(g, -2.1, 0.1, 1.6, 0.75, 0.12);
  g.fillStyle = ink(C.teal); D2.rect(g, -0.35, 0.1, 1.2, 0.6, 0.25);
  g.fillStyle = ink('#f3e6c8'); D2.ell(g, -0.3, 0.98, 2.4, 0.2);
  g.fillStyle = ink('#c8452d', 'print'); D2.rect(g, -2.5, 0.95, 4.4, 0.06);
  g.fillStyle = ink('#8a5a2a', 'print'); D2.rect(g, -1.35, 0.4, 0.1, 0.4); D2.rect(g, 0.2, 0.35, 0.08, 0.3);
}, { w: 5.4, h: 1.3, name: 'luggage' });
const vanGroup = new H.THREE.Group(), vanBody = new H.THREE.Group(); vanGroup.add(vanBody);
const vcard = ([pts, paint], o) => { const m = makeCard(pts, { ...vanOpts, paint, seed: o.seed, back: o.back ?? 'kraft', folds: o.folds ?? [] }); m.position.set(o.x || 0, o.y || 0, o.z || 0); m.rotation.set(o.rx || 0, o.ry || 0, 0); (o.parent || vanBody).add(m); return m; };
vcard(vanSide, { z: VD / 2, seed: 501 });
vcard([vanSide[0].map(([x, y]) => [-x, y]).reverse(), plain(C.van, C.vanCream)], { z: -VD / 2, ry: Math.PI, seed: 502 });
vcard(vanNose, { x: VL / 2 - 0.02, ry: Math.PI / 2, seed: 503 });
vcard([vanNose[0], plain(C.van, C.vanCream)], { x: -VL / 2 + 0.02, ry: -Math.PI / 2, seed: 504 });
vcard([P2.shape.rect(VL - 0.3, VD - 0.05), plain(C.vanCream)], { y: VT - 0.02, z: VD / 2 - 0.02, rx: -Math.PI / 2, seed: 505 });
vcard(luggage, { y: VT + T, z: -0.1, seed: 506 });
const wheels = [];
for (const [wx, wz, ry] of [[-1.85, VD / 2 + T + 0.03, 0], [1.85, VD / 2 + T + 0.03, 0], [-1.85, -VD / 2 - T - 0.03, Math.PI], [1.85, -VD / 2 - T - 0.03, Math.PI]]) {
  const hub = new H.THREE.Group(); hub.position.set(wx, 0.6, wz); hub.rotation.y = ry; vanGroup.add(hub);
  vcard(wheelArt, { y: -0.6, parent: hub, seed: 510 + wheels.length }); wheels.push(hub);
}
const van = H.popup(null, null, { node: vanGroup, height: 4.2, x: X0, z: roadZ(X0) + 0.5, yaw: 0, level: true });
vanGroup.name = 'van';
vanBody.scale.x = 0.88;                                  // a camper, not a bus: shorter than drawn
wheels.forEach((w) => { w.position.x *= 0.88; });

// ---- landmarks by hand ----------------------------------------------------------------------------------------------
const houseCols = (wall, roof, door = C.teal) => ({ wall, roof, window: '#ffd27a', door, ink: C.ink });
const house = (x, z, dims, cols, seed, yaw = 0) => {
  const node = boxHouse({ ...dims, colors: cols, paper: H.paper, seed, print: H.cardOpts(x, z) });
  const h = H.popup(null, null, { node, height: dims.wallH + dims.roofH, x, z, yaw });
  H.glowing(h.group); mark(x, z, Math.max(dims.w, dims.d) * 0.75 + 1); return track(h, x, z, { big: true });
};
// the farm: a red barn, a farmhouse, hay, a pasture of sheep and cows behind a fence by the road
house(22, roadZ(22) - 9, { w: 6.2, d: 4.6, wallH: 4.0, roofH: 3.0, windows: 1 }, houseCols(C.barn, '#6e5a4a', '#f0e2c4'), 71, -0.15);
house(7, roadZ(7) - 11.5, { w: 5.0, d: 4.0, wallH: 3.4, roofH: 2.6 }, houseCols('#ecd9b4', C.teal, '#b9443a'), 73, 0.2);
for (const [dx, dz] of [[-3.5, 3], [3.8, 2.6], [5.6, 4.4]]) { const x = 22 + dx, z = roadZ(22) - 9 + dz; place('hay', x, z); mark(x, z, 1.6); }
for (let k = 0; k < 4; k++) { const x = 30 + k * 5.2, z = roadZ(x) - 4.2; place('fence', x, z, { yaw: -Math.atan(roadSlope(x)), scale: 1 }); mark(x, z, 1.2); }
for (const [x, dz, k] of [[31, -7.5, 'sheep'], [34, -9, 'sheep'], [37.5, -7, 'cow'], [42, -8.6, 'sheep'], [45, -10.5, 'cow'], [39.5, -11, 'sheep']]) { place(k, x, roadZ(x) + dz, { yaw: (rnd() - 0.5) * 0.8 }); mark(x, roadZ(x) + dz, 1.4); }
// green hills at the back of the meadow: nested sails, the back one tallest and darkest
const hillStack = (x, z, { w = 13, h = 7.5, n = 3, col = '#86a07f', snow = false, mtn = false } = {}) => {
  for (let k = 0; k < n; k++) {
    const pts = P2.roughen(peak(w * (1 - k * 0.14), h * (1 - k * 0.2), 0.12 + (k % 2 ? 0.1 : -0.05), k * 2 + x), rnd);
    const paint = mtn ? paintMountain(P2.shade(col, -0.06 + k * 0.1), snow && k === 0) : EX.paintHill({ ground: P2.shade(col, -0.16 + k * 0.12), accent: '#f3e6c8', ink: C.ink });
    track(H.popup(pts, paint, { x: x + (k - 1) * w * 0.12, z: z + k * 1.2, yaw: (rnd() - 0.5) * 0.12 }), x, z, { big: true });
  }
  mark(x, z + 1.2, w * 0.45);
};
for (const [x, w, h, col] of [[-28, 13, 7, '#86a07f'], [-6, 15, 8.5, '#93a87d'], [17, 12, 6.5, '#7f9c7a'], [40, 14, 8, '#86a07f'], [60, 12, 7, '#6f8f6c']]) hillStack(x, roadZ(x) - 19, { w, h, col });
// the forest: a deer glade, a fox by the road, rock outcrops
for (const [x, dz] of [[84, -6.5], [88.5, -7.5], [86, -10]]) { place('deer', x, roadZ(x) + dz, { yaw: -0.3 + rnd() * 0.3, scale: 1.05 }); mark(x, roadZ(x) + dz, 1.8); }
place('fox', 96, roadZ(96) + 4.6, { yaw: 0.2 }); mark(96, roadZ(96) + 4.6, 1.5);
const rockOutcrop = (x, z, n = 4, col = '#a8957a', scale = 1) => {
  for (let k = 0; k < n; k++) {
    const h = (3 + rnd() * 2.4) * scale * (k === 1 ? 1.3 : 1), w = h * (0.45 + rnd() * 0.12), px = x + (k - (n - 1) / 2) * w * 0.55, pz = z + (k % 2) * 0.6 - k * 0.15;
    track(H.popup(P2.roughen(peak(w, h, 0.32 + rnd() * 0.2), rnd), paintSpire(P2.shade(col, (rnd() - 0.5) * 0.12)), { x: px, z: pz, yaw: (rnd() - 0.5) * 0.5 }), px, pz);
  }
  mark(x, z, 3.2);
};
rockOutcrop(74, roadZ(74) - 9); rockOutcrop(103, roadZ(103) - 12, 3);
house(66, roadZ(66) - 12, { w: 4.4, d: 3.6, wallH: 3.0, roofH: 2.4, windows: 1 }, houseCols('#a8683a', '#5a4632', '#f0e2c4'), 79, 0.1);   // a log cabin
// the mountains: a range of nested peaks with snow, rock outcrops and goats in the foothills
for (const [x, w, h, col, dz] of [[122, 16, 11, '#7d8fa6', -19], [140, 19, 14, '#6f829c', -21], [158, 17, 12.5, '#8b9ab0', -20], [176, 22, 16, '#6f829c', -22], [197, 18, 13, '#7d8fa6', -21], [216, 20, 14.5, '#8b9ab0', -22], [235, 18, 12, '#7d8fa6', -21]])
  hillStack(x, roadZ(x) + dz, { w, h, col, n: 3, snow: true, mtn: true });
rockOutcrop(128, roadZ(128) - 8, 4, '#a08c74'); rockOutcrop(150, roadZ(150) - 10, 3, '#a08c74', 1.2); rockOutcrop(204, roadZ(204) - 6, 4, '#a08c74');
for (const [x, dz] of [[131, -6], [133.5, -7.8], [152.5, -7.5]]) { place('goat', x, roadZ(x) + dz, { yaw: (rnd() - 0.5) * 0.6 }); mark(x, roadZ(x) + dz, 1.3); }
// the lakeside camp where the van stops: a tent, a fire, a signpost, logs
{ const x = CAMP.x, z = roadZ(x) + CAMP.dz;
  track(H.popup(...tent(), { x: x + 3.2, z: z - 1.2, yaw: 0.2, scale: 1.55 }), x + 3.2, z, { finale: true });
  track(H.popup(...campfire(), { x: x - 0.4, z: z + 0.9, yaw: 0, scale: 1.4 }), x - 0.4, z, { finale: true, fire: true });
  track(H.popup(...K.stump(), { x: x - 2.4, z: z + 0.4, yaw: 0.3, scale: 1.2 }), x - 2.4, z, { finale: true });
  place('signpost', x - 9, roadZ(x - 9) + 3.6, { scale: 1.1, yaw: 0 });
  mark(x + 1, z, 5); }
for (const a of [2.4, 2.9, 3.5, 4.3, 5.2, 5.8]) { const x = LAKE.x + Math.cos(a) * LAKE.rx * 1.05, z = LAKE.z + Math.sin(a) * LAKE.rz * 1.05; place('tuft', x, z, { scale: 0.7 }); }
mark(LAKE.x, LAKE.z, 0);
place('signpost', 52, roadZ(52) + 3.8, { scale: 1.05, yaw: 0 }); mark(52, roadZ(52) + 3.8, 1.5);
place('signpost', 113, roadZ(113) + 3.8, { scale: 1.05, yaw: 0 }); mark(113, roadZ(113) + 3.8, 1.5);

// ---- the fill: rows that follow the road --------------------------------------------------------------------------
const cellSeed = (gx, gz, salt) => (Math.imul(Math.round(gx * 10), 73856093) ^ Math.imul(Math.round(gz * 10), 19349663) ^ Math.imul(salt, 83492791)) >>> 0;
const lush = (x, z) => 0.5 + 0.26 * Math.sin(x * 0.13 + 1.2) * Math.sin(z * 0.17 + 0.4) + 0.16 * Math.sin(x * 0.23 + z * 0.15 + 2.2) + 0.1 * Math.sin(x * 0.05 - z * 0.31);
const TALL = { meadow: ['tree', 'tree', 'bush'], forest: ['pine', 'pine', 'pine', 'tree'], mountain: ['smallPine', 'pine', 'rock'] };
const GROUP = {
  meadow: ['bush', 'flowers', 'tuft', 'rock', 'sheep', 'flowers', 'hay', 'rabbit', 'cow'],
  forest: ['bush', 'fern', 'tuft', 'rock', 'mushroom', 'fern', 'deer', 'smallPine'],
  mountain: ['rock', 'tuft', 'smallPine', 'goat', 'flowers', 'rock'],
};
const LOW = { meadow: ['flowers', 'tuft', 'rock', 'sheep', 'flowers', 'rabbit'], forest: ['fern', 'tuft', 'mushroom', 'rock', 'rabbit'], mountain: ['tuft', 'rock', 'flowers', 'rock'] };
const ANIMAL = new Set(['sheep', 'cow', 'deer', 'goat', 'rabbit', 'fox']);
const BACK_TO_FRONT = ['smallPine', 'bush', 'hay', 'rock', 'cow', 'deer', 'goat', 'fern', 'flowers', 'tuft', 'sheep', 'mushroom', 'rabbit'];
const placed = [];
for (let gx = -42; gx <= 245; gx += 2.7) for (let gd = -27; gd <= 15; gd += 2.7) {
  rnd = P2.rng(cellSeed(gx, gd, 19));
  const x = gx + (rnd() - 0.5) * 2.6, dz = gd + (rnd() - 0.5) * 2.4, z = roadZ(x) + dz, b = biome(x + (rnd() - 0.5) * 10), l = lush(x, z);
  if (Math.abs(dz) < ROAD_HALF + 1.4 || !free(x, z, 1) || inLake(x, z) || placed.some(([px, pz]) => Math.hypot(x - px, z - pz) < 2.4)) continue;
  if (dz > 0 && dz < 8.5) {                                       // in front of the road: low pieces only
    if (rnd() < 0.75) { placed.push([x, z]); const k = LOW[b][Math.floor(rnd() * LOW[b].length)]; place(k, x, z, { scale: between(0.75, 1.0), yaw: ANIMAL.has(k) ? (rnd() - 0.5) * 0.8 : undefined }); if (k === 'flowers') flowerSpots.push([x, z]); }
    continue;
  }
  if (dz >= 8.5) {                                                 // the near edge: a few big blurred pieces
    if (rnd() < 0.4) { placed.push([x, z]); place(rnd() < 0.75 ? 'bush' : (b === 'forest' ? 'fern' : 'flowers'), x, z, { scale: between(1.15, 1.45) }); }
    continue;
  }
  placed.push([x, z]);
  const hasRoom = free(x, z, 2.5);
  if (l > 0.58 && hasRoom) { const k = TALL[b][Math.floor(rnd() * TALL[b].length)]; place(k, x, z, { scale: between(0.9, 1.15) }); continue; }
  if (l > 0.24 && hasRoom) {
    const n = Math.min(4 + Math.floor(rnd() * 3), new Set(GROUP[b]).size), kinds = [];
    while (kinds.length < n) { const k = GROUP[b][Math.floor(rnd() * GROUP[b].length)]; if (!kinds.includes(k)) kinds.push(k); }
    kinds.sort((a, c) => BACK_TO_FRONT.indexOf(a) - BACK_TO_FRONT.indexOf(c));
    clusterLayout(x, z, { n, size: 5.2, seed: cellSeed(gx, gd, 7) & 1023 }).forEach((c, i) => {
      if (!free(c.x, c.z, 0.3) || inLake(c.x, c.z) || Math.abs(c.z - roadZ(c.x)) < ROAD_HALF + 1.2) return;
      place(kinds[i], c.x, c.z, { scale: c.scale * between(0.9, 1.05), yaw: ANIMAL.has(kinds[i]) ? (rnd() - 0.5) * 0.8 : undefined });
      if (kinds[i] === 'flowers') flowerSpots.push([c.x, c.z]);
    });
  } else if (rnd() < 0.7) { const k = LOW[b][Math.floor(rnd() * LOW[b].length)]; place(k, x, z, { scale: between(0.7, 0.95) }); }
}

// ---- the choreography: each piece rises when the van comes near ------------------------------------------------------
// time at which the van reaches x (sampled from its drive)
const tOf = (() => { const ts = [], xs = []; for (let t = 0; t <= D; t += 1 / 120) { ts.push(t); xs.push(vanX(t)); } return (x) => { for (let i = 0; i < xs.length; i++) if (xs[i] >= x) return ts[i]; return Infinity; }; })();
const LEAD = 15;
const FINALE = 19.6;                                    // the last wave: everything still flat rises as the camera pulls back
let nOpen = 0, nDrive = 0, nFinal = 0;
for (const p of pieces) {
  rnd = P2.rng(cellSeed(p.x, p.z, 3));
  const far = Math.max(0, roadZ(p.x) - p.z);
  const trigger = p.x - LEAD - far * 0.25 - rnd() * 2;   // far rows rise a little earlier: the top of the frame sees further
  let t;
  if (p.finale) t = FINALE + 0.6 + rnd() * 0.3;
  else if (trigger <= X0 + 1) { t = 0.9 + Math.hypot(p.x - X0, p.z - roadZ(X0)) * 0.035 + rnd() * 0.12; nOpen++; }
  else { t = tOf(trigger); if (t === Infinity || t > FINALE) { t = FINALE + Math.max(0, p.x - X1 - 10) * 0.025 + rnd() * 0.15; nFinal++; } else { t += rnd() * 0.1; nDrive++; } }
  H.cue(t, () => H.fold(p.h, true, 0));
}
H.cue(0.4, () => H.fold(van, true, 0));
console.log(`roadtrip: ${pieces.length} pieces (${nOpen} opening, ${nDrive} on the drive, ${nFinal} in the finale)`);
H.spots.van0 = [X0, roadZ(X0)];

// ---- the van drives; the camera follows; the light turns golden -----------------------------------------------------
H.onStep((t) => {
  const vx = vanX(t), vz = roadZ(vx) + 0.5;
  van.group.position.x = vx; van.group.position.z = vz; van.group.rotation.y = -Math.atan(roadSlope(vx));
  const travelled = vx - X0, speed = (vanX(t + 0.05) - vx) / 0.05;
  for (const w of wheels) w.rotation.z = (w.rotation.y ? 1 : -1) * travelled / 0.6;
  vanBody.position.y = Math.min(1, speed / 6) * (0.035 * Math.sin(t * 17) + 0.02 * Math.sin(t * 7.3));
  vanBody.rotation.z = -Math.min(1, speed / 8) * 0.012 + (speed > 0.1 ? 0.004 * Math.sin(t * 5) : 0);   // a slight lean back at speed
});
H.setCameraController((t, dt, ctx) => {
  const c = cam(t);
  ctx.target.set(...c.tgt); ctx.camera.position.set(...c.pos); ctx.camera.lookAt(ctx.target);
  const vx = vanX(t); ctx.setFocus(vx + 1.5 * endK(t), 1.6, roadZ(vx) - 1.5 * endK(t));
  ctx.fitShadow(ctx.lights, ctx.target);
  H.mixMood('day', 'golden', 0.7 * smootherstep(12.5, 21, t));
});

// ---- a living world: birds, butterflies at the flowers, drifting petals, cloud shadows -----------------------------
const life = createLife({ scene: H.scene, camera: H.camera, heroHeight: H.heroHeight, seed: 23, wind: [0.94, 0.34] });
life.flock({ size: 6, height: 3.4, colors: ['#f6f1e6', '#e9e2d4'] });
life.flyers({ count: 10, colors: ['#fff6e0', '#f6c64a', '#ef8a3c'], anchors: flowerSpots.filter(([x]) => x < 60).slice(0, 10), roam: 1.4 });
life.fallers({ count: 28, cut: 'leaf', colors: ['#f3dce0', '#fff6e0', '#e9c446'], size: [0.16, 0.24], land: 8 });
life.cloudShadows({ count: 4 });
life.reset(H.target);
H.onStep((t, dt) => life.update(dt, H.target));
H.onRestart(() => life.reset(H.target));

// ---- the score: a warm felt-piano road song, C - G - Am - F --------------------------------------------------------
const SCORE = {
  bpm: 96, gain: 0.9,
  bars: [
    { beats: 4, chord: [48, 55, 64], bass: [[0, 36]], melody: [[0, 72, 0.3], [1, 74], [2, 76], [3, 79]] },
    { beats: 4, chord: [43, 50, 59], bass: [[0, 43]], melody: [[0, 79, 0.3], [1.5, 77], [2, 76], [3, 74]] },
    { beats: 4, chord: [45, 52, 60], bass: [[0, 45]], melody: [[0, 72, 0.28], [1, 76], [2, 74], [3, 72]] },
    { beats: 4, chord: [41, 48, 57], bass: [[0, 41]], melody: [[0, 69, 0.28], [1, 72], [2.5, 74]] },
    { beats: 4, chord: [48, 55, 64], bass: [[0, 36]], melody: [[0, 76, 0.3], [1, 79], [2, 81], [3, 79]] },
    { beats: 4, chord: [43, 50, 59], bass: [[0, 43]], melody: [[0, 77, 0.3], [1, 76], [2, 74], [3, 71]] },
    { beats: 4, chord: [45, 52, 60], bass: [[0, 45]], melody: [[0, 72, 0.28], [1, 74], [2, 76], [3, 77]] },
    { beats: 4, chord: [41, 48, 57], bass: [[0, 41]], melody: [[0, 76, 0.3], [2, 74]] },
    { beats: 4, chord: [48, 55, 64], bass: [[0, 36]], melody: [[0, 72, 0.3]] },
  ],
  flourishes: [{ t: 0.35, notes: [60, 64, 67, 72], vel: 0.12 }, { t: FINALE + 0.4, notes: [60, 64, 67, 72, 76, 79], vel: 0.13 }],
  bells: [{ t: FINALE + 1.4, midi: 84, vel: 0.08 }, { t: FINALE + 2.2, midi: 79, vel: 0.07 }],
};
H.setMusicRenderer((sec, sr, from) => renderScoreOffline(SCORE, sec, { sampleRate: sr, from }));

H.start();
