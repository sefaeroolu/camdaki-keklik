// Bina: prosedürel dokular, ızgara harita, geometri, ışın testi, çarpışma, yol bulma
import * as THREE from 'three';
import { MAPS } from './maps.js';
export { MAPS };
export const C = 0.4;
export const UP = 3.2;        // ikinci katın zemin yüksekliği
export let W = 90, H = 62, TOP = 3, SKY = 3, map = MAPS[0], rooms = [], NL = 1, GY = 0;   // NL: kat sayısı, GY: giriş katının yüksekliği (altında bodrum varsa 3,2)
let seed = 7;
export const srnd = () => { seed = (seed * 1664525 + 1013904223) >>> 0; return seed / 4294967296; };

/* ---------- dokular ---------- */
const N = 512;
function noise(period, oct) {
  const out = new Float32Array(N * N); let amp = 1, tot = 0;
  for (let o = 0; o < oct; o++) {
    const g = new Float32Array(period * period).map(srnd);
    for (let y = 0; y < N; y++) {
      const fy = y / N * period, y0 = fy | 0, y1 = (y0 + 1) % period; let ty = fy - y0; ty = ty * ty * (3 - 2 * ty);
      for (let x = 0; x < N; x++) {
        const fx = x / N * period, x0 = fx | 0, x1 = (x0 + 1) % period; let tx = fx - x0; tx = tx * tx * (3 - 2 * tx);
        const a = g[y0 * period + x0], b = g[y0 * period + x1], c = g[y1 * period + x0], d = g[y1 * period + x1];
        out[y * N + x] += amp * (a + (b - a) * tx + (c - a) * ty + (a - b - c + d) * tx * ty);
      }
    }
    tot += amp; amp *= 0.55; period *= 2;
  }
  return out.map(v => v / tot);
}
const mix = (a, b, t) => a + (b - a) * t, sm = (a, b, x) => { x = Math.min(1, Math.max(0, (x - a) / (b - a))); return x * x * (3 - 2 * x); };
function material(fn, bump, extra = {}) {
  const col = new Uint8Array(N * N * 4), nor = new Uint8Array(N * N * 4), rou = new Uint8Array(N * N * 4), h = new Float32Array(N * N);
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
    const i = y * N + x, r = fn(x / N, y / N, i, x, y);
    for (let k = 0; k < 3; k++) col[i * 4 + k] = Math.max(0, Math.min(255, r[k]));
    col[i * 4 + 3] = 255; h[i] = r[3]; rou[i * 4 + 1] = Math.min(1, Math.max(0, r[4])) * 255; rou[i * 4 + 3] = 255;
  }
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
    const i = y * N + x, dx = (h[y * N + (x + 1) % N] - h[y * N + (x + N - 1) % N]) * bump, dy = (h[((y + 1) % N) * N + x] - h[((y + N - 1) % N) * N + x]) * bump;
    const l = 1 / Math.hypot(dx, dy, 1); nor[i * 4] = (-dx * l * .5 + .5) * 255; nor[i * 4 + 1] = (-dy * l * .5 + .5) * 255; nor[i * 4 + 2] = (l * .5 + .5) * 255; nor[i * 4 + 3] = 255;
  }
  const T = (d, srgb) => { const t = new THREE.DataTexture(d, N, N); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.magFilter = THREE.LinearFilter; t.minFilter = THREE.LinearMipmapLinearFilter; t.generateMipmaps = true; t.anisotropy = 8; if (srgb) t.colorSpace = THREE.SRGBColorSpace; t.needsUpdate = true; return t; };
  return new THREE.MeshStandardMaterial({ map: T(col, 1), normalMap: T(nor), roughnessMap: T(rou), roughness: 1, metalness: 0, vertexColors: true, shadowSide: THREE.DoubleSide, ...extra });
}
export const mats = {}, lazy = {};
export function buildMaterials() {
  const A = noise(4, 7), B = noise(8, 6), F = noise(64, 3), S = noise(3, 5);
  const streak = (x, y) => F[((y >> 4) * N + x) % (N * N)];
  const wall = (base, band, peel) => (u, v, i, x, y) => {
    const isBand = v < .42, c = isBand ? band : base, p = sm(peel, peel + .025, A[i] * .7 + B[i] * .3 + (v < .16 ? .1 * (1 - v / .16) : 0));
    const line = Math.abs(v - .42) < .006 ? .55 : 1, dirt = (1 - .55 * sm(.2, 0, v)) * (1 - .4 * sm(.88, 1, v)) * mix(.68, 1.05, S[i]) * mix(1, .72, sm(.55, .75, streak(x, y)) * sm(.3, 1, v));
    const con = 118 + 50 * (F[i] - .5) + 40 * (B[i] - .5);
    return [0, 1, 2].map(k => mix(c[k] * line, con * [1, .96, .9][k], p) * dirt).concat([(1 - p) * .55 + F[i] * .12, mix(isBand ? .42 : .7, .95, p) + .2 * (B[i] - .5)]);
  };
  mats.plaster = material(wall([176, 172, 156], [74, 96, 90], .6), 3);
  mats.ochre = material(wall([170, 160, 138], [122, 84, 58], .58), 3);
  mats.concrete = material((u, v, i, x, y) => {
    const seam = Math.min(Math.abs(u * 2 % 1 - .5), Math.abs(v * 3 % 1 - .5)) < .006 ? .6 : 1, d = mix(.6, 1.15, S[i]) * (1 - .4 * sm(.15, 0, v)) * mix(1, .7, sm(.6, .75, streak(x, y)));
    const c = (112 + 60 * (B[i] - .5) + 36 * (F[i] - .5)) * d * seam; return [c, c * .98, c * .94, B[i] * .5 + F[i] * .2 + (seam < 1 ? -.4 : 0), .88];
  }, 3);
  const tiles = (n, a, b, grout) => (u, v, i) => {
    const tx = u * n, ty = v * n, fx = tx % 1, fy = ty % 1, e = Math.min(fx, 1 - fx, fy, 1 - fy), g = sm(.03, .05, e), id = Math.sin((tx | 0) * 12.99 + (ty | 0) * 78.2) * 43758.5 % 1;
    const miss = Math.abs(id) > .955 ? 1 : 0, d = mix(.5, 1.08, sm(.25, .7, A[i])) * (1 + .1 * id), c = miss ? [92, 88, 80] : ((tx | 0) + (ty | 0)) % 2 ? a : b;
    return c.map((k, j) => mix(grout[j], k, g) * d * (miss ? .8 + .5 * (F[i] - .5) : 1)).concat([g * (miss ? .1 : .5) + F[i] * .05, miss ? .95 : mix(.85, .22, sm(.35, .62, A[i])) + .2 * (1 - g)]);
  };
  mats.tile = material(tiles(12, [178, 184, 178], [172, 178, 174], [70, 68, 62]), 4);
  mats.floor = material(tiles(4, [104, 100, 90], [88, 88, 80], [36, 34, 31]), 3);
  mats.slab = material((u, v, i) => { const w = sm(.52, .66, A[i]), c = (100 + 50 * (B[i] - .5) + 34 * (F[i] - .5)) * mix(1, .5, w); return [c, c * .97, c * .92, (B[i] * .5 + F[i] * .2) * (1 - w), mix(.9, .12, w)]; }, 3);
  mats.ceil = material((u, v, i) => { const st = sm(.56, .68, A[i]), c = 132 * mix(.75, 1.1, B[i]); return [c * mix(1, .62, st), c * mix(.97, .5, st), c * mix(.9, .38, st), B[i] * .4 + F[i] * .2, .95]; }, 3);
  mats.wood = material((u, v, i, x, y) => { const g = F[(((y >> 1) * N) + (x >> 5)) % (N * N)], c = mix(.6, 1.1, g) * mix(.6, 1.1, A[i]); return [112 * c, 80 * c, 52 * c, g * .4, .65 + .25 * A[i]]; }, 2);
  mats.metal = material((u, v, i) => { const r = sm(.56, .66, A[i] * .6 + B[i] * .4), c = mix(.75, 1.05, B[i]); return [mix(84, 96, r) * c, mix(94, 56, r) * c, mix(92, 34, r) * c, (1 - r) * .5 + F[i] * .15 * r, mix(.42, .95, r)]; }, 3, { metalness: .35 });
  mats.dark = material((u, v, i) => { const c = 34 + 22 * (B[i] - .5); return [c, c, c * 1.03, F[i] * .3, .6 + .3 * (A[i] - .5)]; }, 2);
  lazy.grass = () => material((u, v, i) => { const m = sm(.5, .66, A[i]), g = mix(.6, 1.2, F[i]) * mix(.7, 1.1, B[i]); return [mix(62, 84, m) * g, mix(74, 70, m) * g, mix(38, 50, m) * g, F[i] * .8 + B[i] * .4, .97]; }, 4);
  lazy.snow = () => material((u, v, i) => { const g = mix(.8, 1.04, A[i]) * mix(.94, 1.04, B[i]), t = sm(.6, .72, A[i]) * .3, sp = F[i] > .82 ? 16 : 0; return [mix(196, 120, t) * g + sp, mix(204, 118, t) * g + sp, mix(216, 116, t) * g + sp, A[i] * 1.5 + B[i] * .8 + F[i] * .22, mix(.82, .6, F[i])]; }, 5);
  lazy.sand = () => material((u, v, i) => { const d = Math.sin((v * 14 + A[i] * 2.2 + S[i] * 2) * 6.28318) * .5 + .5, g = mix(.86, 1.06, B[i]) * mix(.9, 1.06, F[i]) * mix(.94, 1.03, d); return [196 * g, 160 * g, 112 * g, d * .35 + F[i] * .3 + A[i] * .6, .97]; }, 4);
  lazy.carpet = () => material((u, v, i, x, y) => { const c = 74 * mix(.7, 1.1, A[i]) * (.8 + .4 * F[i]) * ((x >> 7) + (y >> 7) & 1 ? 1 : .88) * ((x & 127) < 2 || (y & 127) < 2 ? .75 : 1); return [c * .92, c, c * 1.16, F[i] * .7, .98]; }, 3);
  lazy.gravel = () => material((u, v, i) => { const g = mix(.45, 1.25, F[i]) * mix(.75, 1.1, A[i]); return [118 * g, 110 * g, 96 * g, F[i] * 1.2, .96]; }, 5);
  lazy.asphalt = () => material((u, v, i) => { const w = sm(.54, .64, A[i]), cr = Math.abs(S[i] - .5) < .006 ? .5 : 1, c = 92 * mix(.7, 1.2, F[i]) * mix(.85, 1.1, B[i]) * cr * mix(1, .55, w); return [c, c, c * .99, (F[i] * .5 + (cr < 1 ? -.4 : 0)) * (1 - w), mix(.94, .1, w)]; }, 4);
  lazy.brick = () => material((u, v, i) => { const y = v * 18, row = y | 0, x = u * 8 + (row & 1) * .5, e = Math.min((x % 1) * 2.4, (1 - x % 1) * 2.4, y % 1, 1 - y % 1), g = sm(.06, .13, e), id = Math.abs(Math.sin((x | 0) * 12.9 + row * 78.2) * 43758.5 % 1), d = mix(.6, 1.1, S[i]) * (1 - .4 * sm(.12, 0, v)), k = mix(.65, 1.15, id) * mix(.8, 1.15, B[i]); return [mix(116, 128 * k, g) * d, mix(110, 82 * k, g) * d, mix(100, 62 * k, g) * d, g * .6 + F[i] * .2, .92]; }, 4);
  lazy.plank = () => material((u, v, i, x, y) => { const p = v * 10, n = p | 0, e = Math.min(p % 1, 1 - p % 1), id = Math.abs(Math.sin(n * 91.7) * 4375.5 % 1), g = F[((y >> 1) * N + (x >> 4)) % (N * N)], c = mix(.6, 1.05, g) * mix(.65, 1.1, id) * mix(.6, 1.1, A[i]) * sm(.01, .05, e); return [112 * c, 82 * c, 56 * c, sm(.01, .06, e) * .6 + g * .2, mix(.55, .9, A[i])]; }, 3);
  lazy.cont = () => material((u, v, i) => { const w = u * 10 % 1, h = sm(.1, .25, w) - sm(.6, .75, w), q = sm(.6, .68, A[i] * .6 + B[i] * .4 + (v % 1 < .08 ? .05 : 0)), c = mix(.8, 1.05, S[i]) * 122; return [mix(c, 92, q), mix(c, 54, q), mix(c, 34, q), h * 1.6 + F[i] * .1, mix(.55, .95, q)]; }, 5, { metalness: .15 });
  lazy.hedge = () => material((u, v, i) => { const g = mix(.25, 1.3, F[i]) * mix(.7, 1.1, B[i]); return [44 * g, 62 * g, 30 * g, F[i] * 1.4, .95]; }, 5);
  lazy.bark = () => material((u, v, i, x, y) => { const g = F[((y >> 4) * N + x) % (N * N)], c = mix(.45, 1.15, g) * mix(.8, 1.1, B[i]); return [88 * c, 74 * c, 58 * c, g, .95]; }, 5);
  lazy.rooftile = () => material((u, v, i) => { const y = v * 12, x = u * 10 + ((y | 0) & 1) * .5, k = (1 - y % 1) * .6 + Math.sin((x % 1) * 3.14) * .4, c = mix(.6, 1.1, A[i]) * mix(.55, 1.05, k); return [112 * c, 62 * c, 48 * c, k, .9]; }, 5);
  mats.cloth = material((u, v, i, x, y) => { const c = 150 * mix(.6, 1.1, A[i]) * (.85 + .15 * ((x ^ y) & 2)); return [c, c * .96, c * .86, F[i] * .5, .98]; }, 2);
}

