// 페이퍼 로드트립 게임 — the paper world of the film, now driven: the van stays bottom centre, the road scrolls toward
// the viewer, the world folds up ahead of it. Dodge rocks and puddles, collect coins, reach the lakeside camp.
// Built on the xikhar/papercraft kit (MIT): harness.js + lib/ as they are; the pieces repeat the film's (scene.js).
import * as P2 from 'papercraft/lib/paperkit-2d.js';
import { makeCard, clusterLayout } from 'papercraft/lib/paperkit-3d.js';
import * as EX from 'papercraft/examples/countryside.js';
import { boxHouse } from 'papercraft/examples/built-ground.js';
import { createLife } from 'papercraft/lib/paper-life.js';
import { FeltPianoPlayer } from 'papercraft/lib/paper-music.js';
import { createHarness } from './harness.js';

const C = {
  ground: '#cfcca2', meadowA: '#b8c08e', meadowB: '#c8c79c', forestA: '#9fa877', forestB: '#8e9a6c', rockyA: '#c2c4a4',
  road: '#8a7f73', roadEdge: '#efe3c3', roadLine: '#f4e7c4',
  leafA: '#7ea05a', leafB: '#a7b45a', leafC: '#d0913a', pine: '#3f6a4c', pineB: '#56794a', bush: '#4f8a6a', bushB: '#93a356',
  trunk: '#6e4429', ink: '#3a2412', stone: '#b8a68a', snow: '#f3ece0',
  van: '#d9583b', vanCream: '#f2e3c4', vanWin: '#6d98a0', vanTrim: '#3b2b22', chrome: '#cfc6b2', mustard: '#e0a63c', teal: '#3f7a78',
  sheep: '#f1e8d6', wool2: '#e4d9c3', face: '#3a2c26', deer: '#b5713f', goat: '#d9cfbd', water: '#6fa3a6', waterDeep: '#4f8588',
  barn: '#b9443a', flowerA: '#e9c446', flowerB: '#e27a8a', puddle: '#7a98a2', mud: '#9c8a6e', gold: '#e6b23c',
};

// ---- the course: the road runs from the start (z = 12) up the screen (-z) to the camp ------------------------------
const roadX = (z) => 3.0 * Math.sin(z * 0.021 + 0.3) + 1.8 * Math.sin(z * 0.049 + 1.7);
const roadDX = (z) => (roadX(z + 0.25) - roadX(z - 0.25)) / 0.5;      // dx / dz
const ROAD_HALF = 4.8, LANE = 3.1;
const Z_START = 6, Z_GOAL = -560;
const biome = (z) => (z > -190 ? 'meadow' : z > -380 ? 'forest' : 'mountain');
const LEAD = 36;                                         // the world folds up this far ahead of the van

const H = createHarness({
  ground: C.ground, autoOpen: false, roam: true, crossTurn: 24,
  view: { pitch: 50, dist: 32, target: [roadX(Z_START - 11), 1, Z_START - 11] },
  bounds: { x0: -48, x1: 48, z0: -640, z1: 44 },
  lens: { maxBlur: 8, focusBand: 0.34 },
});

// obstacles and coins first: the puddles are printed into the page
let rnd = P2.rng(5);
const between = (a, b) => a + rnd() * (b - a);
const course = [];                                       // { kind: 'rock' | 'puddle' | 'coin', z, u (lateral offset), r }
for (let z = -34; z > Z_GOAL + 24;) {
  const k = (z - -34) / (Z_GOAL + 24 - -34);              // 0 at the start .. 1 at the goal: rows come faster
  const lanes = [-1, 0, 1].sort(() => rnd() - 0.5);
  const twin = rnd() < 0.15 + 0.3 * k;                     // two lanes blocked
  for (let i = 0; i < (twin ? 2 : 1); i++) {
    const puddle = rnd() < 0.32;
    course.push({ kind: puddle ? 'puddle' : 'rock', z: z + (rnd() - 0.5) * 1.2, u: lanes[i] * LANE + (rnd() - 0.5) * 0.8, r: puddle ? 1.35 : 1.05 });
  }
  const gap = 15 - 6 * k;
  if (rnd() < 0.8) {                                       // a line of coins in the middle of the gap, in a lane
    const lane = rnd() < 0.5 ? lanes[2] : lanes[twin ? 2 : 1], n = 3 + Math.floor(rnd() * 3);
    for (let c = 0; c < n; c++) course.push({ kind: 'coin', z: z - gap * 0.5 + (c - (n - 1) / 2) * 1.8, u: lane * LANE + Math.sin(c * 0.9) * 0.5, r: 0.8 });
  }
  z -= gap;
}
const puddles = course.filter((o) => o.kind === 'puddle');

