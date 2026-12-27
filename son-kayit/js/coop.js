// İki kişilik mod. Odayı kuran düşmanları yönetir; katılan kendi hareketini ve isabetlerini bildirir.
// Yalnızca presence kullanılır: her mesaj son durumu taşır, kaybolabilecek olaylar onaylanana dek "q" içinde tekrarlanır.
import * as THREE from 'three';
import * as W from './world.js';
import * as A from './audio.js';
import { Enemy, wrap } from './enemy.js';
import { GUNS } from './weapon.js';
import { connect } from './net.js';
const $ = i => document.getElementById(i), r2 = x => Math.round(x * 100), num = (x, a, b, d = 0) => typeof x === 'number' && isFinite(x) ? Math.min(b, Math.max(a, x)) : d, arr = x => Array.isArray(x) ? x : [];
const guns = Object.keys(GUNS), ZONES = ['head', 'torso', 'limb'];
let H, room = null, status = 'wait', co = null, mate = null, tick = 0, sentAt = 0, uiKey = '';
export const active = () => !!co, guest = () => co?.role === 'guest', linked = () => !!co?.peer, map = () => guest() ? co.map : null, diff = () => guest() ? co.d : null;
export const snapshot = () => co?.snap || [];
export const gunOf = a => guns[a[8]];
export const mateUp = () => !!(mate && co?.peer && mate.st !== 1);
export const mateView = () => mate;

export function init(h) {
  H = h; draw(); setInterval(() => { net(); draw(); }, 200);
  Promise.resolve(window.claude?.use ? window.claude.use('room') : connect()).then(r => { room = r || null; status = room ? 'ok' : 'none'; room?.onPeers(() => { }, () => { room = null; status = 'none'; if (co) lost(); draw(); }); draw(); }, () => { status = 'none'; draw(); });
}
function open(role, peer, info) { if (role === 'host') room.host?.(); co = { role, peer: peer || null, gid: 0, q: [], out: Date.now(), inn: 0, t: -1, seen: performance.now(), snap: null, lamps: 0, map: info?.map, d: info?.d }; net(true); draw(); H.ui(); }
export function leave() { dropMate(); co = null; room?.presence({ co: null, p: null, e: null, q: null, a: null, t: null }).catch(() => { }); room?.unhost?.(); draw(); H.ui(); }
function dropMate() { if (!mate) return; mate.a.dispose(); mate.lamp.removeFromParent(); mate.lamp.target.removeFromParent(); mate.lamp.dispose(); mate = null; }
function lost() {          // öbür oyuncu gitti: oyun tek kişilik sürer
  dropMate(); const was = co.role; if (was === 'guest') { for (const e of H.G.enemies) e.puppet = false; leave(); } else { co.peer = null; co.q = []; } H.say('Arkadaşın ayrıldı. Tek başına devam ediyorsun', 4); H.ui();
}
// yeni görev: yalnızca odayı kuran çağırır
export function newGame() { if (!co) return; dropMate(); co.lamps = 0; co.q = []; if (co.role === 'host') { co.gid = 1 + Math.random() * 1e9 | 0; } }
export function lampBroken(l) { const i = W.lamps.indexOf(l); if (co && i >= 0) co.lamps |= 1 << i; }
function send(...a) { if (co?.peer) { co.q.push([++co.out, co.gid, ...a]); if (co.q.length > 80) co.q.shift(); } }
export const sendHit = (e, zone, d, mul) => send('h', H.get().S.wave * 100 + H.G.enemies.indexOf(e), ZONES.indexOf(zone), r2(d.x), r2(d.y), r2(d.z), r2(mul));
export const hurtMate = (n, from) => send('d', Math.round(n * 10), r2(from.x), r2(from.z));
export function target() { return mate && co?.peer ? mate.tg : null; }