/* ---------- harita ---------- */
let grid;           // hücre başına dolu [alt,üst] aralıkları
let room, wide, nodeH, isWall, lvOff = 0, tint = [1, 1, 1], leaves = [], world = null, sun = null;
const id = (x, z) => z * W + x;
MAPS[0].rooms = [
  { n: 'koridor', x: [1, 88], z: [27, 34], wall: 'plaster', floor: 'floor' }, { n: 'merdiven', x: [90, 111], z: [22, 39], wall: 'plaster', floor: 'slab', wp: 1 },
  { n: 'arşiv', x: [1, 19], z: [1, 25], wall: 'ochre', floor: 'floor' }, { n: 'yatakhane', x: [21, 43], z: [1, 25], wall: 'plaster', floor: 'floor' },
  { n: 'ofis', x: [45, 65], z: [1, 25], wall: 'ochre', floor: 'floor' }, { n: 'jeneratör', x: [67, 88], z: [1, 25], wall: 'concrete', floor: 'slab' },
  { n: 'kantin', x: [1, 25], z: [36, 60], wall: 'plaster', floor: 'floor' }, { n: 'depo', x: [27, 49], z: [36, 60], wall: 'concrete', floor: 'slab' },
  { n: 'yıkanma', x: [51, 71], z: [36, 60], wall: 'tile', floor: 'slab' }, { n: 'lojman', x: [73, 88], z: [36, 60], wall: 'ochre', floor: 'floor' }];
let boxes = {};      // malzeme -> geometri tamponu
let Y0 = 0;          // kurulan katın taban yüksekliği
const buf = m => boxes[m] ??= { p: [], n: [], u: [], c: [], i: [] };
function quad(m, a, b, c, d, n, uv, shade = 1) {
  const g = buf(m), k = g.p.length / 3; for (const q of [a, b, c, d]) g.p.push(q[0], q[1] + Y0, q[2]);
  for (let j = 0; j < 4; j++) { g.n.push(...n); const s = Array.isArray(shade) ? shade[j] : shade; g.c.push(s * tint[0], s * tint[1], s * tint[2]); }
  g.u.push(...uv); g.i.push(k, k + 1, k + 2, k, k + 2, k + 3);
}
const V = new THREE.Vector3(), Q = new THREE.Quaternion(), Y = new THREE.Vector3(0, 1, 0);
export function box(m, x, y, z, w, h, d, ry = 0, shade = 1, s = .7) {   // merkez x,z ; alt y
  Q.setFromAxisAngle(Y, ry); const o = srnd(), P = (a, b, c) => { V.set(a * w / 2, 0, c * d / 2).applyQuaternion(Q); return [V.x + x, y + (b > 0 ? h : 0), V.z + z]; }, Nn = (a, b, c) => V.set(a, b, c).applyQuaternion(Q).toArray();
  const uv = (a, b) => [o, o, o + a * s, o, o + a * s, o + b * s, o, o + b * s];
  quad(m, P(-1, -1, 1), P(1, -1, 1), P(1, 1, 1), P(-1, 1, 1), Nn(0, 0, 1), uv(w, h), shade); quad(m, P(1, -1, -1), P(-1, -1, -1), P(-1, 1, -1), P(1, 1, -1), Nn(0, 0, -1), uv(w, h), shade);
  quad(m, P(1, -1, 1), P(1, -1, -1), P(1, 1, -1), P(1, 1, 1), Nn(1, 0, 0), uv(d, h), shade); quad(m, P(-1, -1, -1), P(-1, -1, 1), P(-1, 1, 1), P(-1, 1, -1), Nn(-1, 0, 0), uv(d, h), shade);
  quad(m, P(-1, 1, 1), P(1, 1, 1), P(1, 1, -1), P(-1, 1, -1), Nn(0, 1, 0), uv(w, d), shade); if (y > .02) quad(m, P(-1, -1, -1), P(1, -1, -1), P(1, -1, 1), P(-1, -1, 1), Nn(0, -1, 0), uv(w, d), shade);
}
// hücre dikdörtgenini katı yap
function solid(cx, cz, cw, cd, lo, hi) { for (let z = cz; z < cz + cd; z++) for (let x = cx; x < cx + cw; x++) if (x >= 0 && z >= 0 && x < W && z < H) grid[id(x, z)].push([lo, hi]); }
// hücre hizalı, çarpışmalı kutu
function prop(m, cx, cz, cw, cd, lo, hi, inset = .03, shade = 1) { solid(cx, cz, cw, cd, lo, hi); box(m, (cx + cw / 2) * C, lo, (cz + cd / 2) * C, cw * C - inset * 2, hi - lo, cd * C - inset * 2, 0, shade); }