// ---- the printed ground ---------------------------------------------------------------------------------------------
const bandZ = (za, zb, seed) => {                         // a region across the sheet between two wavy lines
  const A = [], B = [];
  for (let x = H.bounds.x0 - 6; x <= H.bounds.x1 + 6; x += 1) {
    A.push([x, za + 3 * Math.sin(x * 0.21 + seed) + 1.5 * Math.sin(x * 0.5 + seed * 2)]);
    B.push([x, zb + 3 * Math.sin(x * 0.19 + seed * 3) + 1.5 * Math.sin(x * 0.47 + seed)]);
  }
  return [...A, ...B.reverse()];
};
H.printGround(({ g, ppu, X, Z, rnd: r, washes, torn, band, drifts, water, H: SH }) => {
  washes([C.meadowA, C.meadowA, C.meadowB, C.meadowB, '#c9c08e']);
  torn(bandZ(-186, -384, 1.3), P2.rgba(C.forestA, 0.85));
  torn(bandZ(-200, -360, 2.1), P2.rgba(C.forestB, 0.5));
  torn(bandZ(-376, -700, 0.7), P2.rgba(C.rockyA, 0.9));
  for (const [fx, fz, fw, fd, fa, col] of [[-17, -40, 10, 14, 0.1, '#d8bd6e'], [16, -95, 9, 12, -0.15, '#c9b56a'], [-18, -150, 10, 11, 0.05, '#b9b46c'], [17, -20, 9, 10, 0.2, '#d2b768']]) {
    const ca = Math.cos(fa), sa = Math.sin(fa), corner = ([u, v]) => [fx + u * ca - v * sa, fz + u * sa + v * ca];
    torn([[-fw / 2, -fd / 2], [fw / 2, -fd / 2], [fw / 2, fd / 2], [-fw / 2, fd / 2]].map(corner), P2.rgba(col, 0.85));
    g.save(); g.translate(X(fx), Z(fz)); g.rotate(fa); g.strokeStyle = P2.rgba(P2.shade(col, -0.3), 0.45); g.lineWidth = 0.22 * ppu;
    for (let k = -fw / 2 + 0.7; k < fw / 2 - 0.4; k += 0.9) { g.beginPath(); g.moveTo(k * ppu, (-fd / 2 + 0.6) * ppu); g.lineTo((k + 0.2) * ppu, (fd / 2 - 0.6) * ppu); g.stroke(); }
    g.restore();
  }
  drifts((px, py) => {
    const z = py / ppu + H.bounds.z0, b = biome(z + (r() - 0.5) * 10);
    if (b === 'meadow' && r() < 0.3) { g.fillStyle = [C.flowerA, C.flowerB, '#f3e6c8'][Math.floor(r() * 3)]; for (let q = 0; q < 5; q++) { const t = q / 5 * 6.283; g.beginPath(); g.arc(px + Math.cos(t) * 2.2, py + Math.sin(t) * 2.2, 1.6, 0, 7); g.fill(); } return; }
    if (b === 'mountain' && r() < 0.5) { g.fillStyle = P2.rgba(r() < 0.5 ? '#8f8270' : '#efe4cc', 0.7); g.beginPath(); g.ellipse(px, py, 2.4, 1.7, r() * 3, 0, 7); g.fill(); return; }
    g.strokeStyle = P2.rgba(b === 'forest' ? (r() < 0.5 ? '#4f6b44' : '#7a6a3e') : (r() < 0.5 ? '#6c7c4a' : '#8d9a58'), 0.75); g.lineWidth = 1.5;
    g.beginPath(); g.moveTo(px, py); g.lineTo(px + (r() - 0.5) * 3, py - 5 - r() * 5); g.stroke();
  }, { n: 30000 });
  // the lake at the goal, beside the camp
  const lake = Array.from({ length: 48 }, (_, i) => { const a = i / 48 * Math.PI * 2, w = 1 + 0.08 * Math.sin(a * 3 + 1); return [roadX(Z_GOAL) + 16 + Math.cos(a) * 9 * w, Z_GOAL - 6 + Math.sin(a) * 6 * w]; });
  water(lake, { colors: [C.water, C.waterDeep], rim: '#efe4c8', foam: 'rgba(250,244,228,0.7)' });
  // the road: shoulder, road sheet, lane dashes, grit
  torn(band(roadX, () => ROAD_HALF + 0.7), C.roadEdge);
  torn(band(roadX, () => ROAD_HALF), C.road, 'rgba(250,240,220,0.45)');
  g.lineCap = 'round';
  for (const off of [-LANE / 2, LANE / 2]) for (let z = H.bounds.z1; z > H.bounds.z0; z -= 3) {
    g.strokeStyle = P2.rgba(C.roadLine, 0.85); g.lineWidth = 0.2 * ppu;
    g.beginPath(); g.moveTo(X(roadX(z) + off), Z(z)); g.lineTo(X(roadX(z - 1.4) + off), Z(z - 1.4)); g.stroke();
  }
  for (let k = 0; k < 9000; k++) {
    const z = H.bounds.z0 + r() * (H.bounds.z1 - H.bounds.z0), x = roadX(z) + (r() - 0.5) * 2 * (ROAD_HALF - 0.3);
    g.fillStyle = r() < 0.6 ? P2.rgba('#5f564c', 0.5) : P2.rgba('#efe3c8', 0.5);
    g.beginPath(); g.ellipse(X(x), Z(z), 0.07 * ppu, 0.05 * ppu, r() * 3, 0, 7); g.fill();
  }
  // start and goal lines: a checkered paper strip across the road
  for (const zl of [Z_START - 4, Z_GOAL]) for (let i = -6; i < 6; i++) for (let j = 0; j < 2; j++) {
    g.fillStyle = (i + j) % 2 ? '#f3e6c8' : '#3a2412';
    const x0 = roadX(zl) + i * (ROAD_HALF / 6);
    g.fillRect(X(x0), Z(zl - j * 0.8), (ROAD_HALF / 6) * ppu + 1, 0.8 * ppu + 1);
  }
  // the puddles: muddy rim, water, ripples (printed into the page: you drive over them)
  for (const p of puddles) {
    const cx = roadX(p.z) + p.u, cz = p.z;
    const blob = (k) => Array.from({ length: 22 }, (_, i) => { const a = i / 22 * 6.283, w = 1 + 0.12 * Math.sin(a * 3 + cx) + 0.06 * Math.sin(a * 5 + cz); return [cx + Math.cos(a) * p.r * 1.25 * k * w, cz + Math.sin(a) * p.r * 0.95 * k * w]; });
    torn(blob(1.18), P2.rgba(C.mud, 0.95), 'rgba(240,228,200,0.5)');
    torn(blob(1.0), C.puddle, 'rgba(250,244,228,0.6)');
    torn(blob(0.55), P2.rgba('#5f7f8a', 0.6), 'rgba(0,0,0,0)');
    for (let k = 0; k < 4; k++) { const a = r() * 6.28, rr = r() * p.r * 0.7, l = (0.4 + r() * 0.5) * ppu; g.strokeStyle = 'rgba(250,244,228,0.85)'; g.lineWidth = 0.1 * ppu; g.beginPath(); g.moveTo(X(cx + Math.cos(a) * rr) - l / 2, Z(cz + Math.sin(a) * rr)); g.lineTo(X(cx + Math.cos(a) * rr) + l / 2, Z(cz + Math.sin(a) * rr)); g.stroke(); }
  }
});