const packE = e => e.dead ? [r2(e.p.x), r2(e.p.z), r2(wrap(e.yaw)), -1, r2(e.kd[0]), r2(e.kd[1]), e.kd[2], e.by ? 1 : 0, guns.indexOf(e.gt), r2(e.fy)] : [r2(e.p.x), r2(e.p.z), r2(wrap(e.yaw)), Math.round(e.crouch * 10), Math.round(e.aim * 10), r2(e.pitch), (e.sn || 0) % 1000, e.tg?.mate ? 1 : 0, guns.indexOf(e.gt), r2(e.p.y)];
function net(force) {
  if (!room || !co) return; const now = performance.now(), { P, S, G, state } = H.get(), host = co.role === 'host', running = !['menu', 'load'].includes(state), all = room.peers().filter(p => p.kind === 'viewer' && !p.sameTab);
  // eşleşme
  if (host && !co.peer) { const g = all.find(p => p.presence.co?.r === 'guest' && p.presence.co.of === room.peers().find(q => q.sameTab)?.peer); if (g) { co.peer = g.peer; co.inn = 0; co.t = -1; co.q = []; co.seen = now; H.say('Arkadaşın katıldı', 3); H.ui(); } }
  const peer = all.find(p => p.peer === co.peer), pr = peer?.presence, c = pr?.co;
  if (co.peer) { if (c && (host ? c.r === 'guest' : c.r === 'host')) { if (pr.t !== co.t) { co.t = pr.t; co.seen = now; receive(pr, c, host); if (!co) return; } } else if (now - co.seen > (peer ? 1500 : 6000)) return lost(); }
  if (!force && now - sentAt < 38) return; sentAt = now; const up = running && S.guns;
  const st = !up || state === 'end' ? S.hp <= 0 ? 1 : 2 : state === 'play' ? 0 : state === 'pause' ? 2 : 1;
  room.presence({
    co: host ? { r: 'host', with: co.peer, s: running && co.gid ? 'play' : 'lobby', map: H.map(), d: H.diff(), gid: co.gid, w: S.wave || 1 } : { r: 'guest', of: co.peer }, t: ++tick,
    p: up ? [r2(P.p.x), r2(P.p.z), r2(wrap(S.ay)), r2(S.ap), Math.round(G.crouch * 10), G.light ? 1 : 0, S.fired % 1000, guns.indexOf(S.w.t), Math.round(S.hp), st, r2(G.speed), co.lamps, host ? co.gid : co.play || 0, r2(P.p.y)] : null,
    e: host && running ? G.enemies.map(packE) : null, q: co.q.slice(0, 40), a: co.inn }).catch(() => { });
}
function receive(pr, c, host) {
  const { G, S, state } = H.get(); co.q = co.q.filter(m => m[0] > num(pr.a, 0, 1e15));
  if (!host) {
    if (c.with !== room.peers().find(q => q.sameTab)?.peer) { if (c.with) { leave(); H.toMenu(); H.say('Oda dolu', 3); } return; }
    if (W.MAPS.some(m => m.id === c.map)) co.map = c.map; co.d = Math.round(num(c.d, 0, 3)); co.snap = arr(pr.e).slice(0, 24).map(arr);
    if (c.s === 'play' && c.gid !== co.play && co.snap.length) { co.play = co.gid = c.gid; H.start(); H.get().S.wave = num(c.w, 1, 1e4, 1); }
    else if (c.s === 'play' && co.play && co.snap.length && num(c.w, 1, 1e4, 1) !== S.wave && !['menu', 'end'].includes(state)) H.wave(num(c.w, 1, 1e4, 1));
    else if (c.s !== 'play' && co.play) { co.play = 0; if (!['menu', 'end'].includes(state)) { H.toMenu(); } }
    if (co.play) co.snap.forEach((a, i) => { const e = G.enemies[i]; if (!e) return; e.net = a; if (a[3] === -1 && !e.dead) { const d = new THREE.Vector3(num(a[4], -100, 100) / 100, 0, num(a[5], -100, 100) / 100); e.by = a[7] === 1; e.die(a[6] ? 'head' : 'torso', d, e.J[a[6] ? 2 : 1].clone()); if (e.by) H.killed(a[6]); } });
  }
  for (const m of arr(pr.q).slice(0, 40)) {
    if (!Array.isArray(m) || !(m[0] > co.inn) || m[0] > 1e15) continue; co.inn = m[0]; if (m[1] !== co.gid) continue;
    if (m[2] === 'h' && host) { const e = G.enemies[m[3] - S.wave * 100], z = ZONES[m[4]]; if (!e || !z) continue; const d = new THREE.Vector3(num(m[5], -100, 100), num(m[6], -100, 100), num(m[7], -100, 100)).normalize(); if (e.damage(z, d, e.J[z === 'head' ? 2 : 1].clone(), num(m[8], 0, 450) / 100, mate?.tg.eye)) e.by = true; }
    if (m[2] === 'd' && !host) G.hurt(num(m[3], 0, 900) / 10, new THREE.Vector3(num(m[4], -1e4, 1e4) / 100, 1.5, num(m[5], -1e4, 1e4) / 100));
  }
  // öbür oyuncunun görüntüsü
  const p = arr(pr.p), running = !['menu', 'load'].includes(state); if (p.length < 13 || !running || p[12] !== co.gid || !co.gid) { dropMate(); return; }
  const n = p.map(x => num(x, -1e6, 1e6)), x = n[0] / 100, z = n[1] / 100, y = num(n[13], 0, 1000) / 100, gun = guns[n[7]] || 'kr9';
  if (mate?.a.dead && n[9] !== 1) dropMate();      // arkadaş yeniden ayağa kalktı
  if (!mate) { const a = new Enemy(H.scene, { x, y, z }, {}, G, { gt: gun, mate: true }), lamp = new THREE.SpotLight(0xfff4e2, 0, 28, .42, .5, 1.75); H.scene.add(lamp, lamp.target); mate = { a, lamp, st: 0, hp: 100, shots: n[6], step: 0, tg: { mate: true, eye: new THREE.Vector3(x, y + 1.5, z), alive: true, light: false, crouch: 0, dark: 0, speed: 0 } }; const s = a.mark = new THREE.Sprite(new THREE.SpriteMaterial({ color: new THREE.Color(.25, 1.6, 2.2), depthTest: false, rotation: Math.PI / 4 })); s.scale.setScalar(.09); a.g.add(s); }
  const a = mate.a; if (a.gt !== gun) a.setGun(gun); a.net = [n[0], n[1], n[2], n[4], 9, n[3], 0, 0, 0, y * 100]; mate.hp = num(n[8], 0, 100); mate.st = n[9]; mate.light = !!n[5]; mate.speed = n[10] / 100;
  if (mate.st === 1 && !a.dead) a.die('torso', new THREE.Vector3(Math.sin(a.yaw), 0, Math.cos(a.yaw)), a.J[1].clone());
  const k = (n[6] - mate.shots + 1000) % 1000; mate.shots = n[6]; if (k > 0 && k < 30 && !a.dead) { a.fx(new THREE.Vector3(0, 0, -1).applyEuler(new THREE.Euler(n[3] / 100, n[2] / 100, 0, 'YXZ')), .01); if (host) G.enemies.forEach(e => e.hear(a.p, 26)); }
  W.lamps.forEach((l, i) => { if (n[11] >> i & 1 && l.on) { co.lamps |= 1 << i; H.breakLamp(l); } });
}
export function frame(dt, watching) {
  if (!co) return; const { G, state } = H.get(); if (mate) {
    const a = mate.a, t = mate.tg, m = mate.lamp; a.g.visible = !watching; a.update(dt); t.eye.set(a.p.x, a.p.y + 1.52 - a.crouch * .54, a.p.z); t.alive = mate.st === 0 && !a.dead; t.light = mate.light; t.crouch = a.crouch; t.dark = W.darkAt(a.p.x, a.p.z, a.p.y); t.speed = mate.speed; a.mark.visible = !a.dead; a.mark.position.set(a.p.x, a.p.y + 2.05 - a.crouch * .5, a.p.z);
    const d = new THREE.Vector3(0, 0, -1).applyEuler(new THREE.Euler(a.pitch, a.yaw, 0, 'YXZ')); m.intensity = mate.light && !a.dead && !watching ? 45 : 0; m.position.copy(t.eye).addScaledVector(d, .35); m.target.position.copy(t.eye).addScaledVector(d, 8);
    if (co.role === 'host' && t.alive && t.speed > 1.6 && t.crouch < .5 && (mate.step -= dt) < 0) { mate.step = .4; G.enemies.forEach(e => e.hear(a.p, t.speed > 3.4 ? 10 : 4)); }
  }
  if (co.peer && state === 'play' && performance.now() - co.seen > 2500) H.say('Arkadaşının bağlantısı bekleniyor', 1); net();
}
export const label = () => !co?.peer || !mate ? '' : mate.st === 1 ? 'Arkadaşın düştü' : mate.st === 2 ? 'Arkadaşın beklemede' : `Arkadaşın %${mate.hp}`;