function table(cx, cz, cw, cd, m = 'wood') {
  solid(cx, cz, cw, cd, 0, .76); const x = cx * C, z = cz * C, w = cw * C, d = cd * C;
  box(m, x + w / 2, .71, z + d / 2, w, .05, d);
  for (const [a, b] of [[.05, .05], [w - .05, .05], [.05, d - .05], [w - .05, d - .05]]) box('metal', x + a, 0, z + b, .05, .71, .05);
}
function chair(x, z, r, fallen) { if (fallen) { box('dark', x, 0, z, .42, .4, .04, r); box('metal', x, .02, z + .2, .4, .03, .45, r); return; } const s = Math.sin(r), c = Math.cos(r); box('dark', x, .43, z, .42, .04, .42, r); box('dark', x - s * .2, .6, z - c * .2, .42, .32, .03, r); for (const [a, b] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) box('metal', x + (a * c + b * s) * .18, 0, z + (b * c - a * s) * .18, .025, .43, .025, r); }
function bed(cx, cz) { solid(cx, cz, 3, 5, 0, .55); const x = (cx + 1.5) * C, z = (cz + 2.5) * C; box('metal', x, .28, z, .95, .05, 1.95); box('cloth', x, .33, z, .9, .17, 1.88); box('cloth', x, .5, z - .72, .6, .1, .35, .1, 1.3); for (const s of [-1, 1]) { for (const t of [-1, 1]) box('metal', x + s * .46, 0, z + t * .97, .04, s && t < 0 ? 1.05 : .75, .04); for (let i = -4; i <= 4; i++) i && box('metal', x + i * .1, .35, z + s * .97, .015, s < 0 ? .68 : .38, .015); box('metal', x, s < 0 ? 1.02 : .72, z + s * .97, .95, .03, .03); } }
function shelf(cx, cz, cw, cd) { solid(cx, cz, cw, cd, 0, 2.1); const x = (cx + cw / 2) * C, z = (cz + cd / 2) * C, w = cw * C - .06, d = cd * C - .06; for (const a of [-1, 1]) for (const b of [-1, 1]) box('metal', x + a * w / 2, 0, z + b * d / 2, .04, 2.1, .04); for (let i = 0; i < 5; i++) { box('metal', x, .1 + i * .48, z, w, .03, d); let run = 0; const L = Math.max(w, d); while (run < L - .3 && i < 4) { const k = .18 + srnd() * .25; if (srnd() < .75) { const o = run + k / 2 - L / 2, hh = .15 + srnd() * .24; box(srnd() < .6 ? 'wood' : 'cloth', w > d ? x + o : x, .13 + i * .48, w > d ? z : z + o, w > d ? k - .03 : d * .8, hh, w > d ? d * .8 : k - .03, (srnd() - .5) * .1, .6 + srnd() * .7); } run += k; } } }
function barrel(cx, cz) { solid(cx, cz, 2, 2, 0, .9); const x = (cx + 1) * C, z = (cz + 1) * C, r = .3, n = 18, sh = .7 + srnd() * .5; for (let i = 0; i < n; i++) { const a = i / n * 6.2832, b = (i + 1) / n * 6.2832, A = [Math.cos(a), Math.sin(a)], B = [Math.cos(b), Math.sin(b)]; quad('metal', [x + B[0] * r, 0, z + B[1] * r], [x + A[0] * r, 0, z + A[1] * r], [x + A[0] * r, .9, z + A[1] * r], [x + B[0] * r, .9, z + B[1] * r], [(A[0] + B[0]) / 2, 0, (A[1] + B[1]) / 2], [(i + 1) / n * 2, 0, i / n * 2, 0, i / n * 2, .9, (i + 1) / n * 2, .9], sh); quad('metal', [x, .88, z], [x + B[0] * r, .88, z + B[1] * r], [x + A[0] * r, .88, z + A[1] * r], [x, .88, z], [0, 1, 0], [0, 0, .3, 0, .3, .3, 0, 0], sh * .7); } }
const crate = (cx, cz, s, h = s * C, y = 0) => { prop('wood', cx, cz, s, s, y, y + h, .02, .85); const x = (cx + s / 2) * C, z = (cz + s / 2) * C, w = s * C; for (const a of [-1, 1]) { box('wood', x, y + (a > 0 ? h - .09 : 0), z, w, .09, w, 0, 1.15); box('wood', x + a * (w / 2 - .05), y, z, .1, h, w + .005, 0, 1.1); } };

