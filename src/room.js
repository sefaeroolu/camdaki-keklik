// Hesapsız canlı oda: odayı kuran cihaz merkezdir, katılanlar ona doğrudan bağlanır (WebRTC, PeerJS).
import {Peer} from 'peerjs';
const OPT=()=>window.KEKLIK_PEER||{};
const fail=m=>Object.assign(new Error(m),{msg:m});
export async function join(code,host){
 const id='camdaki-keklik-'+code,all=new Map(),hs=new Set(),es=new Set(),conns=new Map();let peer,up=null,me='',dead=false;
 const peers=()=>[...all].map(([k,v])=>({peer:k,presence:v,sameTab:k==me,kind:'viewer'}));
 const fire=()=>setTimeout(()=>{if(!dead)hs.forEach(h=>h())},0);
 const send=(c,d)=>{try{if(c.open)c.send(d)}catch{}};
 const spread=()=>{for(const c of conns.values())send(c,{all:[...all]});fire()};
 const ok=p=>p&&typeof p=='object'&&!Array.isArray(p)&&JSON.stringify(p).length<600;
 const gone=k=>{if(conns.delete(k)|all.delete(k))spread()};
 const lost=()=>{if(dead||!up)return;all.forEach((_,k)=>{if(k!=me)all.delete(k)});fire()};
 await new Promise((yes,no)=>{
  const t=setTimeout(()=>no(fail(host?'Oda kurulamadı. İnternet bağlantını denetleyip yeniden dene.':'Odaya bağlanılamadı. İkiniz de aynı Wi-Fi’ye geçip yeniden deneyin.')),20000),end=f=>v=>{clearTimeout(t);f(v)};yes=end(yes);no=end(no);
  peer=host?new Peer(id,OPT()):new Peer(OPT());
  peer.on('error',e=>{no(fail(e.type=='peer-unavailable'?'Bu kodla açık bir oda bulunamadı. Kodu denetle.':e.type=='unavailable-id'?'Bu oda kodu kullanılıyor. Yeniden oda kur.':'Bağlantı kurulamadı. İnternetini denetleyip yeniden dene.'))});
  peer.on('disconnected',()=>{if(!dead&&host)setTimeout(()=>{try{if(!dead&&!peer.destroyed&&peer.disconnected)peer.reconnect()}catch{}},1500)});
  peer.on('open',i=>{if(me)return;me=i;all.set(me,{});if(host)return yes();
   up=peer.connect(id,{reliable:true,serialization:'json'});
   up.on('open',()=>yes());up.on('close',lost);
   up.on('data',d=>{up.seen=Date.now();if(Array.isArray(d?.all)){const mine=all.get(me);all.clear();d.all.slice(0,8).forEach(([k,p])=>{if(typeof k=='string'&&ok(p))all.set(k,p)});all.set(me,mine);fire()}})});
  if(host)peer.on('connection',c=>{if(conns.size>5)return c.close();
   c.on('open',()=>{c.seen=Date.now();conns.set(c.peer,c);all.set(c.peer,{});spread()});c.on('close',()=>gone(c.peer));
   c.on('data',d=>{c.seen=Date.now();if(d?.bye)return gone(c.peer);if(ok(d?.p)&&conns.has(c.peer)){all.set(c.peer,d.p);spread()}})});
 }).catch(e=>{dead=true;peer?.destroy();throw e});
 // karşı taraf sessizce kaybolursa anla
 const beat=setInterval(()=>{const n=Date.now();if(host)for(const [k,c] of conns){if(n-c.seen>15000){c.close();gone(k)}else send(c,{hi:1})}else{send(up,{hi:1});if(up.seen&&n-up.seen>15000)lost()}},2500);
 const leave=async()=>{if(dead)return;dead=true;clearInterval(beat);removeEventListener('pagehide',leave);if(up)send(up,{bye:1});if(host)for(const c of conns.values())c.close();setTimeout(()=>peer.destroy(),200)};
 addEventListener('pagehide',leave);
 return {peers,leave,presence:async p=>{all.set(me,p);host?spread():send(up,{p});fire()},onPeers:h=>{hs.add(h);fire();return()=>hs.delete(h)}};
}