// ---- the pieces (as the film's) -------------------------------------------------------------------------------------
rnd = P2.rng(11);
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
  g.fillStyle = ink(C.deer); D2.ell(g, 0, 1.35, 0.85, 0.42); D2.poly(g, [[0.5, 1.4], [0.85, 2.3], [1.1, 2.2], [0.82, 1.3]]); D2.ell(g, 1.05, 2.3, 0.3, 0.2, -0.3);
  g.fillStyle = ink('#f1e2c4', 'print'); D2.ell(g, -0.1, 1.12, 0.55, 0.13); for (const [x, y] of [[-0.4, 1.5], [-0.1, 1.6], [0.2, 1.5], [-0.25, 1.35]]) D2.ell(g, x, y, 0.06, 0.06);
  g.fillStyle = ink('#f1e2c4'); D2.ell(g, -0.85, 1.45, 0.14, 0.18);
  g.fillStyle = ink(C.deer); D2.ell(g, 0.82, 2.5, 0.16, 0.08, 0.6);
  g.fillStyle = ink('#e8d3a8'); D2.poly(g, [[0.95, 2.45], [0.8, 3.0], [0.92, 3.02], [1.0, 2.78], [1.15, 2.95], [1.22, 2.88], [1.05, 2.45]]);
  g.fillStyle = ink('#2a1608', 'print'); D2.ell(g, 1.12, 2.34, 0.05, 0.05);
}, { w: 2.8, h: 3.2, name: 'deer' });
const goat = () => P2.drawnPiece((g, ink) => {
  g.fillStyle = ink(P2.shade(C.goat, -0.2)); for (const x of [-0.5, -0.25, 0.3, 0.52]) D2.rect(g, x - 0.08, 0, 0.16, 0.75, 0.05);
  g.fillStyle = ink(C.goat); D2.ell(g, 0, 0.98, 0.72, 0.4); D2.poly(g, [[0.45, 1.05], [0.75, 1.65], [0.98, 1.55], [0.72, 0.95]]); D2.ell(g, 0.92, 1.62, 0.25, 0.18, -0.5);
  g.fillStyle = ink('#7a5a3a'); D2.poly(g, [[0.78, 1.75], [0.55, 2.05], [0.62, 2.1], [0.9, 1.82]]);
  g.fillStyle = ink('#2a1608', 'print'); D2.ell(g, 0.98, 1.68, 0.04, 0.04);
}, { w: 2.4, h: 2.2, name: 'goat' });
const rabbit = () => P2.drawnPiece((g, ink) => {
  const fur = '#a88a6e';
  g.fillStyle = ink(fur); D2.ell(g, 0, 0.35, 0.42, 0.33); D2.ell(g, 0.32, 0.65, 0.2, 0.18); D2.ell(g, 0.22, 1.0, 0.07, 0.26, 0.2); D2.ell(g, 0.36, 1.0, 0.07, 0.26, -0.15);
  g.fillStyle = ink('#f3ead6'); D2.ell(g, -0.42, 0.42, 0.11, 0.11);
  g.fillStyle = ink('#2a1608', 'print'); D2.ell(g, 0.38, 0.7, 0.04, 0.04);
}, { w: 1.2, h: 1.4, name: 'rabbit' });
// the road's own pieces: a boulder to dodge, a spinning paper coin
const boulder = () => P2.drawnPiece((g, ink) => {
  const s = rnd() < 0.5 ? '#a8957a' : '#9c9488';
  g.fillStyle = ink(P2.shade(s, -0.12)); D2.ell(g, 0.35, 0.55, 0.85, 0.62);
  g.fillStyle = ink(s); D2.ell(g, -0.3, 0.62, 0.95, 0.75); D2.rect(g, -1.2, 0, 2.3, 0.6, 0.2);
  g.fillStyle = ink(P2.shade(s, 0.22), 'print'); D2.ell(g, -0.55, 0.95, 0.3, 0.16, -0.4);
  g.fillStyle = ink('#6f8a4a'); D2.ell(g, 0.6, 0.12, 0.4, 0.16); D2.ell(g, -0.9, 0.1, 0.35, 0.14);
  g.fillStyle = ink(P2.shade(s, -0.35), 'print'); D2.rect(g, 0.05, 0.4, 0.06, 0.5); D2.rect(g, -0.5, 0.35, 0.3, 0.05);
}, { w: 2.8, h: 1.75, name: 'boulder' });
const coinArt = P2.drawnPiece((g, ink) => {
  g.fillStyle = ink('#b8862a'); D2.ell(g, 0, 0.62, 0.62, 0.62);
  g.fillStyle = ink(C.gold); D2.ell(g, 0, 0.62, 0.52, 0.52);
  g.fillStyle = ink('#f6d978'); D2.poly(g, Array.from({ length: 10 }, (_, i) => { const a = Math.PI / 2 + i * Math.PI / 5, r = i % 2 ? 0.14 : 0.34; return [Math.cos(a) * r, 0.62 + Math.sin(a) * r]; }));
}, { w: 1.4, h: 1.35, name: 'coin' });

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
  hay: () => [P2.roughen(domeOutline(3.2, 2.3), rnd), (P) => { const c = '#dcb055'; P.gradient(P2.shade(c, 0.15), P2.shade(c, -0.18), 0.5); P.marks('hatch', { color: P2.shade(c, -0.4), alpha: 0.4, size: 0.05, angle: 0.5 }); P.innerShade(P2.shade(c, -0.6), { alpha: 0.4, blurPx: 8 }); }],
  fence: () => [EX.shape.fence({ w: 5.4, h: 1.9, pickets: 6 }), EX.paintWood({ wood: '#b07a48' }, { planks: 1 })],
  sheep, cow, deer, goat, rabbit, boulder,
};
const CROSS = { tree: true, pine: true, smallPine: true };
const SWAY = { tree: 0.8, pine: 0.5, smallPine: 0.5, bush: 0.5, flowers: 0.6, tuft: 0.6, fern: 0.6 };
const N_VAR = { tree: 6, pine: 6, smallPine: 4, bush: 5, flowers: 4, tuft: 3, fern: 3, rock: 4, mushroom: 3, hay: 2, fence: 2, sheep: 3, cow: 3, deer: 3, goat: 3, rabbit: 2, boulder: 4 };
const LIB = {};
for (const [k, n] of Object.entries(N_VAR)) LIB[k] = Array.from({ length: n }, () => { const [pts, paint] = K[k](); return { pts, paint, mat: H.printed(pts, paint, { cross: !!CROSS[k] }) }; });

const scenery = [];                                       // { h, z }: rises when the van comes within LEAD
const place = (k, x, z, o = {}) => {
  const v = LIB[k][Math.floor(rnd() * LIB[k].length)];
  const yaw = o.yaw ?? (CROSS[k] ? (rnd() < 0.5 ? -1 : 1) * between(0.36, 0.52) : (rnd() - 0.5) * 0.45);   // cards face the camera (+z)
  const h = H.popup(v.pts, v.paint, { x, z, materials: v.mat, cross: CROSS[k] || false, scale: o.scale ?? between(0.86, 1.12), sway: o.sway ?? SWAY[k] ?? 0, yaw });
  if (!o.own) scenery.push({ h, z });
  return h;
};
const keepOut = [], mark = (x, z, r) => keepOut.push([x, z, r]);
const free = (x, z, m = 0) => keepOut.every(([kx, kz, r]) => Math.hypot(x - kx, z - kz) > r + m);

// landmarks: the farm, hills, a cabin, mountain ranges at the far end, the camp past the goal line
const house = (x, z, dims, cols, seed, yaw = 0) => {
  const node = boxHouse({ ...dims, colors: { window: '#ffd27a', ink: C.ink, ...cols }, paper: H.paper, seed, print: H.cardOpts(x, z) });
  const h = H.popup(null, null, { node, height: dims.wallH + dims.roofH, x, z, yaw });
  H.glowing(h.group); scenery.push({ h, z }); mark(x, z, Math.max(dims.w, dims.d) * 0.75 + 1);
};
house(roadX(-60) - 13, -60, { w: 6.2, d: 4.6, wallH: 4.0, roofH: 3.0, windows: 1 }, { wall: C.barn, roof: '#6e5a4a', door: '#f0e2c4' }, 71, 0.25);
house(roadX(-110) + 13, -110, { w: 5.0, d: 4.0, wallH: 3.4, roofH: 2.6 }, { wall: '#ecd9b4', roof: C.teal, door: '#b9443a' }, 73, -0.25);
house(roadX(-270) - 12, -270, { w: 4.4, d: 3.6, wallH: 3.0, roofH: 2.4, windows: 1 }, { wall: '#a8683a', roof: '#5a4632', door: '#f0e2c4' }, 79, 0.2);
for (let k = 0; k < 5; k++) { const z = -36 - k * 5.4; place('fence', roadX(z) + ROAD_HALF + 2.6, z, { yaw: (rnd() - 0.5) * 0.3, scale: 1 }); mark(roadX(z) + ROAD_HALF + 2.6, z, 1.2); }
const hillStack = (x, z, { w = 13, h = 7.5, n = 3, col = '#86a07f', snow = false, mtn = false } = {}) => {
  for (let k = 0; k < n; k++) {
    const pts = P2.roughen(peak(w * (1 - k * 0.14), h * (1 - k * 0.2), 0.12 + (k % 2 ? 0.1 : -0.05), k * 2 + x), rnd);
    const paint = mtn ? paintMountain(P2.shade(col, -0.06 + k * 0.1), snow && k === 0) : EX.paintHill({ ground: P2.shade(col, -0.16 + k * 0.12), accent: '#f3e6c8', ink: C.ink });
    scenery.push({ h: H.popup(pts, paint, { x: x + (k - 1) * w * 0.12, z: z + k * 1.2, yaw: (rnd() - 0.5) * 0.12 }), z });
  }
  mark(x, z + 1.2, w * 0.5);
};
for (let z = -30; z > -190; z -= 26) for (const s of [-1, 1]) hillStack(roadX(z) + s * between(20, 27), z + between(-5, 5), { w: between(11, 15), h: between(6, 8.5), col: ['#86a07f', '#93a87d', '#7f9c7a'][Math.floor(rnd() * 3)] });
for (let z = -390; z > Z_GOAL - 10; z -= 24) for (const s of [-1, 1]) hillStack(roadX(z) + s * between(19, 26), z + between(-4, 4), { w: between(15, 20), h: between(11, 15), col: ['#7d8fa6', '#6f829c', '#8b9ab0'][Math.floor(rnd() * 3)], mtn: true, snow: true });
for (const dx of [-28, -10, 10, 28]) hillStack(roadX(Z_GOAL - 34) + dx, Z_GOAL - 34 + (rnd() - 0.5) * 4, { w: 20, h: 16, col: '#6f829c', mtn: true, snow: true });
const tent = P2.drawnPiece((g, ink) => {
  g.fillStyle = ink('#e2a33b'); D2.poly(g, [[-1.6, 0], [1.6, 0], [0, 2.3]]);
  g.fillStyle = ink('#c7612f'); D2.poly(g, [[0, 2.3], [1.6, 0], [0.35, 0]]);
  g.fillStyle = ink('#3a2a22'); D2.poly(g, [[-0.5, 0], [0.4, 0], [-0.05, 1.3]]);
  g.fillStyle = ink('#f3e6c8', 'print'); D2.rect(g, -1.2, 0.35, 2.4, 0.1);
}, { w: 3.4, h: 2.6, name: 'tent' });
{ const x = roadX(Z_GOAL - 10) + 9, z = Z_GOAL - 12; scenery.push({ h: H.popup(...tent, { x, z, yaw: -0.15, scale: 1.6 }), z }); mark(x, z, 4); }