/* bahçe ve saha parçaları */
const R = () => srnd() - .5;
function leaf(x, y, z, s, c) { leaves.push([x, y + Y0, z, s, c]); }
function bush(x, y, z, s) { for (let i = 0; i < 4; i++) leaf(x + R() * s, y + s * (.3 + srnd() * .6), z + R() * s, s * 1.5, .7 + srnd() * .5); }
function hedge(cx, cz, cw, cd, h) { solid(cx, cz, cw, cd, 0, h); box('hedge', (cx + cw / 2) * C, 0, (cz + cd / 2) * C, cw * C - .12, h - .08, cd * C - .12, 0, .8); const n = cw * cd * 5; for (let i = 0; i < n; i++) { const top = srnd() < .4, a = srnd(), b = srnd(), e = srnd() < cw / (cw + cd); leaf((cx + (top || e ? a * cw : a < .5 ? .1 : cw - .1)) * C, top ? h - .06 : b * h, (cz + (top || !e ? b * cd : a < .5 ? .1 : cd - .1)) * C, .3 + srnd() * .16, .6 + b * .5); } }
function limb(m, a, b, r0, r1, n = 8) { const d = V.set(b[0] - a[0], b[1] - a[1], b[2] - a[2]).clone(), L = d.length(); d.normalize(); const u = new THREE.Vector3(Math.abs(d.y) > .9 ? 1 : 0, Math.abs(d.y) > .9 ? 0 : 1, 0).cross(d).normalize(), w = new THREE.Vector3().crossVectors(d, u); for (let i = 0; i < n; i++) { const p = [i, i + 1].map(k => { const q = k / n * 6.2832; return u.clone().multiplyScalar(Math.cos(q)).addScaledVector(w, Math.sin(q)); }), at = (o, q, r) => [o[0] + q.x * r, o[1] + q.y * r, o[2] + q.z * r], nn = p[0].clone().add(p[1]).normalize(); quad(m, at(a, p[0], r0), at(a, p[1], r0), at(b, p[1], r1), at(b, p[0], r1), nn.toArray(), [i / n, 0, (i + 1) / n, 0, (i + 1) / n, L * .5, i / n, L * .5]); } }
function tree(cx, cz, s, free) { if (!free) solid(cx, cz, 1, 1, 0, TOP); const x = (cx + .5) * C, z = (cz + .5) * C, h = (2.6 + srnd()) * s, tx = x + R() * .5, tz = z + R() * .5; limb('bark', [x, -.05, z], [tx, h, tz], .2 * s, .12 * s, 10); const n = free ? 4 : 6; for (let i = 0; i < n; i++) { const a = i / n * 6.28 + srnd(), l = (1.1 + srnd() * .9) * s, e = [tx + Math.cos(a) * l, h + (.5 + srnd() * 1.4) * s, tz + Math.sin(a) * l]; limb('bark', [tx, h - .3 - srnd() * .5, tz], e, .07 * s, .025 * s, 5); for (let k = 0; k < (free ? 7 : 13); k++) leaf(e[0] + R() * 1.7 * s, e[1] + R() * 1.3 * s, e[2] + R() * 1.7 * s, (.7 + srnd() * .5) * s, .55 + srnd() * .6); } }
function pine(cx, cz, s, free) { if (!free) solid(cx, cz, 1, 1, 0, TOP); const x = (cx + .5) * C, z = (cz + .5) * C, h = (5.2 + srnd() * 2) * s; limb('bark', [x, -.05, z], [x, h, z], .15 * s, .03, 8); const n = free ? 34 : 70; for (let i = 0; i < n; i++) { const k = i / n, y = mix(free ? .8 : 2.1 * s, h, k), r = (1 - k) * 1.5 * s + .1, a = i * 2.4 + srnd(), q = Math.sqrt(srnd()) * r, w = srnd() < .42; leaf(x + Math.cos(a) * q, y + (w ? .1 : 0) - q * .3, z + Math.sin(a) * q, (.95 - k * .45) * s, w ? [2.1, 1.75, 3.3] : .3 + srnd() * .25); } }
function palm(cx, cz, s) { solid(cx, cz, 1, 1, 0, TOP); let x = (cx + .5) * C, z = (cz + .5) * C, y = -.05; const bx = R() * .5, bz = R() * .5, h = (3.6 + srnd()) * s; for (let i = 0; i < 5; i++) { const n = [x + bx * i * .22, y + h / 5, z + bz * i * .22]; limb('bark', [x, y, z], n, (.17 - i * .015) * s, (.155 - i * .015) * s, 9); [x, y, z] = n; } for (let i = 0; i < 11; i++) { const a = i * .571 + srnd() * .3, l = (1.5 + srnd() * .5) * s; let p = [x, y, z]; for (let k = 1; k <= 5; k++) { const q = k / 5, n = [x + Math.cos(a) * l * q, y + (.55 * q - 1.25 * q * q) * s, z + Math.sin(a) * l * q]; limb('hedge', p, n, .025, .015, 3); for (let j = 0; j < 2; j++) leaf(n[0] + R() * .12, n[1] - .04, n[2] + R() * .12, (.62 - q * .22) * s, [.62, .85, .4]); p = n; } } }
function container(cx, cz, r, c, n) { const w = r ? 6 : 15, d = r ? 15 : 6, x = (cx + w / 2) * C, z = (cz + d / 2) * C; solid(cx, cz, w, d, 0, TOP); tint = c; for (let i = 0; i < n; i++) { const y = i * 2.55, o = i ? R() * .3 : 0; box('cont', x + o, y + .06, z, w * C - .08, 2.44, d * C - .08, 0, .9, .4); tint = c.map(k => k * .75); for (const a of [-1, 1]) for (const b of [-1, 1]) box('dark', x + o + a * (w * C / 2 - .07), y, z + b * (d * C / 2 - .07), .13, 2.53, .13, 0, 2.6); for (const yy of [0, 2.42]) { for (const b of [-1, 1]) { box('dark', x + o, y + yy, z + b * (d * C / 2 - .06), w * C, .12, .1, 0, 2.6); box('dark', x + o + b * (w * C / 2 - .06), y + yy, z, .1, .12, d * C, 0, 2.6); } } tint = c; } tint = [1, 1, 1]; }
function wreck(cx, cz, cw, cd) { const L = cw > cd, x = (cx + cw / 2) * C, z = (cz + cd / 2) * C, a = L ? 0 : Math.PI / 2, P = (m, o, y, q, l, h, w, sh) => box(m, x + (L ? o : q), y, z + (L ? q : o), l, h, w, a, sh); solid(cx, cz, cw, cd, 0, .95); solid(L ? cx + 3 : cx, L ? cz : cz + 3, L ? 5 : cw, L ? cd : 5, .95, 1.45); tint = [1.3, 1.15, .95]; P('metal', 0, .32, 0, 4.2, .4, 1.72); P('metal', -.1, .7, 0, 4, .22, 1.66); P('metal', -.05, 1.38, 0, 1.75, .06, 1.42); tint = [1, 1, 1]; P('dark', -.05, .92, 0, 1.9, .46, 1.36, .5); for (const o of [-.95, 0, .85]) for (const q of [-.7, .7]) P('metal', o, .9, q, .07, .5, .06); for (const o of [-1.35, 1.35]) for (const q of [-.78, .78]) limb('dark', [x + (L ? o : q - .1), .3, z + (L ? q - .1 : o)], [x + (L ? o : q + .1), .3, z + (L ? q + .1 : o)], .31, .31, 14); for (const o of [-1.35, 1.35]) P('dark', o, .14, 0, .5, .32, 1.7, .6); }