function draw() {
  const box = $('co'); if (!box) return; const name = id => W.MAPS.find(m => m.id === id)?.name || ''; let text, btns = [];
  if (status === 'wait') text = 'İki kişilik mod bağlanıyor'; else if (!room) text = 'İki kişilik mod burada kullanılamıyor. Oyunu claude.ai üzerinde, hesabınla giriş yaparak aç.';
  else if (!co) { const hosts = room.peers().filter(p => !p.sameTab && p.presence.co?.r === 'host' && !p.presence.co.with).slice(0, 3); text = hosts.length ? 'Arkadaşın oda kurmuş.' : room.note?.() ? room.note() + '.' : room.web ? 'Arkadaşınla oynamak için oda kur, çıkan linki ona gönder.' : 'Arkadaşınla oynamak için oda kur. O da bu sayfayı açıp katılsın.'; btns = [...hosts.map(p => ['Katıl: ' + name(p.presence.co.map), () => { A.init(); open('guest', p.peer, p.presence.co); }]), ['Oda kur', () => open('host')]]; }
  else if (co.role === 'host') { text = co.peer ? 'Arkadaşın hazır. Haritayı seçip görevi başlat.' : 'Oda açık. Arkadaşın bu sayfayı açıp “Katıl” düğmesine bassın.'; btns = [['Odayı kapat', leave]]; if (room.web && !co.peer) { const l = room.link(); text = l ? `Bu linki arkadaşına gönder, sayfayı açık tut: ${l}` : room.note() + '.'; if (l) btns.unshift(['Linki kopyala', e => { const b = e.currentTarget; navigator.clipboard?.writeText(l).then(() => { b.textContent = 'Kopyalandı'; setTimeout(() => { b.textContent = 'Linki kopyala'; }, 2000); }, () => { b.textContent = 'Linki elle seç'; }); }]); } }
  else { text = `Odadasın. Arkadaşın görevi başlatınca oyun açılacak. Harita: ${name(co.map)}`; btns = [['Odadan çık', leave]]; }
  const key = text + btns.map(b => b[0]).join('|') + (co ? 1 : 0); if (key === uiKey) return; uiKey = key; const p = document.createElement('p'), row = document.createElement('div'); p.textContent = text; p.style.cssText = 'user-select:text;overflow-wrap:anywhere'; row.className = 'row'; for (const [t, f] of btns) { const b = document.createElement('button'); b.textContent = t; b.onclick = f; row.append(b); } box.replaceChildren(p, row);
}