// the fill: rows on both sides of the road (tall things away from it, low things near it)
const cellSeed = (gx, gz, salt) => (Math.imul(Math.round(gx * 10), 73856093) ^ Math.imul(Math.round(gz * 10), 19349663) ^ Math.imul(salt, 83492791)) >>> 0;
const lush = (x, z) => 0.5 + 0.26 * Math.sin(x * 0.17 + 1.2) * Math.sin(z * 0.13 + 0.4) + 0.16 * Math.sin(x * 0.23 + z * 0.15 + 2.2) + 0.1 * Math.sin(x * 0.31 - z * 0.05);
const TALL = { meadow: ['tree', 'tree', 'bush'], forest: ['pine', 'pine', 'pine', 'tree'], mountain: ['smallPine', 'pine', 'rock'] };
const GROUP = { meadow: ['bush', 'flowers', 'tuft', 'rock', 'sheep', 'hay', 'rabbit', 'cow'], forest: ['bush', 'fern', 'tuft', 'rock', 'mushroom', 'deer', 'smallPine'], mountain: ['rock', 'tuft', 'smallPine', 'goat', 'flowers'] };
const LOW = { meadow: ['flowers', 'tuft', 'rock', 'sheep', 'rabbit'], forest: ['fern', 'tuft', 'mushroom', 'rock', 'rabbit'], mountain: ['tuft', 'rock', 'flowers'] };
const ANIMAL = new Set(['sheep', 'cow', 'deer', 'goat', 'rabbit']);
const BACK_TO_FRONT = ['smallPine', 'bush', 'hay', 'rock', 'cow', 'deer', 'goat', 'fern', 'flowers', 'tuft', 'sheep', 'mushroom', 'rabbit'];
const taken = [];
for (let gz = 40; gz >= Z_GOAL - 50; gz -= 3.0) for (const side of [-1, 1]) for (let gd = ROAD_HALF + 2.2; gd <= 30; gd += 3.0) {
  rnd = P2.rng(cellSeed(gd * side, gz, 19));
  const z = gz + (rnd() - 0.5) * 2.4, d = gd + (rnd() - 0.5) * 2.2, x = roadX(z) + side * d, b = biome(z + (rnd() - 0.5) * 10), l = lush(x, z);
  if (d < ROAD_HALF + 1.6 || !free(x, z, 1) || taken.some(([px, pz]) => Math.hypot(x - px, z - pz) < 2.6)) continue;
  if (z < Z_GOAL - 8 && Math.abs(x - roadX(Z_GOAL - 10) - 16) < 11) continue;   // the lake
  taken.push([x, z]);
  if (d < 8.5) { if (rnd() < 0.6) { const k = LOW[b][Math.floor(rnd() * LOW[b].length)]; place(k, x, z, { scale: between(0.75, 1.0), yaw: ANIMAL.has(k) ? side * 0.4 + (rnd() - 0.5) * 0.5 : undefined }); } continue; }
  if (l > 0.56) { place(TALL[b][Math.floor(rnd() * TALL[b].length)], x, z, { scale: between(0.9, 1.15) }); continue; }
  if (l > 0.3 && rnd() < 0.6) {
    const n = Math.min(3 + Math.floor(rnd() * 3), new Set(GROUP[b]).size), kinds = [];
    while (kinds.length < n) { const k = GROUP[b][Math.floor(rnd() * GROUP[b].length)]; if (!kinds.includes(k)) kinds.push(k); }
    kinds.sort((a, c) => BACK_TO_FRONT.indexOf(a) - BACK_TO_FRONT.indexOf(c));
    clusterLayout(x, z, { n, size: 4.6, seed: cellSeed(gd, gz, 7) & 1023 }).forEach((c, i) => {
      if (!free(c.x, c.z, 0.3) || Math.abs(c.x - roadX(c.z)) < ROAD_HALF + 2) return;
      place(kinds[i], c.x, c.z, { scale: c.scale * between(0.9, 1.05), yaw: ANIMAL.has(kinds[i]) ? (rnd() - 0.5) * 0.8 : undefined });
    });
  } else if (rnd() < 0.6) place(LOW[b][Math.floor(rnd() * LOW[b].length)], x, z, { scale: between(0.7, 0.95) });
}
scenery.sort((a, b) => b.z - a.z);

// the road's pieces: boulders and coins (each on its own hinge; puddles are printed)
rnd = P2.rng(77);
for (const o of course) {
  const x = roadX(o.z) + o.u;
  if (o.kind === 'rock') o.h = place('boulder', x, o.z, { own: true, yaw: (rnd() - 0.5) * 0.3, scale: between(0.95, 1.15) });
  if (o.kind === 'coin') {
    const spin = new H.THREE.Group(), card = makeCard(coinArt[0], { paper: H.paper, thickness: 0.06, edgeWidth: 0.04, pxPerUnit: 64, paint: coinArt[1], back: 'mirror', folds: [], seed: 900 });
    card.position.y = 0.45; card.rotation.x = -0.7; spin.add(card);   // leaning back: its face toward the camera above
    spin.userData.phase = rnd() * 6;
    spin.scale.setScalar(1.35); o.h = H.popup(null, null, { node: spin, height: 2.2, x, z: o.z, yaw: 0, level: true }); o.spin = spin;
  }
}
const roadPieces = course.filter((o) => o.h).sort((a, b) => b.z - a.z);