export const lamps = [], waypoints = [];
let leafMat, tuftMat, lvBase = 0;
function foliage(g) {
  if (!leafMat) { const c = document.createElement('canvas'); c.width = c.height = 128; const x = c.getContext('2d'); for (let i = 0; i < 70; i++) { const a = srnd() * 6.28, r = Math.sqrt(srnd()) * 50, l = 80 + srnd() * 90; x.save(); x.translate(64 + Math.cos(a) * r, 64 + Math.sin(a) * r); x.rotate(srnd() * 6.28); x.fillStyle = `rgb(${l * .62 | 0},${l * .8 | 0},${l * .38 | 0})`; x.beginPath(); x.ellipse(0, 0, 10, 4.2, 0, 0, 7); x.fill(); x.restore(); } const m = new THREE.CanvasTexture(c); m.colorSpace = THREE.SRGBColorSpace; leafMat = new THREE.MeshStandardMaterial({ map: m, alphaTest: .4, side: THREE.DoubleSide, roughness: .9 }); tuftMat = new THREE.MeshStandardMaterial({ color: 0xffffff, side: THREE.DoubleSide, roughness: 1 }); }
  const M = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler(), p = new THREE.Vector3(), s = new THREE.Vector3(), k = new THREE.Color();
  if (leaves.length) { const o = new THREE.InstancedMesh(new THREE.PlaneGeometry(1, 1), leafMat, leaves.length); leaves.forEach(([x, y, z, a, c], i) => { q.setFromEuler(e.set(R() * 2, srnd() * 6.28, R() * 2)); M.compose(p.set(x, y, z), q, s.setScalar(a)); o.setMatrixAt(i, M); o.setColorAt(i, Array.isArray(c) ? k.setRGB(...c) : k.setRGB(c * .8, c * .85, c * .7)); }); o.castShadow = o.receiveShadow = true; o.frustumCulled = false; g.add(o); }
  if (map.id !== 'bag') return; const v = []; for (let i = 0; i < 7; i++) { const a = srnd() * 6.28, r = srnd() * .12, h = .1 + srnd() * .16, x = Math.cos(a) * r, z = Math.sin(a) * r, w = .007; v.push(x - w * Math.sin(a), 0, z + w * Math.cos(a), x + w * Math.sin(a), 0, z - w * Math.cos(a), x + Math.cos(a) * h * .5, h, z + Math.sin(a) * h * .5); } const b = new THREE.BufferGeometry(); b.setAttribute('position', new THREE.Float32BufferAttribute(v, 3)); b.setAttribute('normal', new THREE.Float32BufferAttribute(v.map((_, i) => i % 3 === 1 ? 1 : 0), 3));
  const n = 13000, o = new THREE.InstancedMesh(b, tuftMat, n); let c = 0; for (let i = 0; i < n * 2 && c < n; i++) { const x = 1 + srnd() * (W - 2), z = 1 + srnd() * (H - 2), a = id(x | 0, z | 0); if (floorOf(x | 0, z | 0) !== 'grass' || grid[a].some(g => g[0] < .1)) continue; q.setFromEuler(e.set(0, srnd() * 6.28, 0)); const h = .6 + srnd() * 1.3; M.compose(p.set(x * C, 0, z * C), q, s.set(1.2, h, 1.2)); o.setMatrixAt(c, M); const d = .5 + srnd() * .6; o.setColorAt(c++, k.setRGB(.13 * d, .17 * d, .065 * d)); } o.count = c; o.receiveShadow = true; o.frustumCulled = false; g.add(o);
}
const floorOf = (x, z) => { const r = rooms[(room[lvOff + id(x, z)] || lvBase + 1) - 1]; return r.out && map.paths?.some(p => x >= p[0] && x < p[0] + p[2] && z >= p[1] && z < p[1] + p[3]) ? 'gravel' : r.floor; };
export function loadMap(parent, m) {
  if (world) { world.removeFromParent(); world.traverse(o => { if (o.isMesh) { o.geometry.dispose(); o.dispose?.(); } if (o.isLight) o.dispose(); }); }
  map = m; W = m.W; H = m.H; TOP = m.top; const floors = [m.down, m, m.up].filter(Boolean), base = m.down ? 1 : 0; NL = floors.length; GY = base * UP; SKY = (NL - 1) * UP + TOP; rooms = [m, m.up, m.down].flatMap(f => f?.rooms || []); seed = 91; [room, wide] = [0, 0].map(() => new Uint8Array(W * H * NL)); nodeH = new Float32Array(W * H * NL).fill(-99); isWall = new Uint8Array(W * H); boxes = {}; leaves = []; tint = [1, 1, 1]; lamps.length = waypoints.length = 0; const scene = world = new THREE.Group(); parent.add(world); const san = m.id === 'san';
  const stairs = m.stairs || [], holes = floors.map(() => new Set()); for (const [x, z, w, d, , , from = 0] of [...stairs, ...(m.holes || [])]) for (let j = z; j < z + d; j++) for (let i = x; i < x + w; i++) holes[from + 1].add(id(i, j));
  const level = (m, lv) => { grid = Array.from({ length: W * H }, () => []); isWall.fill(0); lvOff = lv * W * H; lvBase = rooms.indexOf(m.rooms[0]); Y0 = lv * UP; const hole = (x, z) => holes[lv].has(id(x, z)), open = (x, z) => !!holes[lv + 1]?.has(id(x, z)), san = map.id === 'san' && m === map;
  const wallAt = (x, z, w, d, h = TOP) => { for (let j = z; j < z + d; j++) for (let i = x; i < x + w; i++) { if (!grid[id(i, j)].length) grid[id(i, j)].push([0, h]); isWall[id(i, j)] = 1; } }, ring = (x, z, w, d, h) => { wallAt(x, z, w, 1, h); wallAt(x, z + d - 1, w, 1, h); wallAt(x, z, 1, d, h); wallAt(x + w - 1, z, 1, d, h); };
  const cut = (x, z, w, d, s) => { for (let j = z; j < z + d; j++) for (let i = x; i < x + w; i++) grid[id(i, j)] = s.map(a => [...a]); };
  if (san) { ring(0, 0, 90, 62); wallAt(1, 26, 88, 1); wallAt(1, 35, 88, 1); ring(89, 21, 24, 20); wallAt(90, 0, 23, 21); wallAt(90, 41, 23, 21);
    for (const x of [20, 44, 66]) wallAt(x, 1, 1, 25); for (const x of [26, 50, 72]) wallAt(x, 36, 1, 25);
    wallAt(28, 13, 9, 1); wallAt(58, 14, 8, 1); wallAt(51, 48, 8, 1); wallAt(64, 48, 8, 1); wallAt(80, 47, 9, 1);
    for (const [x, z] of [[34, 43], [42, 43], [34, 52], [42, 52], [77, 9], [77, 17]]) wallAt(x, z, 1, 1); } else m.walls({ wall: wallAt, ring });
  const L = [[2.2, TOP]], doorsH = m.doorsH || [[9, 26], [30, 26], [55, 26], [76, 26], [12, 35], [38, 35], [60, 35], [80, 35]], doorsV = m.doorsV || [[20, 7], [44, 18], [66, 6], [26, 50], [50, 43], [72, 54]], wins = m.wins || [...[5, 13, 24, 35, 48, 60, 70, 81].map(x => [x, 0, 0]), ...[5, 16, 30, 42, 60, 79].map(x => [x, 61, 0])];
  for (const [x, z] of doorsH) cut(x, z, 3, 1, L); for (const [x, z] of doorsV) cut(x, z, 1, 3, L); for (const [x, z, w, d] of m.gates || []) cut(x, z, w, d, [[Math.min(3.2, TOP - .35), TOP]]);
  for (const [x, z, v] of wins) cut(x, z, v ? 1 : 5, v ? 5 : 1, [[0, .95], [2.3, TOP]]);
  m.rooms.forEach((r, k) => { for (let z = r.z[0]; z <= r.z[1]; z++) for (let x = r.x[0]; x <= r.x[1]; x++) room[lvOff + id(x, z)] = lvBase + k + 1; });
  const wallGrid = grid.map(g => g.slice());

  // duvar yüzleri: A'nın dolu aralığından komşunun dolu aralığını çıkar
  const minus = (a, b) => { let out = a.map(s => [...s]); for (const [lo, hi] of b) out = out.flatMap(([l, h]) => [[l, Math.min(h, lo)], [Math.max(l, hi), h]].filter(s => s[1] - s[0] > .001)); return out; };
  for (const [dx, dz] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) for (let l = 0; l < (dx ? W : H); l++) {
    let run = null; const flush = () => { if (!run) return; const { s, m, a, b, seg } = run; for (const [lo, hi] of seg) {
      const f = (l + (dx + dz > 0 ? 1 : 0)) * C, p0 = a * C, p1 = b * C, P = dx ? (t, y) => [f, y, t] : (t, y) => [t, y, f], flip = dx > 0 || dz < 0, q0 = flip ? p1 : p0, q1 = flip ? p0 : p1, U = 1 / TOP;
      quad(m, P(q0, lo), P(q1, lo), P(q1, hi), P(q0, hi), [dx, 0, dz], [q0 * U, lo * U, q1 * U, lo * U, q1 * U, hi * U, q0 * U, hi * U]); } run = null; };
    for (let t = 0; t < (dx ? H : W); t++) {
      const x = dx ? l : t, z = dx ? t : l, nx = x + dx, nz = z + dz; let seg = [], m = 'concrete';
      if (nx >= 0 && nz >= 0 && nx < W && nz < H && wallGrid[id(x, z)].length) { seg = minus(wallGrid[id(x, z)], wallGrid[id(nx, nz)]); const r = room[lvOff + id(nx, nz)] || room[lvOff + id(x, z)]; m = r ? rooms[r - 1].wall : 'concrete'; }
      const s = seg.length ? m + JSON.stringify(seg) : ''; if (run && run.s !== s) flush(); if (s) run ? run.b = t + 1 : run = { s, m, a: t, b: t + 1, seg };
    } flush();
  }
  for (const [x, z, w, d] of [...doorsH.map(a => [...a, 3, 1]), ...doorsV.map(a => [...a, 1, 3])]) {   // kapı kasası ve kanat
    const X = (x + w / 2) * C, Z = (z + d / 2) * C, hz = w > d; box('wood', X, 2.14, Z, w * C + (hz ? .1 : .08), .07, d * C + (hz ? .08 : .1), 0, .8);
    for (const s of [-1, 1]) box('wood', X + (hz ? s * (w * C / 2 - .02) : 0), 0, Z + (hz ? 0 : s * (d * C / 2 - .02)), hz ? .05 : .48, 2.15, hz ? .48 : .05, 0, .8);
    if (srnd() < .6) { const s = srnd() < .5 ? -1 : 1, a = 1.35 + srnd() * .15; hz ? box('wood', X + w * C / 2 - .06, .01, Z + s * .78, .045, 2.1, 1.08, s * .1, .9) : box('wood', X + s * .78, .01, Z + d * C / 2 - .06, 1.08, 2.1, .045, s * .1, .9); }
  }
  for (const [x, z, v] of wins) { const X = (x + (v ? .5 : 2.5)) * C, Z = (z + (v ? 2.5 : .5)) * C, w = 2, r = v ? Math.PI / 2 : 0; box('metal', X, .95, Z, w, .05, .44, r); box('metal', X, 1.7, Z, w, .04, .06, r); for (let i = 0; i <= 4; i++) { const o = (i - 2) * .495; box('metal', X + (v ? 0 : o), .95, Z + (v ? o : 0), .04, 1.35, .06, r); } }

  // merdiven: alt katta basamaklar, üst katta boşluğun çevresine korkuluk
  for (const [x, z, w, d, dx, dz, from = 0] of stairs) if (from === lv) { const n = dx ? w : d, r = UP / (n + 1); for (let i = 0; i < n; i++) { const a = dx ? (dx > 0 ? x + i : x + n - 1 - i) : x, b = dz ? (dz > 0 ? z + i : z + n - 1 - i) : z, cw = dx ? 1 : w, cd = dx ? d : 1, h = r * (i + 1); prop('slab', a, b, cw, cd, 0, h, 0, 1.1); box('metal', (a + cw / 2 - dx * .44) * C, h - .035, (b + cd / 2 - dz * .44) * C, dx ? .05 : w * C, .045, dx ? d * C : .05, 0, 1.5); } }
  if (lv) { const rail = (x, z) => { if (x < 1 || z < 1 || x >= W - 1 || z >= H - 1 || hole(x, z) || grid[id(x, z)].length) return; prop('concrete', x, z, 1, 1, 0, .95, 0, 1.1); box('metal', (x + .5) * C, .95, (z + .5) * C, C, .05, C, 0, 1.3); };
    for (const [x, z, w, d, dx = 0, dz = 0, from = 0] of [...stairs, ...(map.holes || [])]) { if (from !== lv - 1) continue; for (let i = x - 1; i <= x + w; i++) { if (dz !== -1 || i < x || i >= x + w) rail(i, z - 1); if (dz !== 1 || i < x || i >= x + w) rail(i, z + d); } for (let j = z; j < z + d; j++) { if (dx !== -1) rail(x - 1, j); if (dx !== 1) rail(x + w, j); } } }
  for (const k of holes[lv]) { const x = k % W, z = k / W | 0, a = x * C, b = z * C, e = C, q = [0, 0, .3, 0, .3, .2, 0, .2]; if (!hole(x - 1, z)) quad('concrete', [a, -.2, b + e], [a, -.2, b], [a, 0, b], [a, 0, b + e], [1, 0, 0], q); if (!hole(x + 1, z)) quad('concrete', [a + e, -.2, b], [a + e, -.2, b + e], [a + e, 0, b + e], [a + e, 0, b], [-1, 0, 0], q); if (!hole(x, z - 1)) quad('concrete', [a, -.2, b], [a + e, -.2, b], [a + e, 0, b], [a, 0, b], [0, 0, 1], q); if (!hole(x, z + 1)) quad('concrete', [a + e, -.2, b + e], [a, -.2, b + e], [a, 0, b + e], [a + e, 0, b + e], [0, 0, -1], q); }

  // eşyalar
  if (!san) { m.props({ solid, box, prop, table, chair, bed, shelf, barrel, crate, tree, pine, tint: (c = [1, 1, 1]) => { tint = c; }, hedge, bush, container, wreck, palm }); if (m.forest || m.id === 'bag') for (let i = 0; i < 46; i++) { const a = i / 46 * 6.28 + R() * .1; (m.forest === 'pine' ? pine : tree)(W / 2 + Math.cos(a) * (W / 2 + 7 + srnd() * 8), H / 2 + Math.sin(a) * (H / 2 + 8 + srnd() * 8), 1.3 + srnd() * .7, true); } } else {
  for (const x of [3, 7, 11, 15]) shelf(x, 3, 2, 8); shelf(1, 14, 1, 8); shelf(13, 15, 5, 1); table(12, 19, 5, 3); chair(5.4, 9, 2.8); prop('metal', 17, 11, 2, 2, 0, 1.35);
  for (const x of [22, 27, 32]) bed(x, 1); bed(39, 1); bed(28, 14); bed(33, 14); bed(22, 18); prop('metal', 41, 9, 2, 3, 0, 1.9); prop('metal', 26, 1, 1, 1, 0, .6); prop('metal', 31, 1, 1, 1, 0, .6); prop('wood', 38, 22, 5, 1, 0, 1.1);
  table(47, 4, 5, 3); table(55, 4, 5, 3); table(47, 11, 5, 3); table(60, 17, 3, 5); shelf(64, 15, 1, 6); prop('metal', 45, 22, 1, 3, 0, 1.35); prop('metal', 63, 1, 2, 2, 0, 1.35); chair(20, 3.4, 0); chair(22.9, 3.3, .4); chair(19.6, 6.3, 1, 1); chair(23.4, 7.6, 2);
  prop('metal', 69, 9, 4, 8, 0, 1.55); prop('dark', 70, 10, 2, 6, 1.55, 1.95); prop('metal', 83, 2, 5, 3, 0, 1.2); for (const [x, z] of [[85, 14], [86, 17], [83, 15], [68, 22], [71, 23]]) barrel(x, z); prop('metal', 79, 23, 6, 2, 0, 2.1); crate(82, 9, 3, 1);
  for (const [x, z] of [[4, 40], [14, 41], [4, 49], [14, 51]]) { table(x, z, 6, 3); chair((x + 1.5) * C, z * C - .35, 0); chair((x + 4.5) * C, (z + 3) * C + .4, 3.2, srnd() < .4); } prop('wood', 1, 57, 14, 2, 0, 1.05); prop('metal', 21, 57, 3, 3, 0, 1.9); prop('wood', 23, 42, 2, 5, 0, 1);
  crate(29, 38, 3, 1.2); crate(29, 41, 2, .8); crate(37, 44, 3, 1.2); crate(37, 47, 2, .8); crate(45, 39, 3, 1.2); crate(46, 42, 2, .8); crate(28, 56, 3, 1.2); crate(31, 57, 2, .8); shelf(37, 55, 8, 2); shelf(47, 46, 2, 8); barrel(35, 38); barrel(43, 58); crate(38, 49, 2, .8);
  for (const x of [52, 55, 58]) prop('tile', x, 59, 2, 2, .75, .95, .02, 1.2); prop('concrete', 64, 57, 1, 4, 0, 1.9); prop('concrete', 68, 57, 1, 4, 0, 1.9); prop('wood', 58, 41, 6, 1, 0, .45); prop('metal', 51, 37, 1, 4, 0, 1.9); prop('metal', 69, 36, 3, 1, 0, 1.9); prop('metal', 56, 51, 5, 1, 0, 1.9);
  bed(85, 48); table(83, 38, 5, 3); prop('cloth', 74, 42, 2, 6, 0, .45); prop('cloth', 73, 42, 1, 6, 0, .85); chair(34, 16.7, .3); prop('wood', 74, 58, 5, 2, 0, 2); prop('wood', 81, 44, 4, 1, 0, .8);
  crate(17, 27, 2, .8); crate(17, 27, 2, .7, .8); prop('metal', 27, 33, 4, 2, 0, .9); crate(49, 27, 3, 1.15); prop('metal', 66, 33, 3, 2, 0, 1.35); barrel(68, 27); prop('wood', 85, 32, 2, 3, 0, 1);

  // borular ve kırıntılar
  for (const [z, y] of [[27.4, 2.72], [27.9, 2.8]]) box('metal', 18, y, z * C, 35, .09, .09, 0, .8); box('metal', 18, 2.55, 34.3 * C, 35, .3, .28, 0, .6);
  box('metal', 31, 2.6, 5, 8.4, .32, .4, 0, .7); box('metal', 15.2, 2.6, 19, .35, .35, 9.6, 0, .7);
  }
  for (let i = 0; i < 520; i++) { const x = 1 + srnd() * (W - 2), z = 1 + srnd() * (H - 2); if (grid[id(x | 0, z | 0)].some(s => s[0] < .3) || hole(x | 0, z | 0)) continue; const k = srnd(), s = .02 + srnd() ** 3 * .16; k < .3 ? box('cloth', x * C, .002, z * C, .21, .003, .29, srnd() * 6, 1.4, .3) : box(k < .75 ? 'concrete' : 'wood', x * C, 0, z * C, s, s * .5, s * (k > .75 ? 5 : 1.2), srnd() * 6, .9); }

  // zemin/tavan ortam gölgesi
  const ao = (x, z, t) => { let s = 0; for (let j = -1; j < 1; j++) for (let i = -1; i < 1; i++) { const a = x + i, c = z + j; s += a < 0 || c < 0 || a >= W || c >= H || grid[id(a, c)].some(q => t ? q[1] >= TOP && q[0] < 1 : q[0] < .1) ? 1 : 0; } return 1 - s * .16; };
  for (let z = 0; z < H; z++) for (let x = 0; x < W; x++) {
    if (isWall[id(x, z)] && !grid[id(x, z)].some(s => s[0] > 0)) continue; const r = rooms[(room[lvOff + id(x, z)] || lvBase + 1) - 1], a = x * C, b = z * C, e = C, s = [ao(x, z + 1), ao(x + 1, z + 1), ao(x + 1, z), ao(x, z)], t = [ao(x, z, 1), ao(x + 1, z, 1), ao(x + 1, z + 1, 1), ao(x, z + 1, 1)], k = .5, u = [a * k, -(b + e) * k, (a + e) * k, -(b + e) * k, (a + e) * k, -b * k, a * k, -b * k];
    if (!hole(x, z)) quad(floorOf(x, z), [a, 0, b + e], [a + e, 0, b + e], [a + e, 0, b], [a, 0, b], [0, 1, 0], u, s); if (!r.out && !open(x, z)) quad('ceil', [a, TOP, b], [a + e, TOP, b], [a + e, TOP, b + e], [a, TOP, b + e], [0, -1, 0], [a * .3, b * .3, (a + e) * .3, b * .3, (a + e) * .3, (b + e) * .3, a * .3, (b + e) * .3], t);
  }
  for (let z = 0; z < H; z++) for (let x = 0; x < W; x++) { const g = wallGrid[id(x, z)]; for (const [lo, hi] of g) { const a = x * C, b = z * C, e = C; if (hi < TOP) quad('concrete', [a, hi, b + e], [a + e, hi, b + e], [a + e, hi, b], [a, hi, b], [0, 1, 0], [0, 0, .2, 0, .2, .2, 0, .2]); if (lo > 0) quad('concrete', [a, lo, b], [a + e, lo, b], [a + e, lo, b + e], [a, lo, b + e], [0, -1, 0], [0, 0, .2, 0, .2, .2, 0, .2]); } }
    Y0 = 0; lvOff = 0; lvBase = 0; return grid; };
  const gs = []; for (const f of [m, m.up, m.down]) if (f) { const l = floors.indexOf(f); gs[l] = level(f, l); }
  grid = gs[0]; for (let l = 1; l < NL; l++) grid.forEach((g, i) => { if (!holes[l].has(i)) g.push([l * UP - UP + TOP, l * UP]); for (const [a, b] of gs[l][i]) g.push([a + l * UP, b + l * UP]); });
  // yürünebilir düğümler: her katta bir; basamaklar alt katın düğümüdür
  for (let l = 0; l < NL; l++) for (let i = 0; i < W * H; i++) if (!holes[l].has(i)) nodeH[l * W * H + i] = l * UP;
  for (const [x, z, w, d, , , from = 0] of stairs) for (let j = z; j < z + d; j++) for (let i = x; i < x + w; i++) nodeH[from * W * H + id(i, j)] = Math.max(...grid[id(i, j)].filter(s => s[1] < (from + 1) * UP - .05).map(s => s[1]));
  for (let n = 0; n < W * H * NL; n++) { const x = n % W, z = (n / W | 0) % H, y = nodeH[n]; let b = y < 0 ? 1 : 0; for (let j = -1; j < 2 && !b; j++) for (let i = -1; i < 2 && !b; i++) { const a = x + i, c = z + j; if (a < 0 || c < 0 || a >= W || c >= H || blockedAt(id(a, c), y) || y > .3 && cellFloor(id(a, c), y) < y - .3) b = 1; } wide[n] = b; }
  for (const m in boxes) { const b = boxes[m], g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(b.p, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(b.n, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(b.u, 2)); g.setAttribute('color', new THREE.Float32BufferAttribute(b.c, 3)); g.setIndex(b.i); const o = new THREE.Mesh(g, mats[m] ??= lazy[m]()); o.castShadow = o.receiveShadow = true; scene.add(o); }
  for (const [x, z, w, d, h] of m.roofs || [[0, 0, W, H, 0]]) { const X = (x + w / 2) * C, Z = (z + d / 2) * C, e = san ? 0 : .5, a = w * C + e, b = d * C + e, o = new THREE.Mesh(new THREE.BoxGeometry(a, .1, b), san ? new THREE.MeshBasicMaterial({ color: 0 }) : mats.concrete); o.geometry.setAttribute('color', new THREE.Float32BufferAttribute(new Array(72).fill(.8), 3)); o.position.set(X, SKY + .08, Z); o.castShadow = true; scene.add(o); if (h) { const y = TOP + .13, l = X - a / 2, q = X + a / 2, n = Z - b / 2, f = Z + b / 2, H1 = Math.hypot(h, b / 2), g = new THREE.BufferGeometry(); const P = [[l, y, f], [q, y, f], [q, y + h, Z], [l, y + h, Z], [q, y, n], [l, y, n], [l, y + h, Z], [q, y + h, Z], [q, y, f], [q, y, n], [q, y + h, Z], [l, y, n], [l, y, f], [l, y + h, Z]]; g.setAttribute('position', new THREE.Float32BufferAttribute(P.flat(), 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute([0, 0, a / 3, 0, a / 3, H1 / 3, 0, H1 / 3, 0, 0, a / 3, 0, a / 3, H1 / 3, 0, H1 / 3, 0, 0, b / 3, 0, b / 6, h / 3, 0, 0, b / 3, 0, b / 6, h / 3], 2)); g.setAttribute('color', new THREE.Float32BufferAttribute(new Array(42).fill(1), 3)); g.setIndex([0, 1, 2, 0, 2, 3, 4, 5, 6, 4, 6, 7, 8, 9, 10, 11, 12, 13]); g.computeVertexNormals(); const k = new THREE.Mesh(g, m.snow ? mats.snow ??= lazy.snow() : mats.rooftile ??= lazy.rooftile()); k.castShadow = k.receiveShadow = true; scene.add(k); } }
  if (!san) foliage(scene);

  // sabit lambalar (gölgeleri bir kez çizilir)
  for (const [cx, cz, col, I, mode, lv = base] of m.lamps || [[23, 30.5, 0xcfe4ff, 9, 1], [72, 30.5, 0xffc98a, 8, 0], [32, 9, 0xcfe4ff, 7, 2], [40, 47, 0xffb060, 11, 0], [80, 6, 0xff3a26, 7, 3], [61, 41, 0xdff0ff, 9, 1]]) {
    const l = new THREE.SpotLight(col, I * (TOP / 3) ** 2, 13, 1.22, .55, 1.6), x = cx * C, z = cz * C, ly = lv * UP; l.position.set(x, ly + TOP - .38, z); l.target.position.set(x, 0, z + .001); l.castShadow = true; l.shadow.mapSize.set(512, 512); l.shadow.camera.near = .15; l.shadow.bias = -.002; l.shadow.normalBias = .03; l.shadow.autoUpdate = false; l.shadow.needsUpdate = true;
    const tube = new THREE.Mesh(new THREE.BoxGeometry(mode === 3 ? .2 : 1.15, .05, mode === 3 ? .2 : .09), new THREE.MeshBasicMaterial({ color: col })), hold = new THREE.Mesh(new THREE.BoxGeometry(1.25, .08, .2), new THREE.MeshStandardMaterial({ color: 0x55584f, roughness: .7 })); tube.position.set(x, ly + TOP - .32, z); hold.position.set(x, ly + TOP - .24, z);
    scene.add(l, l.target, tube, hold); lamps.push({ l, tube, I, mode, col: new THREE.Color(col), pos: tube.position, on: true, k: 1, t: 0 });
  }
  const [sx, sz] = m.spawn.map(a => a * C), reach = new Uint8Array(W * H * NL), todo = [free(sx, sz, GY)]; reach[todo[0]] = 1;      // girişten ulaşılabilen hücreler
  while (todo.length) { const n = todo.pop(); for (const [i, j] of [[-1, 0], [1, 0], [0, -1], [0, 1]]) { const q = link(n, i, j); if (q >= 0 && !reach[q]) { reach[q] = 1; todo.push(q); } } }
  for (const r of rooms) { const lv = floors.findIndex(f => f.rooms.includes(r)); if (r.n !== 'koridor') for (let k = 0, n = 0; k < 600 && n < (r.wp || 4); k++) { const x = r.x[0] + (srnd() * (r.x[1] - r.x[0]) | 0), z = r.z[0] + (srnd() * (r.z[1] - r.z[0]) | 0); const q = lv * W * H + id(x, z); if (reach[q] && !(stairs.some(([a, b, c, d]) => x >= a - 2 && x < a + c + 2 && z >= b - 2 && z < b + d + 2))) { waypoints.push({ x: (x + .5) * C, y: nodeH[q], z: (z + .5) * C, room: r.out ? r.n + n % 5 : r.n }); n++; } } }
  if (san) for (const x of [24, 40, 62, 80]) waypoints.push({ x: x * C, y: GY, z: 30.5 * C, room: 'koridor' });
}
export function updateLamps(dt, t, eye) {
  // gölgeli lamba sınırı 6: fazlası varsa oyuncuya yakın olanlar yanar (sayı sabit, gölgelendirici yeniden derlenmez)
  if (lamps.length > 6 && eye) { const d = a => Math.hypot(a.pos.x - eye.x, a.pos.z - eye.z) + Math.abs(a.pos.y - 1.1 - eye.y) * 6; [...lamps].sort((a, b) => d(a) - d(b)).forEach((a, i) => { a.l.visible = i < 6; }); }
  for (const a of lamps) { a.t -= dt; if (a.mode === 1 && a.t < 0) { a.k = Math.random() < .3 ? .08 : 1; a.t = a.k < 1 ? .03 + Math.random() * .12 : Math.random() < .5 ? .05 : 1 + Math.random() * 4; } if (a.mode === 3) a.k = .35 + .65 * Math.max(0, Math.sin(t * 2.4)); const k = a.on ? a.k : 0; a.l.intensity = a.I * (TOP / 3) ** 2 * k; a.tube.material.color.copy(a.col).multiplyScalar((a.on ? .02 : .002) + 5 * k); }
}

/* ---------- sorgular ---------- */
export function raycast(o, d, max) {      // ızgarada ışın: {t, p, n} veya null
  let x = Math.floor(o.x / C), z = Math.floor(o.z / C), t = 0, axis = -1; const sx = d.x > 0 ? 1 : -1, sz = d.z > 0 ? 1 : -1, dx = Math.abs(C / (d.x || 1e-9)), dz = Math.abs(C / (d.z || 1e-9));
  let tx = ((sx > 0 ? x + 1 : x) * C - o.x) / (d.x || 1e-9 * sx), tz = ((sz > 0 ? z + 1 : z) * C - o.z) / (d.z || 1e-9 * sz);
  const hit = (t, a, b, c) => ({ t, p: new THREE.Vector3(o.x + d.x * t, o.y + d.y * t, o.z + d.z * t), n: new THREE.Vector3(a, b, c) });
  let ty = d.y < 0 ? -o.y / d.y : d.y > 0 ? (SKY - o.y) / d.y : 1e9;
  while (t <= max) {
    if (x < 0 || z < 0 || x >= W || z >= H) return null; const te = Math.min(tx, tz, ty, max), y0 = o.y + d.y * t; let best = null;
    for (const [lo, hi] of grid[z * W + x]) { if (y0 >= lo && y0 <= hi) return hit(t, axis === 0 ? -sx : 0, 0, axis === 1 ? -sz : 0); const e = y0 > hi ? hi : lo, tt = (e - o.y) / d.y; if (tt > t && tt <= te && (!best || tt < best.t)) best = hit(tt, 0, y0 > hi ? 1 : -1, 0); }
    if (best) return best; if (te >= max) return null; if (te === ty && d.y > 0 && map.outdoor && !roofed(x, z)) return null; if (te === ty) return hit(ty, 0, d.y < 0 ? 1 : -1, 0);
    if (tx < tz) { t = tx; tx += dx; x += sx; axis = 0; } else { t = tz; tz += dz; z += sz; axis = 1; }
  } return null;
}
const roofed = (x, z) => { const r = room[z * W + x]; return r && !rooms[r - 1].out; };
const D = new THREE.Vector3();
export function los(a, b) { D.subVectors(b, a); const l = D.length(); return !raycast(a, D.divideScalar(l), l); }
// verilen ayak yüksekliğinde hücre geçilmez mi (.3 m'ye kadar basamak çıkılır)
const blockedAt = (i, y) => { for (const s of grid[i]) if (s[0] < y + 1.5 && s[1] > y + .3) return true; return false; };
const cellFloor = (i, y) => { let f = 0; for (const s of grid[i]) if (s[1] <= y + .3 && s[1] > f) f = s[1]; return f; };
export const floorY = (x, z, y) => { const a = Math.floor(x / C), b = Math.floor(z / C); return a < 0 || b < 0 || a >= W || b >= H ? 0 : cellFloor(id(a, b), y); };
// komşu hücrede yürünerek varılabilen düğüm
function link(n, i, j) { const x = n % W + i, z = (n / W | 0) % H + j; if (x < 0 || z < 0 || x >= W || z >= H) return -1; for (let q = id(x, z); q < W * H * NL; q += W * H) if (!wide[q] && Math.abs(nodeH[q] - nodeH[n]) <= .3) return q; return -1; }
export function collide(p, r, y = p.y || 0) {           // daireyi dolu hücrelerden dışarı it
  for (let k = 0; k < 2; k++) { const cx = Math.floor(p.x / C), cz = Math.floor(p.z / C); for (let z = cz - 1; z <= cz + 1; z++) for (let x = cx - 1; x <= cx + 1; x++) { if (x >= 0 && z >= 0 && x < W && z < H && !blockedAt(id(x, z), y)) continue; const nx = Math.max(x * C, Math.min(p.x, x * C + C)), nz = Math.max(z * C, Math.min(p.z, z * C + C)), dx = p.x - nx, dz = p.z - nz, d = Math.hypot(dx, dz); if (d < r) { if (d > 1e-5) { p.x = nx + dx / d * r; p.z = nz + dz / d * r; } else { p.x += (p.x - (x + .5) * C) * .5; p.z += (p.z - (z + .5) * C) * .5; } } } }
}
export const solidAt = (x, y, z) => { const a = Math.floor(x / C), b = Math.floor(z / C); return a < 0 || b < 0 || a >= W || b >= H || grid[id(a, b)].some(s => y > s[0] && y < s[1]); };
function free(x, z, y = 0) { x = Math.floor(x / C); z = Math.floor(z / C); for (let r = 0; r < 5; r++) for (let j = -r; j <= r; j++) for (let i = -r; i <= r; i++) { const a = x + i, b = z + j; if (a > 0 && b > 0 && a < W && b < H) for (let q = id(a, b); q < W * H * NL; q += W * H) if (!wide[q] && Math.abs(nodeH[q] - y) < .9) return q; } return -1; }
export function findPath(x0, z0, x1, z1, y0 = 0, y1 = 0) {
  const s = free(x0, z0, y0), e = free(x1, z1, y1); if (s < 0 || e < 0) return null; const from = new Int32Array(W * H * NL).fill(-1), g = new Float32Array(W * H * NL).fill(1e9), ex = e % W, ez = (e / W | 0) % H, ey = nodeH[e], h = [], f = [];
  const push = (n, c) => { let i = h.length; h.push(n); f.push(c); while (i) { const p = i - 1 >> 1; if (f[p] <= c) break; h[i] = h[p]; f[i] = f[p]; i = p; } h[i] = n; f[i] = c; };
  const pop = () => { const r = h[0], n = h.pop(), c = f.pop(); if (h.length) { let i = 0; for (;;) { let k = 2 * i + 1; if (k >= h.length) break; if (k + 1 < h.length && f[k + 1] < f[k]) k++; if (f[k] >= c) break; h[i] = h[k]; f[i] = f[k]; i = k; } h[i] = n; f[i] = c; } return r; };
  g[s] = 0; push(s, 0); while (h.length) { const n = pop(); if (n === e) break; const x = n % W, z = (n / W | 0) % H; for (let j = -1; j < 2; j++) for (let i = -1; i < 2; i++) { if (!i && !j) continue; const m = link(n, i, j); if (m < 0 || i && j && (link(n, i, 0) < 0 || link(n, 0, j) < 0)) continue; const c = g[n] + (i && j ? 1.414 : 1); if (c < g[m]) { g[m] = c; from[m] = n; push(m, c + Math.hypot(x + i - ex, z + j - ez) + Math.abs(nodeH[m] - ey) * 2); } } }
  if (s !== e && from[e] < 0) return null; const out = []; for (let n = e; n >= 0; n = from[n]) out.push({ x: (n % W + .5) * C, y: nodeH[n], z: ((n / W | 0) % H + .5) * C, o: n - n % (W * H) }); out.reverse();
  const pts = [out[0]]; let i = 0; while (i < out.length - 1) { let j = Math.min(out.length - 1, i + 30); while (j > i + 1 && !clear(out[i], out[j])) j--; pts.push(out[j]); i = j; } return pts;
}
function clear(a, b) { if (a.o !== b.o || a.y !== b.y) return false; const l = Math.hypot(b.x - a.x, b.z - a.z), n = Math.ceil(l / .15); for (let i = 1; i < n; i++) { const q = a.o + id(Math.floor((a.x + (b.x - a.x) * i / n) / C), Math.floor((a.z + (b.z - a.z) * i / n) / C)); if (wide[q] || Math.abs(nodeH[q] - a.y) > .01) return false; } return true; }
// oyuncunun bulunduğu kapalı bölgede en yakın lamba kırıksa 1
const lvl = y => Math.max(0, Math.min(NL - 1, Math.floor((y + .2) / UP))) * W * H;
export function darkAt(x, z, y = 0) { const a = Math.floor(x / C), b = Math.floor(z / C), o = lvl(y); if (room[o + id(a, b)]) return darkIn(roomAt(x, z, y), x, z);
  // kapı hücresi hiçbir odaya ait değil: ancak komşu odaların hepsi karanlıksa karanlık
  const near = [[1, 0], [-1, 0], [0, 1], [0, -1]].map(([i, j]) => room[o + id(a + i, b + j)]).filter(Boolean); return near.length && near.every(k => darkIn(rooms[k - 1], x, z)) ? 1 : 0; }
function darkIn(r, x, z) { if (r.out) return 0; let best = null, d = 1e9; for (const l of lamps) if (roomAt(l.pos.x, l.pos.z, l.pos.y) === r) { const q = Math.hypot(l.pos.x - x, l.pos.z - z); if (q < d) { d = q; best = l; } } return best ? (best.on ? 0 : 1) : lamps.every(l => l.on === false) ? 1 : 0; }
// ışın floresan tüpe değiyor mu
export function hitLamp(o, d, max) { for (const l of lamps) { if (!l.on) continue; const w = l.mode === 3 ? .1 : .58; for (let i = -6; i <= 6; i++) { const x = l.pos.x + w * i / 6 - o.x, y = l.pos.y - .02 - o.y, z = l.pos.z - o.z, t = x * d.x + y * d.y + z * d.z; if (t > 0 && t < max + .3 && x * x + y * y + z * z - t * t < .0144) return l; } } return null; }
export const debugWide = () => ({ wide, room, W, H });
export const roomAt = (x, z, y = 0) => rooms[(room[lvl(y) + id(Math.floor(x / C), Math.floor(z / C))] || 1) - 1];
