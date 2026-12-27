// Claude dışındaki yayın için iki kişilik bağlantı. Claude'un "room" arayüzünü (peers, presence, onPeers) taklit eder.
// Tarayıcılar WebRTC ile doğrudan bağlanır; PeerJS'in ücretsiz sunucusu yalnızca tanıştırma için kullanılır.
const PRE = 'sonkayit-', LET = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789';
const code = () => Array.from(crypto.getRandomValues(new Uint8Array(8)), b => LET[b % LET.length]).join('');
const load = () => window.Peer ? Promise.resolve() : new Promise((ok, no) => { const s = document.createElement('script'); s.src = new URL('./peerjs.min.js', import.meta.url); s.onload = ok; s.onerror = no; document.head.append(s); });
const opts = () => window.__peerOpts || {};
let peer = null, me = 'ben', mine = {}, seq = 0, note = '', oda = '', wantHost = false, retry = 0; const conns = new Map();   // kimlik -> { c, p, n }

function drop(id, c) { if (conns.get(id)?.c === c) conns.delete(id); }
function pack() { return { n: ++seq, s: mine }; }
function wire(c, onOpen) {
  c.on('open', () => { conns.set(c.peer, { c, p: {}, n: 0 }); c.send(pack()); onOpen?.(); });
  c.on('data', m => { const q = conns.get(c.peer); if (!q || q.c !== c || !m || typeof m !== 'object' || !(m.n > q.n) || !m.s || typeof m.s !== 'object') return; q.n = m.n; q.p = m.s; });   // eski paket yeni durumun üstüne yazmasın
  c.on('close', () => drop(c.peer, c)); c.on('error', () => drop(c.peer, c));
  c.on('iceStateChanged', s => { if (s === 'failed' || s === 'closed') { drop(c.peer, c); c.close(); } });
}
function shut() { clearTimeout(retry); peer?.destroy(); peer = null; conns.clear(); }
async function host() {
  wantHost = true; if (oda && peer && !peer.destroyed) return; shut(); note = 'Oda linki hazırlanıyor'; try { await load(); } catch { note = 'Bağlantı dosyası yüklenemedi. Sayfayı yenile'; return; }
  if (!wantHost) return; const k = code(), p = peer = new window.Peer(PRE + k, opts());
  p.on('open', id => { me = id; oda = k; note = ''; });
  p.on('connection', c => { if (conns.size >= 3) return c.close(); wire(c); });
  p.on('disconnected', () => { if (peer === p && !p.destroyed) retry = setTimeout(() => { if (peer === p && !p.destroyed) p.reconnect(); }, 2000); });
  p.on('error', e => { if (peer !== p || e.type === 'peer-unavailable') return; if (!oda) { note = 'Bağlantı sunucusuna ulaşılamadı. Yeniden deneniyor'; clearTimeout(retry); retry = setTimeout(() => { if (wantHost && !oda) host(); }, 4000); } });
}
async function guest(k) {
  note = 'Arkadaşının odasına bağlanılıyor'; try { await load(); } catch { note = 'Bağlantı dosyası yüklenemedi. Sayfayı yenile'; return; }
  if (wantHost) return; shut(); const p = peer = new window.Peer(opts()), again = (t, ms = 4000) => { if (peer !== p || wantHost) return; note = t; clearTimeout(retry); retry = setTimeout(() => { if (peer === p && !wantHost) guest(k); }, ms); };
  p.on('open', id => { me = id; const c = p.connect(PRE + k, { reliable: false, serialization: 'json' }); let ok = false; wire(c, () => { ok = true; note = ''; clearTimeout(retry); }); c.on('close', () => again('Arkadaşının odası kapandı. Yeniden deneniyor')); clearTimeout(retry); retry = setTimeout(() => { if (!ok) again('Arkadaşına bağlanılamadı. İkiniz de başka bir internet bağlantısı deneyin', 1500); }, 15000); });
  p.on('error', e => { if (conns.size) return; again(e.type === 'peer-unavailable' ? 'Oda bulunamadı. Arkadaşın oyunu açık tutup “Oda kur” düğmesine bassın' : 'Bağlantı sunucusuna ulaşılamadı. Yeniden deneniyor'); });
}
addEventListener('pagehide', () => peer?.destroy());

export function connect() {
  const k = (new URLSearchParams(location.search).get('oda') || '').toUpperCase(); if (/^[A-Z0-9]{8}$/.test(k)) guest(k);
  return {
    web: true, host, note: () => note,
    unhost() { if (!wantHost) return; wantHost = false; oda = ''; note = ''; shut(); },
    link: () => oda ? location.origin + location.pathname + '?oda=' + oda : '',
    peers: () => [{ peer: me, kind: 'viewer', sameTab: true, presence: mine }, ...[...conns].map(([id, q]) => ({ peer: id, kind: 'viewer', sameTab: false, presence: q.p }))],
    onPeers() { },
    async presence(patch) { mine = { ...mine, ...patch }; for (const { c } of conns.values()) if (c.open && (c.dataChannel?.bufferedAmount || 0) < 65536) c.send(pack()); }
  };
}