// jump items: a teal paper badge with an arrow and a spring; a few re-used ones, put on the road every 10 seconds
const jumpArt = P2.drawnPiece((g, ink) => {
  g.fillStyle = ink('#2a5654'); D2.ell(g, 0, 0.75, 0.72, 0.72);
  g.fillStyle = ink(C.teal); D2.ell(g, 0, 0.75, 0.62, 0.62);
  g.fillStyle = ink('#f6eedb'); D2.poly(g, [[0, 1.22], [0.36, 0.8], [0.14, 0.8], [0.14, 0.5], [-0.14, 0.5], [-0.14, 0.8], [-0.36, 0.8]]);
  g.fillStyle = ink(C.mustard, 'print'); for (let i = 0; i < 3; i++) D2.rect(g, -0.26, 0.26 + i * 0.07, 0.52, 0.035);
}, { w: 1.6, h: 1.6, name: 'jump item' });
const jumpItems = Array.from({ length: 3 }, (_, i) => {
  const spin = new H.THREE.Group(), card = makeCard(jumpArt[0], { paper: H.paper, thickness: 0.06, edgeWidth: 0.04, pxPerUnit: 64, paint: jumpArt[1], back: 'mirror', folds: [], seed: 950 + i });
  card.position.y = 0.4; card.rotation.x = -0.7; spin.add(card); spin.scale.setScalar(2.1);
  const h = H.popup(null, null, { node: spin, height: 3.4, x: 0, z: Z_GOAL - 200, yaw: 0, level: true });
  h.group.visible = false;
  return { h, spin, on: false, z: 0, u: 0 };
});
console.log(`roadtrip game: ${scenery.length} scenery pieces, ${course.filter((o) => o.kind === 'rock').length} rocks, ${puddles.length} puddles, ${course.filter((o) => o.kind === 'coin').length} coins`);

// ---- the van (as the film's), now seen from behind: its tail is printed too ----------------------------------------
const VL = 6.2, VD = 2.5, VB = 0.58, VT = 3.35, T = 0.07;
const vanOpts = { paper: H.paper, thickness: T, edgeWidth: 0.05, pxPerUnit: 72, effects: 1 };
const vanSide = P2.drawnPiece((g, ink) => {
  g.fillStyle = ink(C.van); D2.rect(g, -VL / 2, VB, VL, VT - VB, 0.6);
  g.fillStyle = ink(C.vanCream); D2.rect(g, -VL / 2 + 0.05, 1.95, VL - 0.1, VT - 1.95 - 0.05, 0.55);
  g.fillStyle = ink(C.van); D2.rect(g, -VL / 2 + 0.05, 1.82, VL - 0.1, 0.22, 0.05);
  g.fillStyle = ink(C.vanWin); D2.rect(g, -2.65, 2.25, 1.15, 0.78, 0.14); D2.rect(g, -1.3, 2.25, 1.15, 0.78, 0.14); D2.rect(g, 0.05, 2.25, 1.0, 0.78, 0.14);
  D2.poly(g, [[1.35, 2.25], [2.6, 2.25], [2.85, 2.6], [2.85, 3.0], [1.35, 3.0]]);
  g.fillStyle = ink('#a9c6c4', 'print'); for (const x of [-2.5, -1.15, 0.2, 1.5]) D2.poly(g, [[x, 2.35], [x + 0.18, 2.35], [x + 0.5, 2.9], [x + 0.32, 2.9]]);
  g.fillStyle = ink(C.chrome); D2.rect(g, -VL / 2 - 0.12, VB - 0.02, 0.6, 0.28, 0.08); D2.rect(g, VL / 2 - 0.48, VB - 0.02, 0.6, 0.28, 0.08);
  g.fillStyle = ink('#fbe7a8'); D2.ell(g, VL / 2 - 0.2, 1.25, 0.16, 0.2);
  g.fillStyle = ink('#c8452d'); D2.rect(g, -VL / 2 - 0.02, 1.1, 0.16, 0.36, 0.05);
  g.fillStyle = ink(C.vanTrim, 'print'); D2.ell(g, -1.85, VB + 0.05, 0.78, 0.5); D2.ell(g, 1.85, VB + 0.05, 0.78, 0.5);
  g.fillStyle = ink(C.mustard, 'print'); D2.rect(g, -VL / 2 + 0.3, 1.55, VL - 0.6, 0.09);
}, { w: VL + 0.6, h: VT + 0.1, name: 'van side' });
const vanSideMirror = P2.drawnPiece((g, ink) => {          // the other side, drawn facing the other way
  g.save(); g.scale(-1, 1);
  g.fillStyle = ink(C.van); D2.rect(g, -VL / 2, VB, VL, VT - VB, 0.6);
  g.fillStyle = ink(C.vanCream); D2.rect(g, -VL / 2 + 0.05, 1.95, VL - 0.1, VT - 1.95 - 0.05, 0.55);
  g.fillStyle = ink(C.van); D2.rect(g, -VL / 2 + 0.05, 1.82, VL - 0.1, 0.22, 0.05);
  g.fillStyle = ink(C.vanWin); D2.rect(g, -2.65, 2.25, 1.15, 0.78, 0.14); D2.rect(g, -1.3, 2.25, 1.15, 0.78, 0.14); D2.rect(g, 0.05, 2.25, 1.0, 0.78, 0.14);
  D2.poly(g, [[1.35, 2.25], [2.6, 2.25], [2.85, 2.6], [2.85, 3.0], [1.35, 3.0]]);
  g.fillStyle = ink(C.chrome); D2.rect(g, -VL / 2 - 0.12, VB - 0.02, 0.6, 0.28, 0.08); D2.rect(g, VL / 2 - 0.48, VB - 0.02, 0.6, 0.28, 0.08);
  g.fillStyle = ink(C.vanTrim, 'print'); D2.ell(g, -1.85, VB + 0.05, 0.78, 0.5); D2.ell(g, 1.85, VB + 0.05, 0.78, 0.5);
  g.fillStyle = ink(C.mustard, 'print'); D2.rect(g, -VL / 2 + 0.3, 1.55, VL - 0.6, 0.09);
  g.restore();
}, { w: VL + 0.6, h: VT + 0.1, name: 'van side 2' });
const vanTail = P2.drawnPiece((g, ink) => {
  g.fillStyle = ink(C.van); D2.rect(g, -VD / 2, VB, VD, VT - VB, 0.4);
  g.fillStyle = ink(C.vanCream); D2.rect(g, -VD / 2 + 0.05, 1.95, VD - 0.1, VT - 2.0, 0.35);
  g.fillStyle = ink(C.vanWin); D2.rect(g, -0.9, 2.3, 1.8, 0.7, 0.14);
  g.fillStyle = ink('#c8452d'); D2.rect(g, -1.12, 1.05, 0.28, 0.5, 0.08); D2.rect(g, 0.84, 1.05, 0.28, 0.5, 0.08);
  g.fillStyle = ink(C.chrome); D2.rect(g, -VD / 2 - 0.05, VB - 0.02, VD + 0.1, 0.28, 0.08);
  g.fillStyle = ink('#f3e6c8'); D2.rect(g, -0.4, 0.85, 0.8, 0.32, 0.05);
  g.fillStyle = ink('#33261e'); D2.ell(g, 0, 1.55, 0.42, 0.42);
  g.fillStyle = ink(C.chrome); D2.ell(g, 0, 1.55, 0.2, 0.2);
  g.fillStyle = ink(C.mustard, 'print'); D2.rect(g, -VD / 2 + 0.1, 1.95, VD - 0.2, 0.08);
}, { w: VD + 0.3, h: VT + 0.1, name: 'van tail' });
const vanNose = P2.drawnPiece((g, ink) => {
  g.fillStyle = ink(C.van); D2.rect(g, -VD / 2, VB, VD, VT - VB, 0.4);
  g.fillStyle = ink(C.vanCream); D2.rect(g, -VD / 2 + 0.05, 1.95, VD - 0.1, VT - 2.0, 0.35);
  g.fillStyle = ink(C.vanWin); D2.rect(g, -1.0, 2.25, 2.0, 0.78, 0.14);
  g.fillStyle = ink('#fbe7a8'); D2.ell(g, -0.78, 1.25, 0.2, 0.2); D2.ell(g, 0.78, 1.25, 0.2, 0.2);
  g.fillStyle = ink(C.chrome); D2.rect(g, -VD / 2 - 0.05, VB - 0.02, VD + 0.1, 0.28, 0.08);
}, { w: VD + 0.3, h: VT + 0.1, name: 'van nose' });
const wheelArt = P2.drawnPiece((g, ink) => {
  g.fillStyle = ink('#33261e'); D2.ell(g, 0, 0.6, 0.6, 0.6);
  g.fillStyle = ink(C.chrome); D2.ell(g, 0, 0.6, 0.32, 0.32);
  g.fillStyle = ink('#7a6c5c', 'print'); for (let i = 0; i < 4; i++) { const a = i * Math.PI / 2; D2.ell(g, Math.cos(a) * 0.18, 0.6 + Math.sin(a) * 0.18, 0.06, 0.06); }
}, { w: 1.3, h: 1.3, name: 'wheel' });
const luggage = P2.drawnPiece((g, ink) => {
  g.fillStyle = ink(C.vanTrim); D2.rect(g, -2.6, 0, 5.0, 0.14, 0.04); D2.rect(g, -2.4, 0, 0.12, 0.35); D2.rect(g, 2.2, 0, 0.12, 0.35);
  g.fillStyle = ink(C.mustard); D2.rect(g, -2.1, 0.1, 1.6, 0.75, 0.12);
  g.fillStyle = ink(C.teal); D2.rect(g, -0.35, 0.1, 1.2, 0.6, 0.25);
  g.fillStyle = ink('#f3e6c8'); D2.ell(g, -0.3, 0.98, 2.4, 0.2);
  g.fillStyle = ink('#c8452d', 'print'); D2.rect(g, -2.5, 0.95, 4.4, 0.06);
}, { w: 5.4, h: 1.3, name: 'luggage' });
const plain = (c) => (P) => { P.gradient(P2.shade(c, 0.08), P2.shade(c, -0.1), 0.5); P.felt(); P.innerShade(P2.shade(c, -0.5), { alpha: 0.25, blurPx: 8 }); };
const vanGroup = new H.THREE.Group(), vanBody = new H.THREE.Group(); vanGroup.add(vanBody);
const vcard = ([pts, paint], o) => { const m = makeCard(pts, { ...vanOpts, paint, seed: o.seed, back: 'kraft', folds: [] }); m.position.set(o.x || 0, o.y || 0, o.z || 0); m.rotation.set(o.rx || 0, o.ry || 0, 0); (o.parent || vanBody).add(m); return m; };
vcard(vanSide, { z: VD / 2, seed: 501 });
vcard(vanSideMirror, { z: -VD / 2, ry: Math.PI, seed: 502 });
vcard(vanNose, { x: VL / 2 - 0.02, ry: Math.PI / 2, seed: 503 });
vcard(vanTail, { x: -VL / 2 + 0.02, ry: -Math.PI / 2, seed: 504 });
vcard([P2.shape.rect(VL - 0.3, VD - 0.05), plain(C.vanCream)], { y: VT - 0.02, z: VD / 2 - 0.02, rx: -Math.PI / 2, seed: 505 });
vcard(luggage, { y: VT + T, z: -0.1, seed: 506 });
const wheels = [];
for (const [wx, wz, ry] of [[-1.63, VD / 2 + T + 0.03, 0], [1.63, VD / 2 + T + 0.03, 0], [-1.63, -VD / 2 - T - 0.03, Math.PI], [1.63, -VD / 2 - T - 0.03, Math.PI]]) {
  const hub = new H.THREE.Group(); hub.position.set(wx, 0.6, wz); hub.rotation.y = ry; vanGroup.add(hub);
  vcard(wheelArt, { y: -0.6, parent: hub, seed: 510 + wheels.length }); wheels.push(hub);
}
vanBody.scale.x = 0.88;
const van = H.popup(null, null, { node: vanGroup, height: 4.2, x: roadX(Z_START), z: Z_START, yaw: Math.PI / 2, level: true });
const vanBaseY = van.group.position.y;

// ---- life: birds, butterflies, petals, cloud shadows; bursts for coins, rocks and splashes ---------------------------
const life = createLife({ scene: H.scene, camera: H.camera, heroHeight: H.heroHeight, seed: 23, wind: [0.94, 0.34] });
life.flock({ size: 6, height: 3.4, colors: ['#f6f1e6', '#e9e2d4'] });
life.cloudShadows({ count: 4 });
const sparkle = life.bursts({ capacity: 80, cut: 'confetti', colors: [C.gold, '#f6d978', '#f6efe3'] });
const dust = life.bursts({ capacity: 60, cut: 'confetti', colors: ['#b8a68a', '#8f8270', '#efe4cc'], gravity: 2.2 });
const splash = life.bursts({ capacity: 60, cut: 'confetti', colors: ['#a9c6c4', '#6fa3a6', '#f3ece0'], gravity: 2.4 });

// ---- the game -----------------------------------------------------------------------------------------------------
const $ = (id) => document.getElementById(id);
const music = new FeltPianoPlayer({
  bpm: 104, gain: 0.7, chordVel: 0.12, bassVel: 0.16, melodyVel: 0.2,
  bars: [
    { beats: 4, chord: [48, 55, 64], bass: [[0, 36], [2, 43]], melody: [[0, 72], [1, 74], [2, 76], [3, 79]] },
    { beats: 4, chord: [43, 50, 59], bass: [[0, 43], [2, 38]], melody: [[0, 79], [1.5, 77], [2, 76], [3, 74]] },
    { beats: 4, chord: [45, 52, 60], bass: [[0, 45], [2, 40]], melody: [[0, 72], [1, 76], [2, 74], [3, 72]] },
    { beats: 4, chord: [41, 48, 57], bass: [[0, 41], [2, 36]], melody: [[0, 69], [1, 72], [2.5, 74]] },
  ],
});
let muted = false;
$('mute').onclick = (e) => { e.stopPropagation(); muted = !muted; music.setMuted(muted); $('mute').textContent = muted ? '♪̸' : '♪'; };

const FRESH = () => ({ z: Z_START, u: 0, uv: 0, speed: 0, coins: 0, score: 0, hearts: 3, hurt: 0, slow: 0, spin: 0, bump: 0, si: 0, ri: 0, travelled: 0, shake: 0,
  gauge: 0, boost: 0, grace: 0, jumps: 0, jy: 0, jv: 0, itemT: 0, runT: 0 });
const S = { mode: 'title', count: 0, ...FRESH() };
const GAUGE_TIME = 12, BOOST_TIME = 2, ITEM_EVERY = 10, MAX_JUMPS = 3, JUMP_V = 8.5, GRAVITY = 24;
const input = { left: false, right: false, touch: 0 };
addEventListener('keydown', (e) => { if ([' ', 'ArrowUp', 'ArrowLeft', 'ArrowRight'].includes(e.key)) e.preventDefault(); if ([' ', 'ArrowUp', 'w', 'W'].includes(e.key) && S.mode === 'run' && !e.repeat) jump(); if (['ArrowLeft', 'a', 'A'].includes(e.key)) input.left = true; if (['ArrowRight', 'd', 'D'].includes(e.key)) input.right = true; if ((e.key === ' ' || e.key === 'Enter') && !$('go').disabled && !$('panel').classList.contains('hide')) $('go').click(); });
addEventListener('keyup', (e) => { if (['ArrowLeft', 'a', 'A'].includes(e.key)) input.left = false; if (['ArrowRight', 'd', 'D'].includes(e.key)) input.right = false; });
addEventListener('pointerdown', (e) => { if (e.target.closest('button')) return; input.touch = e.clientX < innerWidth / 2 ? -1 : 1; });
addEventListener('pointerup', () => { input.touch = 0; });
addEventListener('pointercancel', () => { input.touch = 0; });
let toastT = 0;
const toast = (msg) => { $('toast').textContent = msg; $('toast').style.opacity = 1; toastT = 1.1; };
const hud = () => {
  $('score').textContent = `🪙 ${S.coins} · ${S.score}점`;
  $('hearts').textContent = '♥'.repeat(S.hearts) + '♡'.repeat(3 - S.hearts);
  const k = Math.min(1, Math.max(0, (Z_START - S.z) / (Z_START - Z_GOAL)));
  $('track').querySelector('i').style.width = `${k * 100}%`; $('track').querySelector('b').style.left = `${k * 100}%`;
  $('jump').textContent = `⤴ 점프 ${S.jumps}/${MAX_JUMPS}`; $('jump').classList.toggle('empty', S.jumps === 0);
};
const gaugeHud = () => {
  const f = S.boost > 0 ? S.boost / BOOST_TIME : S.gauge;
  $('gauge').querySelector('i').style.width = `${f * 100}%`;
  $('gauge').querySelector('span').textContent = S.boost > 0 ? '🔥 부스터! 무적' : `부스터 ${Math.floor(S.gauge * 100)}%`;
  $('gauge').classList.toggle('full', S.boost > 0);
  $('speed').classList.toggle('on', S.boost > 0);
};
$('jump').onclick = (e) => { e.stopPropagation(); if (S.mode === 'run') jump(); };
const panel = (title, lines, button) => {
  $('panel').innerHTML = `<h1>${title}</h1>${lines.map((l) => `<p>${l}</p>`).join('')}<button id="go">${button}</button>`;
  $('panel').classList.remove('hide'); $('go').onclick = startRun;
};

// the world near the start folds up (on load and after every restart)
const raiseStart = () => {
  H.fold(van, true, 0.2);
  while (S.si < scenery.length && scenery[S.si].z > S.z - LEAD) { const p = scenery[S.si++]; p.h.set(1, 0.4 + Math.abs(p.z - S.z) * 0.03 + Math.random() * 0.15); }
  while (S.ri < roadPieces.length && roadPieces[S.ri].z > S.z - LEAD) { const o = roadPieces[S.ri++]; o.h.set(1, 0.6 + Math.abs(o.z - S.z) * 0.03); }
};
H.onRestart(() => {
  Object.assign(S, FRESH());
  for (const it of jumpItems) { it.on = false; it.h.group.visible = false; }
  for (const o of course) { o.done = false; if (o.h) o.h.group.visible = true; }
  vanGroup.visible = true; life.reset(H.target); pendingRaise = true;
});
let pendingRaise = true;

function startRun() {
  music.unlock(); if (!music.running) music.start();
  $('panel').classList.add('hide');
  if (S.mode !== 'title') window.__papercraft.restart();
  S.mode = 'count'; S.count = 3.2; $('count').classList.remove('hide'); $('hud').classList.remove('hide'); $('bottom').classList.remove('hide'); hud(); gaugeHud();
}
function smash(o) {                                      // in a boost: rocks fly apart, puddles just splash
  S.score += 20;
  if (o.kind === 'rock') { H.fold(o.h, false); dust.spawn([roadX(o.z) + o.u, 0.9, o.z], { count: 22, speed: [2, 3.5] }); S.shake = 0.25; toast('와장창! +20'); }
  else splash.spawn([S.x, 0.3, S.z], { count: 16, speed: [1.5, 2.6] });
  H.recordFlap({ size: 0.7, up: true });
}
function jump() {
  if (S.jumps <= 0 || S.jy > 0 || S.jv !== 0) return;
  S.jumps--; S.jv = JUMP_V; music.chime([67, 74], { vel: 0.07, step: 0.04 }); hud();
}
function hit(o) {
  if (S.boost > 0) return smash(o);
  if (S.hurt > 0 || S.grace > 0) return;
  S.gauge = 0;
  S.hearts--; S.hurt = 1.4; S.shake = 0.5; S.speed *= 0.45;
  if (o.kind === 'rock') { H.fold(o.h, false); S.bump = 0.45; dust.spawn([roadX(o.z) + o.u, 0.8, o.z], { count: 16, speed: [1, 2] }); toast('쿵! 바위에 부딪혔어요'); }
  else { S.spin = 1.0; splash.spawn([S.x, 0.3, S.z], { count: 20, speed: [1.2, 2.2] }); toast('첨벙! 웅덩이'); }
  H.recordFlap({ size: 0.9, up: false });
  if (S.hearts <= 0) end(false);
  hud();
}
function end(won) {
  S.mode = won ? 'goal' : 'over'; $('count').classList.add('hide'); S.boost = 0; $('speed').classList.remove('on');
  if (won) { S.score += 200 + S.hearts * 100; music.chime([72, 76, 79, 84, 88]); }
  hud();
  setTimeout(() => panel(won ? '캠프 도착! 🏕' : '여행 끝…', [
    won ? '호숫가 캠프에 무사히 도착했어요' : '하트를 모두 잃었어요',
    `동전 ${S.coins}개 · 점수 ${S.score}점`,
    `달린 거리 ${Math.min(Z_START - Z_GOAL, Math.round(Z_START - S.z))} / ${Z_START - Z_GOAL}`,
  ], '다시 달리기'), won ? 1600 : 900);
}

H.onStep((t, dt) => {
  if (pendingRaise) { pendingRaise = false; raiseStart(); }
  if (toastT > 0 && (toastT -= dt) <= 0) $('toast').style.opacity = 0;
  if (S.mode === 'count') {
    S.count -= dt; const n = Math.ceil(S.count - 0.2);
    $('count').textContent = n > 0 ? String(n) : '출발!';
    if (S.count <= 0) { S.mode = 'run'; $('count').classList.add('hide'); }
  }
  const running = S.mode === 'run';
  // speed: up to a cruise that rises along the course; slower in a spin
  const k = Math.min(1, (Z_START - S.z) / (Z_START - Z_GOAL));
  const cruise = running ? 15 + 8 * k : 0;
  S.speed += (cruise * (S.spin > 0 ? 0.5 : 1) * (S.boost > 0 ? 1.8 : 1) - S.speed) * Math.min(1, dt * (S.boost > 0 ? 4 : running ? 1.1 : 2.5));
  S.grace = Math.max(0, S.grace - dt);
  // the jump: up, a little hang, down with a bump
  if (S.jv !== 0 || S.jy > 0) { S.jv -= GRAVITY * dt; S.jy += S.jv * dt; if (S.jy <= 0) { S.jy = 0; S.jv = 0; S.bump = 0.25; dust.spawn([S.x, 0.3, S.z], { count: 8, speed: [0.6, 1.2] }); } }
  // steering: hold left / right; the van slides across the lanes with a little inertia
  const steer = running ? (input.right ? 1 : 0) - (input.left ? 1 : 0) + input.touch : 0;
  S.uv += (Math.max(-1, Math.min(1, steer)) * 11 - S.uv) * Math.min(1, dt * 9);
  S.u += S.uv * dt;
  const lim = ROAD_HALF - 1.4; if (Math.abs(S.u) > lim) { S.u = Math.sign(S.u) * lim; S.uv *= -0.2; }
  const dz = S.speed * dt; S.z -= dz; S.travelled += dz;
  if (running) { S.dist = (S.dist || 0) + dz; if (S.dist >= 1) { S.score += Math.floor(S.dist); S.dist %= 1; } }
  S.x = roadX(S.z) + S.u;
  // the van: on the road, turned along it, leaning into the steer, a bump, a spin, a blink while hurt
  S.hurt = Math.max(0, S.hurt - dt); S.spin = Math.max(0, S.spin - dt); S.bump = Math.max(0, S.bump - dt); S.shake = Math.max(0, S.shake - dt);
  van.group.position.set(S.x, vanBaseY + S.jy, S.z);
  const heading = Math.atan2(1, -roadDX(S.z) + S.uv / Math.max(S.speed, 6));
  van.group.rotation.y = heading + Math.sin(S.spin * 14) * S.spin * 0.5;
  vanBody.position.y = Math.sin((0.45 - S.bump) * 7) * S.bump * 1.4 + Math.min(1, S.speed / 6) * 0.03 * Math.sin(t * 17);
  vanBody.rotation.x = -S.uv * 0.012; vanBody.rotation.z = S.jy > 0 ? S.jv * 0.025 : 0;
  vanGroup.visible = S.hurt > 0 ? Math.floor(S.hurt * 10) % 2 === 0 : true;
  for (const w of wheels) w.rotation.z = (w.rotation.y ? 1 : -1) * S.travelled / 0.6;
  // the world folds up ahead
  while (S.si < scenery.length && scenery[S.si].z > S.z - LEAD) { const p = scenery[S.si++]; p.h.set(1, Math.random() * 0.12); }
  while (S.ri < roadPieces.length && roadPieces[S.ri].z > S.z - LEAD) { const o = roadPieces[S.ri++]; if (o.kind === 'rock') H.fold(o.h, true, 0); else o.h.set(1, 0); }
  // coins spin
  for (let i = Math.max(0, S.ri - 40); i < S.ri; i++) { const o = roadPieces[i]; if (o.spin) { o.spin.rotation.y = 0.55 * Math.sin(t * 3 + o.spin.userData.phase); o.spin.position.y = 0.15 * Math.sin(t * 4 + o.spin.userData.phase); } }   // coins rock and bob, their face always toward you
  // collisions
  if (running) {
    for (const o of course) {
      if (o.done || o.z > S.z + 4 || o.z < S.z - 4) continue;
      if (o.kind !== 'coin' && S.jy > 0.35) continue;          // flying over it
      const ox = roadX(o.z) + o.u;
      if (Math.abs(ox - S.x) < 1.1 + o.r * (o.kind === 'puddle' ? 1.0 : 0.85) && Math.abs(o.z - S.z) < 2.4 + o.r * 0.5) {
        o.done = true;
        if (o.kind === 'coin') { S.coins++; S.score += 10; o.h.group.visible = false; sparkle.spawn([ox, 1.2, o.z], { count: 10, speed: [0.8, 1.6] }); music.chime([84, 88], { vel: 0.08, step: 0.05 }); hud(); }
        else hit(o);
      }
    }
    // jump items: one comes onto the road every ITEM_EVERY seconds, in a lane clear of rocks and puddles
    S.runT += dt; S.itemT += dt;
    if (S.itemT >= ITEM_EVERY && S.z - LEAD + 4 > Z_GOAL + 20) {
      const it = jumpItems.find((j) => !j.on);
      if (it) {
        S.itemT = 0;
        const z = S.z - (LEAD - 4), lanes = [-1, 0, 1].sort(() => Math.random() - 0.5);
        const lane = lanes.find((l) => !course.some((o) => o.kind !== 'coin' && Math.abs(o.z - z) < 5 && Math.abs(o.u - l * LANE) < 2.2)) ?? lanes[0];
        Object.assign(it, { on: true, z, u: lane * LANE });
        it.h.group.position.x = roadX(z) + it.u; it.h.group.position.z = z; it.h.group.visible = true; it.h.set(0, 0); it.h.set(1, 0.05);
      }
    }
    for (const it of jumpItems) {
      if (!it.on) continue;
      it.spin.rotation.y = 0.55 * Math.sin(t * 3 + it.z); it.spin.position.y = 0.2 * Math.sin(t * 4 + it.z);
      const ix = roadX(it.z) + it.u;
      if (Math.abs(ix - S.x) < 2.0 && Math.abs(it.z - S.z) < 2.9) {
        it.on = false; it.h.group.visible = false;
        if (S.jumps < MAX_JUMPS) { S.jumps++; toast('점프 아이템! ⤴'); } else { S.score += 30; toast('점프 가득! +30'); }
        sparkle.spawn([ix, 1.4, it.z], { count: 14, speed: [1, 2] }); music.chime([79, 83, 86], { vel: 0.08, step: 0.05 }); hud();
      } else if (it.z > S.z + 14) { it.on = false; it.h.group.visible = false; }
    }
    // the booster gauge fills while you drive clean; full, it fires: 2 seconds fast and unbreakable
    if (S.boost > 0) {
      if ((S.boost -= dt) <= 0) { S.boost = 0; S.gauge = 0; S.grace = 0.5; }
      if (Math.random() < 0.6) dust.spawn([S.x + (Math.random() - 0.5) * 2, 0.3, S.z + 3], { count: 2, speed: [0.5, 1] });
    } else if (S.hurt <= 0 && (S.gauge += dt / GAUGE_TIME) >= 1) {
      S.gauge = 1; S.boost = BOOST_TIME; S.shake = 0.3; toast('🔥 부스터!'); music.chime([72, 79, 84, 91], { vel: 0.09, step: 0.04 });
    }
    gaugeHud();
    if (S.z <= Z_GOAL) end(true);
    if (Math.round(t * 10) % 3 === 0) hud();
  }
});
let baseFov = null;
H.setCameraController((t, dt, ctx) => {
  // frame the road and ~9 units of roadside on each side whatever the window's shape; the van sits low in the frame
  const cam = ctx.camera; if (baseFov === null) baseFov = cam.fov;
  const wantFov = baseFov + (S.boost > 0 ? 14 : 0); if (Math.abs(cam.fov - wantFov) > 0.05) { cam.fov += (wantFov - cam.fov) * Math.min(1, dt * 6); cam.updateProjectionMatrix(); }
  const tanV = Math.tan(baseFov * Math.PI / 360), halfW = ROAD_HALF + 9;
  const dist = Math.min(70, Math.max(28, halfW / (tanV * cam.aspect)));
  const p = 50 * Math.PI / 180, ahead = dist * 0.17 + 1.5, tz = S.z - ahead, tx = roadX(tz) * 0.65 + S.x * 0.35;
  const sh = S.shake > 0 ? Math.sin(t * 60) * S.shake * 0.5 : 0;
  ctx.target.set(tx + sh, 1, tz);
  ctx.camera.position.set(tx + sh, 1 + dist * Math.sin(p), tz + dist * Math.cos(p));
  ctx.camera.lookAt(ctx.target);
  ctx.setFocus(S.x, 1.2, S.z - 7);
  ctx.fitShadow(ctx.lights, ctx.target);
  const k = Math.min(1, Math.max(0, (Z_START - S.z) / (Z_START - Z_GOAL)));
  H.mixMood('day', 'golden', 0.65 * Math.max(0, (k - 0.55) / 0.45));
});
H.onStep((t, dt) => life.update(dt, H.target));

H.start();
window.__game = S; window.__test = { course, jumpItems };   // for testing in the console
$('go').disabled = false; $('go').textContent = '출발하기';
$('go').onclick = startRun;
