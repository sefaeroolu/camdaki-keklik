// Camdaki Keklik: 3D dünya. Birimler harita birimi (1600x1000), y aşağı doğru, z bize doğru artar.
import * as T from 'three';
import {MODELS} from './maps.js';
export const D=1900; // göz ile z=0 düzlemi arası
let R,scene,world,rt,disc,dscene,dcam,uTime={value:0},sun,hemi,spots,cur=-1,data,ratio=1,holes=[],glow,clouds,holeG,holeM;
const C=new T.Color(),V=(x,y,z)=>new T.Vector3(x,-y,z);

/* ---------- Model kurucu: her parça tek ağda birleşir ---------- */
export function kit(d){
 const parts=[],todo=new Set(d.wins),K={d,parts,cloud:[]};
 const add=(g,f,p=0)=>{if(g.index)g=g.toNonIndexed();parts.push([g,f,p]);return g};let seed=7;const rnd=()=>(seed=(seed*16807)%2147483647)/2147483647;
 const leafy=(x,y,z,a,b,c,f)=>{const n=Math.round(Math.min(150,Math.max(46,a*1.7))),s=Math.max(11,a*.42),P=[],N=[],U=[],q=new T.Quaternion(),e=new T.Euler(),o=[[-1,-1],[1,-1],[1,1],[-1,-1],[1,1],[-1,1]];for(let i=0;i<n;i++){const v=1-2*(i+.5)/n,w=Math.sqrt(1-v*v),t=i*2.39996+rnd()*.4,k=.72+rnd()*.34,d=new T.Vector3(w*Math.cos(t),v,w*Math.sin(t)),p=new T.Vector3(x+d.x*a*k,-y+d.y*b*k,z+d.z*c*k);q.setFromEuler(e.set((rnd()-.5)*1.5,(rnd()-.5)*1.5,rnd()*6.3));const S=s*(.75+rnd()*.5);for(const [u,m] of o){const h=new T.Vector3(u*S,m*S,0).applyQuaternion(q).add(p);P.push(h.x,h.y,h.z);N.push(d.x,d.y*.8+.25,d.z+.15);U.push((u+1)/2,(m+1)/2)}}const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(P,3));g.setAttribute('normal',new T.Float32BufferAttribute(N,3));g.setAttribute('uv',new T.Float32BufferAttribute(U,2));add(g,f,10);add(new T.SphereGeometry(1,14,10).scale(a*.74,b*.74,c*.74).translate(x,-y,z),C.set(f).multiplyScalar(.45).getStyle(),8)};
 K.b=(x,y,w,h,z,dp,f,p)=>add(new T.BoxGeometry(w,h,dp).translate(x+w/2,-y-h/2,z-dp/2),f,p);
 K.cy=(x,y,h,r1,r2,z,f,p,seg=28,rot=0)=>add(new T.CylinderGeometry(r1,r2,h,seg).rotateY(rot).translate(x,-y-h/2,z),f,p);
 // dört köşeli kesik piramit: üst ve alt yarı genişlik/derinlik ayrı
 K.fr=(x,y,h,w1,d1,w2,d2,z,f,p)=>{const g=new T.BoxGeometry(2,h,2).toNonIndexed(),a=g.attributes.position;for(let i=0;i<a.count;i++){const t=a.getY(i)>0;a.setX(i,a.getX(i)*(t?w1:w2));a.setZ(i,a.getZ(i)*(t?d1:d2))}g.computeVertexNormals();return add(g.translate(x,-y-h/2,z),f,p)};
 K.sp=(x,y,z,a,b,c,f,p)=>p==8&&a>=13&&a<=230&&z>-3000?leafy(x,y,z,a,b,c,f):add(new T.SphereGeometry(1,...(Math.max(a,b)<14?[9,6]:Math.max(a,b)<40?[14,10]:[22,14])).scale(a,b,c).translate(x,-y,z),f,p);
 K.dome=(x,y,z,r,h,f,p)=>add(new T.SphereGeometry(1,28,12,0,7,0,Math.PI/2).scale(r,h,r).translate(x,-y,z),f,p);
 K.onion=(x,y,z,w,h,f)=>add(new T.LatheGeometry([[.38,0],[.47,.1],[.52,.25],[.5,.42],[.4,.6],[.24,.76],[.1,.9],[.03,1],[.03,1.15],[0,1.18]].map(([a,b])=>new T.Vector2(a*w,b*h)),28).translate(x,-y,z),f);
 const shape=a=>{const s=new T.Shape();for(let i=0;i<a.length;i+=2)i?s.lineTo(a[i],-a[i+1]):s.moveTo(a[i],-a[i+1]);s.closePath();return s};
 K.ex=(a,z,dp,f,p)=>add(new T.ExtrudeGeometry(shape(a),{depth:dp,bevelEnabled:false}).translate(0,0,z-dp),f,p);
 K.tu=(a,r,f,n=24,p=0)=>add(new T.TubeGeometry(new T.CatmullRomCurve3(a.map(q=>V(...q))),n,r,7),f,p);
 K.ln=(a,b,r,f,r2=r)=>{const A=V(...a),B=V(...b),g=new T.CylinderGeometry(r2,r,A.distanceTo(B),7);g.applyQuaternion(new T.Quaternion().setFromUnitVectors(new T.Vector3(0,1,0),B.clone().sub(A).normalize()));return add(g.translate((A.x+B.x)/2,(A.y+B.y)/2,(A.z+B.z)/2),f)};
 K.arc=(x,y,z,r,t,f,k=1)=>add(new T.TorusGeometry(r,t,8,24,Math.PI).scale(1,k,1).translate(x,-y,z),f);
 const holeOf=(o,arch)=>{const h=new T.Path(),{x,y}=o;h.moveTo(x,-y-88);h.lineTo(x+66,-y-88);h.lineTo(x+66,-y);if(arch)h.absarc(x+33,-y,33,0,Math.PI);else h.lineTo(x,-y);h.closePath();return h};
 const trim=(o,z,t,fr,sh,arch,q)=>{const {x,y}=o;todo.delete(o);K.b(x-1,y-(arch?34:1),68,90+(arch?33:0),z-t+4,3,o.lit?'#ffcf6b':d.dark||'#1c1a2c',o.lit?5:9);
  if(o.lit){K.b(x,y-(arch?33:0),66,88+(arch?33:0),z-14,2,'#ffd27a',5);K.b(x+31,y,4,88,z-10,4,fr);K.b(x,y+38,66,4,z-10,4,fr)}
  if(!q){K.b(x-7,y-(arch?0:7),7,95-(arch?7:0),z+5,8,fr);K.b(x+66,y-(arch?0:7),7,95-(arch?7:0),z+5,8,fr);arch?K.arc(x+33,y,z+1,36,5,fr):K.b(x-9,y-9,84,9,z+7,10,fr)}
  if(o.lit&&!K.bd&&y>150){K.bd=1;d.kukla={x:x+33,y:y+88,z:z+3,win:o}}K.b(x-11,y+88,88,9,z+15,20,fr);K.b(x-8,y+97,82,4,z+9,14,sh)};
 // duvar: içindeki pencereler gerçekten oyulur
 K.wall=(x,y,w,h,z,dp,f,p,o={})=>{const t=64,s=shape([x,y,x+w,y,x+w,y+h,x,y+h]),ws=[...todo].filter(q=>q.x>x-1&&q.x+66<x+w+1&&q.y>y&&q.y+88<y+h+1);
  ws.forEach(q=>s.holes.push(holeOf(q,o.arch)));add(new T.ExtrudeGeometry(s,{depth:t,bevelEnabled:false,curveSegments:10}).translate(0,0,z-t),f,p);if(dp>t)K.b(x,y,w,h,z-t,dp-t,f,p);
  ws.forEach(q=>{trim(q,z,t,o.fr||d.sill[0],o.sh||d.sill[1],o.arch);q.z=z-32})};
 // yuvarlak/eğik yüzeyde dışa taşan pencere kutusu
 K.bay=(o,z,f,fr,sh,arch)=>{if(!o||!todo.has(o))return;const {x,y}=o,u=arch?44:10,s=shape([x-11,y-u,x+77,y-u,x+77,y+97,x-11,y+97]);s.holes.push(holeOf(o,arch));add(new T.ExtrudeGeometry(s,{depth:60,bevelEnabled:false,curveSegments:10}).translate(0,0,z-60),f);trim(o,z,24,fr||d.sill[0],sh||d.sill[1],arch);o.z=z-10};
 K.bays=(z,f,arch,q=()=>1)=>[...todo].filter(q).forEach(o=>K.bay(o,typeof z=='function'?z(o):z,f,0,0,arch));
 // süs: ağaç, palmiye, sandık, korkuluk, mazgal, uzak şehir, deniz
 K.tree=(x,y,z,k,f,l)=>{K.cy(x,y-90*k,90*k,5*k,9*k,z,'#5a3f33',7,8);[[0,-112,0,46],[-30,-88,14,32],[32,-92,-8,34],[6,-90,30,30],[-6,-138,-10,30]].forEach(([a,b,c,r],i)=>K.sp(x+a*k,y+b*k,z+c*k,r*k,r*.85*k,r*k,i%2?l:f,8))};
 K.pine=(x,y,z,k,f)=>{K.cy(x,y-20*k,20*k,5*k,6*k,z,'#5a4030',0,7);[[46,60,100],[36,54,68],[25,48,36]].forEach(([r,h,o])=>K.cy(x,y-k*(170-o),h*k,0,r*k,z,f,8,9))};
 K.cypress=(x,y,z,h)=>{for(let i=0;i<6;i++){const t=i/5;K.sp(x,y-h*(.1+t*.82),z,h*(.17-t*.1),h*.16,h*(.17-t*.1),'#2f5a3c',8)}K.cy(x,y-h*.1,h*.1,h*.02,h*.03,z,'#4a3a2c')};
 K.palm=(x,y,z,h)=>{K.tu([[x,y,z],[x+14,y-h*.5,z],[x+4,y-h,z]],7,'#8a5a2a',10);for(let i=0;i<9;i++){const a=i*.7,c=Math.cos(a),s=Math.sin(a);const g=new T.SphereGeometry(1,8,5).scale(38,3,9).translate(34,0,0).rotateZ(-.35).rotateY(a).translate(x+4,h-y,z);add(g,i%2?'#4f8f4a':'#35713f')}};
 K.crate=(x,y,w,h,z,f='#a9713f')=>{K.b(x,y,w,h,z,w,f,2);[[x-2,y-2,w+4,8],[x-2,y+h-8,w+4,8],[x-2,y,8,h],[x+w-6,y,8,h]].forEach(([a,b,c,e])=>K.b(a,b,c,e,z+3,w+6,'#7b4a2c'))};
 K.rail=(x0,x1,y,z,h,f,s=14)=>{for(let x=x0;x<=x1;x+=s)K.b(x,y-h,3,h,z,3,f);K.b(x0,y-h,x1-x0+3,4,z+1,5,f)};
 K.merl=(x,w,y,z,dp,f,s=34)=>{for(let i=0;i*s+20<=w;i++){K.b(x+i*s,y-22,20,23,z,14,f,1);K.b(x+i*s,y-22,20,23,z-dp+14,14,f,1)}};
 K.city=(y,cols,n,z0,z1,h0,h1,p=6)=>{for(let i=0;i<n;i++){const x=-3400+i*8400/n+i*37%60,h=h0+(i*61%97)/97*(h1-h0);K.b(x,y-h,90+i*47%130,h+40,z0-(i*53%89)/89*(z0-z1),160,cols[i%cols.length],p)}};
 K.hills=(y,f,a,z=-3600,p=8)=>a.forEach(([x,w,h])=>K.sp(x,y+20,z,w,h,w*.6,f,p));
 K.ground=(y,f,p,z=900,dp=6500)=>K.b(-6000,y,13600,60,z,dp,f,p);
 K.sea=(y,f,z=-150)=>K.b(-7000,y,15600,20,z,6500,f,3);
 K.clouds=(...a)=>a.forEach(([x,y,k,z=-2600])=>[[0,0,120,34],[62,-18,70,42],[-60,-10,62,32],[20,-34,58,40],[110,4,56,22]].forEach(([p,q,r,s])=>K.cloud.push(new T.SphereGeometry(1,18,12).scale(r*k*1.7,s*k*1.7,r*k).translate(x+p*k*1.7,-y-q*k*1.7,z))));
 // eğik çatı: kıvrık köşeli Uzak Doğu çatısı
 K.pagoda=(x,w,y,h,z,dz,f,tr)=>{const n=16,P=[],lv=[[0,1],[.35,.72],[.7,.56],[1,.48]],pt=(i,t,s)=>{const [v,k]=lv[t],u=i/n*2-1,c=Math.abs(u)**4*(1-v)*22;const A=w*k,B=dz*k+(k-.48)*20;return s==0?[x+u*A,y-h*v-c,z+B]:s==1?[x+A,y-h*v-c,z-u*B]:s==2?[x-u*A,y-h*v-c,z-B]:[x-A,y-h*v-c,z+u*B]};
  for(let s=0;s<4;s++)for(let t=0;t<3;t++)for(let i=0;i<n;i++){const a=pt(i,t,s),b=pt(i+1,t,s),c=pt(i+1,t+1,s),e=pt(i,t+1,s);for(const q of[a,b,c,a,c,e])P.push(q[0],-q[1],q[2])}
  const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(P,3));g.computeVertexNormals();add(g,f,2);K.b(x-w*.48,y-h-6,w*.96,8,z+dz*.48+2,dz*.96+4,tr);K.b(x-w*.86,y-3,w*1.72,9,z+dz*.86,dz*1.72,'#f2ece0')};
 // kırma çatı
 K.hip=(x,y,w,h,z,dp,f,ov=12)=>K.fr(x+w/2,y-h,h,w/2-Math.min(w,dp)*.3,Math.max(4,dp/2-Math.min(w,dp)*.3),w/2+ov,dp/2+ov,z-dp/2,f,2);
 // yol: arabalar ve yayalar burada geçer
 K.road=(y,f,line)=>{d.roadY=y;K.b(-6000,y-2,13600,6,500,250,line?'#5a5a5c':f,line?14:7);if(line){for(let x=-1500;x<3200;x+=130)K.b(x,y-3,70,3,379,8,line);[497,258].forEach(z=>K.b(-6000,y-7,13600,8,z+6,9,'#d8d2c4'))}};
 K.left=()=>[...todo];
 return K;
}
function merge(parts){
 let n=0;for(const [g] of parts)n+=g.attributes.position.count;
 const P=new Float32Array(n*3),N=new Float32Array(n*3),L=new Float32Array(n*3),Q=new Float32Array(n),U=new Float32Array(n*2);let o=0;
 for(const [g,f,p] of parts){const c=g.attributes.position.count;P.set(g.attributes.position.array,o*3);N.set(g.attributes.normal.array,o*3);C.set(f);for(let i=0;i<c;i++){L[(o+i)*3]=C.r;L[(o+i)*3+1]=C.g;L[(o+i)*3+2]=C.b}Q.fill(p||0,o,o+c);if(p==10)U.set(g.attributes.uv.array,o*2);o+=c;g.dispose()}
 const g=new T.BufferGeometry();[['position',P,3],['normal',N,3],['color',L,3],['pat',Q,1],['luv',U,2]].forEach(([k,a,s])=>g.setAttribute(k,new T.BufferAttribute(a,s)));return g;
}
/* ---------- Yüzeyler: kabartmalı doku katmanları, ışığa göre parlaklık ---------- */
const TN=typeof navigator!='undefined'&&/Mobi/.test(navigator.userAgent)?512:1024,texA=new T.DataArrayTexture(new Uint8Array(4*7).fill(128),1,1,7),leafT=new T.Texture();
const loadImg=u=>new Promise((y,n)=>{const i=new Image();i.onload=()=>y(i);i.onerror=n;i.src=u});
async function loadTex(){if(typeof TEX=='undefined')return;const X=TEX;const im=await Promise.all(X.map(loadImg)),k=document.createElement('canvas');k.width=k.height=TN;const c=k.getContext('2d',{willReadFrequently:true}),d=new Uint8Array(TN*TN*4*7);
 for(let i=0;i<7;i++){c.drawImage(im[i],0,0,TN,TN);d.set(c.getImageData(0,0,TN,TN).data,i*TN*TN*4)}
 texA.dispose();texA.image={data:d,width:TN,height:TN,depth:7};texA.needsUpdate=true;leafT.image=im[7];leafT.needsUpdate=true}
Object.assign(texA,{wrapS:T.RepeatWrapping,wrapT:T.RepeatWrapping,minFilter:T.LinearMipmapLinearFilter,magFilter:T.LinearFilter,generateMipmaps:true,anisotropy:8,needsUpdate:true});leafT.anisotropy=4;
const NOI='float hh(vec2 p){return fract(sin(dot(p,vec2(12.99,78.23)))*43758.5);}float nn(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(hh(i),hh(i+vec2(1,0)),f.x),mix(hh(i+vec2(0,1)),hh(i+1.),f.x),f.y);}\n';
const mat=()=>{const m=new T.MeshStandardMaterial({vertexColors:true,side:T.DoubleSide,roughness:.9,metalness:0});m.onBeforeCompile=s=>{s.uniforms.uT=uTime;s.uniforms.uA={value:texA};s.uniforms.uL={value:leafT};
 s.vertexShader='attribute float pat;attribute vec2 luv;varying float vP;varying vec3 vW;varying vec3 vNo;varying vec2 vL;\n'+s.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\nvP=pat;vW=position;vNo=normal;vL=luv;\nif(pat>9.5&&pat<10.5){transformed.x+=sin(uT*1.6+position.x*.05+position.y*.03)*1.6;}').replace('#include <common>','#include <common>\nuniform float uT;');
 s.fragmentShader='uniform float uT;uniform mat3 normalMatrix;uniform sampler2DArray uA;uniform sampler2D uL;varying float vP;varying vec3 vW;varying vec3 vNo;varying vec2 vL;float gRo;float gMe;vec3 gN;\n'+NOI+s.fragmentShader.replace('#include <color_fragment>',`#include <color_fragment>
 vec3 an=abs(vNo);float P=floor(vP+.5);int ax=an.y>.8?0:an.x>.7?1:2;vec2 q=ax==0?vec2(vW.x,-vW.z):ax==1?vec2(vW.z,vW.y):vW.xy;vec3 em=vec3(0);gRo=.9;gMe=0.;gN=normalize(vNo);
 vec3 bc=diffuseColor.rgb;float lm=dot(bc,vec3(.3,.59,.11));if(P!=5.&&P!=11.)bc=mix(vec3(lm)*vec3(1.03,1.,.95),bc,P==10.||P==8.?.62:.58)*.8;
 float L=-1.,S=420.,k=1.;
 if(P==0.){L=0.;}else if(P==1.){L=1.;S=352.;k=1.25;gRo=.93;}
 else if(P==2.){if(an.y>.05){L=2.;S=230.;q=ax==1?vec2(vW.z,vW.y*1.3):vec2(abs(vNo.x)>abs(vNo.z)?vW.z:vW.x,ax==0?-vW.z:vW.y*1.3);gRo=.8;}else{L=6.;S=170.;}}
 else if(P==4.){L=3.;S=360.;}else if(P==6.){L=0.;S=700.;}else if(P==7.){L=5.;S=520.;k=1.3;gRo=.97;}else if(P==8.){L=5.;S=340.;k=1.4;gRo=1.;}else if(P==14.){L=4.;S=330.;gRo=.78;}else if(P==9.){L=0.;S=300.;}
 if(L>=0.){vec2 u=vec2(q.x,-q.y)/S;vec3 t=texture(uA,vec3(u,L)).rgb,t2=texture(uA,vec3(u*.19+.37,L==1.||L==2.||L==3.||L==6.?0.:L)).rgb;
  float a=t.b*2.;a*=mix(1.,t2.b*2.,.55);if(ax!=0&&P!=9.){a*=.84+.3*nn(vec2(q.x*.045,q.y*.006))*nn(q*.012+7.)*2.;}
  bc*=mix(1.,a,1.1);gRo=clamp(gRo+(1.-t.b*2.)*.25,.3,1.);vec2 d=(t.rg*2.-1.)*k;gN=normalize(gN+(ax==0?vec3(d.x,0.,-d.y):ax==1?vec3(0.,d.y,d.x):vec3(d.x,d.y,0.)));}
 if(P==3.){vec2 u=vec2(vW.x*.021,vW.z*.03);
  #define WH(p) (nn((p)+uT*vec2(.22,.4))+.55*nn((p)*2.3-uT*vec2(.5,.35))+.3*nn((p)*5.1+uT*vec2(.3,-.7)))
  float h0=WH(u),hx=WH(u+vec2(.06,0.)),hy=WH(u+vec2(0.,.06));float fa=smoothstep(-4200.,-300.,vW.z)*.42+.1;gN=normalize(vec3((h0-hx)*3.2*fa,1.,-(h0-hy)*3.2*fa));bc=mix(bc*.32,vec3(.03,.09,.1),.45);gRo=.13;gMe=.05;}
 else if(P==5.){em=bc*vec3(1.,.8,.55)*(.38+.4*nn(q*.03));bc*=.3;}
 else if(P==6.&&an.y<.5){vec2 u=q/vec2(26.,34.);vec2 f=fract(u);float g=step(.2,f.x)*step(f.x,.8)*step(.22,f.y)*step(f.y,.8);bc=mix(bc,vec3(.05,.065,.08),g*.75);gRo=mix(gRo,.25,g);em+=vec3(1.,.72,.38)*g*step(.93,hh(floor(u)+3.))*.5;}
 else if(P==9.){bc=mix(bc,vec3(.16,.15,.14),.6);em=bc*(.10+.16*smoothstep(0.,1.,nn(q*.03)));}
 else if(P==10.){vec4 t=texture2D(uL,vL);if(t.a<.45)discard;bc*=.35+t.r*1.5;gRo=.85;em=bc*.06;}
 else if(P==11.){gMe=.35;gRo=.28;bc*=.62;bc*=.9+.16*texture(uA,vec3(q/300.,0.)).b*2.;}
 else if(P==12.){bc=vec3(.02,.025,.03);gRo=.06;gMe=.4;}
 else if(P==13.){gMe=.85;gRo=.38;bc*=.8;}
 diffuseColor.rgb=bc;`).replace('#include <roughnessmap_fragment>','float roughnessFactor=gRo;').replace('#include <metalnessmap_fragment>','float metalnessFactor=gMe;').replace('#include <normal_fragment_maps>','normal=normalize(normalMatrix*gN)*(gl_FrontFacing||vP>9.5&&vP<10.5?1.:-1.);').replace('#include <emissivemap_fragment>','#include <emissivemap_fragment>\ntotalEmissiveRadiance+=em;')};return m};

/* ---------- Karakterler ---------- */
const std=(f,o={})=>new T.MeshStandardMaterial({color:f,roughness:.75,...o});
// kamuflaj kumaşı: kişinin renginden türeyen dört ton
const camos=new Map();
function camo(f,plain){const key=f+(plain||0);if(!camos.has(key)){const n=256,k=document.createElement('canvas');k.width=k.height=n;const c=k.getContext('2d'),h={};new T.Color(f).getHSL(h);const cold=h.h>.45&&h.h<.97,s=Math.min(.42,h.s*(cold?.24:.5)),l=Math.min(.5,Math.max(.27,h.l*.85)),st=(a,b,q=s)=>'#'+new T.Color().setHSL(a,q,b).getHexString();
  c.fillStyle=st(h.h,l);c.fillRect(0,0,n,n);let sd=11;const R=()=>(sd=sd*16807%2147483647)/2147483647;
  if(!plain)for(const [q,cnt] of [[st(.1,l*1.4,.22),16],[st(h.h,l*.6),18],[st(.24,l*.85,.2),14],[st(.08,l*.38,.25),16]]){c.fillStyle=q;for(let i=0;i<cnt;i++){const x=R()*n,y=R()*n,a=[];for(let j=0;j<9;j++)a.push(10+R()*24);for(const ox of [-n,0,n])for(const oy of [-n,0,n]){c.beginPath();for(let j=0;j<=9;j++){const t=j/9*6.283;c.lineTo(x+ox+Math.cos(t)*a[j%9]*1.5,y+oy+Math.sin(t)*a[j%9]*.62)}c.fill()}}}
  const im=c.getImageData(0,0,n,n);for(let i=0;i<im.data.length;i+=4){const w=((i/4%n)%4<2?1:-1)*3+((i/4/n|0)%4<2?1:-1)*3+(R()-.5)*16;for(let j=0;j<3;j++)im.data[i+j]+=w}c.putImageData(im,0,0);
  const t=new T.CanvasTexture(k);t.colorSpace=T.SRGBColorSpace;t.wrapS=t.wrapT=T.RepeatWrapping;t.repeat.set(2,1.5);t.anisotropy=4;camos.set(key,t)}return camos.get(key)}
const rbox=(w,h,d,r=1.6)=>{const s=new T.Shape(),a=w/2-r,b=h/2-r;s.moveTo(-a,-b);s.lineTo(a,-b);s.lineTo(a,b);s.lineTo(-a,b);s.closePath();return new T.ExtrudeGeometry(s,{depth:Math.max(.1,d-2*r),bevelEnabled:true,bevelSize:r,bevelThickness:r,bevelSegments:3,curveSegments:4}).translate(0,0,-d/2+r)};
const limb=(a,b,r1,r2)=>{const A=new T.Vector3(...a),B=new T.Vector3(...b),L=A.distanceTo(B),g=new T.CylinderGeometry(r2,r1,L,14,1).toNonIndexed(),e=x=>new T.SphereGeometry(x,14,10).toNonIndexed(),gs=[g,e(r1).translate(0,-L/2,0),e(r2).translate(0,L/2,0)],P=[],N=[],U=[];gs.forEach(q=>{P.push(...q.attributes.position.array);N.push(...q.attributes.normal.array);U.push(...q.attributes.uv.array)});const o=new T.BufferGeometry();o.setAttribute('position',new T.Float32BufferAttribute(P,3));o.setAttribute('normal',new T.Float32BufferAttribute(N,3));o.setAttribute('uv',new T.Float32BufferAttribute(U,2));return o.applyQuaternion(new T.Quaternion().setFromUnitVectors(new T.Vector3(0,1,0),B.clone().sub(A).normalize())).translate((A.x+B.x)/2,(A.y+B.y)/2,(A.z+B.z)/2)};
function body(v,wood){
 const G=new T.Group(),plane=new T.Plane(new T.Vector3(0,1,0),0),ms=[],m=(f,o)=>{const q=std(f,{clippingPlanes:[plane],roughness:.92,...o});if(!(o&&o.emissive)){q.emissive.set(f);q.emissiveIntensity=.2;if(q.map){q.emissiveMap=q.map;q.emissiveIntensity=.26}}ms.push(q);return q},cl=(f,p,o)=>m('#ffffff',{map:camo(f,p),...o});
 const put=(g,f,x=0,y=0,z=0,o,par=G)=>{const q=new T.Mesh(g,typeof f=='string'?m(f,o):f);q.position.set(x,y,z);q.castShadow=false;par.add(q);return q};
 const sp=(r,...a)=>new T.SphereGeometry(r,24,16,...a),cy=(a,b,h,s=20)=>new T.CylinderGeometry(a,b,h,s),bx=(a,b,c)=>new T.BoxGeometry(a,b,c),lathe=(a,z=.62)=>new T.LatheGeometry(a.slice().reverse().map(q=>new T.Vector2(...q)),28).scale(1,1,z);
 const H=new T.Group(),hat=new T.Group(),gun=new T.Group(),flag=new T.Group();H.position.y=61;H.add(hat);G.add(H,gun,flag);const h=(g,f,x,y,z,o)=>put(g,f,x,y,z,o,H),t=(g,f,x,y,z,o)=>put(g,f,x,y,z,o,hat);let mouth=new T.Object3D();
 if(wood){ // çuval bezinden hedef kuklası
  const b=cl('#9a7444',1),w='#6d4a2c';put(lathe([[0,46],[8,46],[17,43],[21,37],[22,28],[21,8],[23,-110]]),b);put(cy(3.4,3.4,14,10),w,0,50,0);h(new T.SphereGeometry(11,20,14).scale(.92,1.12,.95),b,0,1,0);
  [-4,4].forEach(x=>[.8,-.8].forEach(r=>{h(bx(5.5,1.1,1),'#1c1410',x,2,10.3).rotation.z=r}));h(bx(8,1,1),'#1c1410',0,-5,9.8);for(let i=-3;i<=3;i++)h(bx(.6,3,1),'#1c1410',i*1.2,-5,9.9);
  put(new T.TorusGeometry(7,1.1,8,20),w,0,48.5,0).rotation.x=1.57;put(new T.RingGeometry(8.5,11,28),'#8c2a22',0,26,14.6);put(new T.CircleGeometry(4,20),'#8c2a22',0,26,14.6);t(cy(17,18,1.6,30),'#5a4028',0,8,0);t(cy(8.5,10.5,10),'#5a4028',0,13,0);
  return {G,plane,hat,gun,flag,mouth,head:H,ms,wood}}
 const cloth=cl(v.coat),gear='#2b2c28',gr2='#3a3a33',skin=v.robot?'#2a2f33':new T.Color(v.skin&&!v.fox?v.skin:'#c08a66').multiplyScalar(.82).getStyle(),dark=cl('#26262a',1),k=v.hat;
 put(lathe([[0,51],[6,51],[8,48],[15,46],[21,43],[23.5,37],[22.5,26],[20.5,6],[21.5,-30],[22,-110]]),cloth);
 // çelik yelek, şarjör cepleri, telsiz
 const ves=cl('#4b4a3c',1);put(rbox(31,33,6,2.4),ves,0,25,12.5);put(rbox(26,14,3,1.2),ves,0,35,16);[-10,0,10].forEach(x=>{put(rbox(8.6,14,5,1.3),cl('#55523f',1),x,13,17);put(rbox(8.8,4.5,1.6,.6),gr2,x,18,19.8)});for(let i=0;i<4;i++)put(bx(30,1,.6),gear,0,28+i*3.4,15.8);
 [-1,1].forEach(s=>{put(limb([s*12,42,11],[s*13,49,-3],2.6,2.6),ves)});put(rbox(6,12,4.5,1),'#1b1c1c',-15,34,15);put(cy(.45,.7,24,8),'#111',-16.5,51,14);
 put(rbox(7,4.5,1,.4),v.coat,17.5,38,11,{roughness:1}).rotation.y=.75;
 // kollar ve eldivenler
 [[[-20,41,0],[-25,25,13],[-3,39,33]],[[20,41,0],[26,24,10],[11,37,18]]].forEach(([a,b,c])=>{put(limb(a,b,7.4,5.8),cloth);put(limb(b,c,5.9,3.9),cloth);put(limb(b.map((q,i)=>q+(i==2?1.5:0)),b.map((q,i)=>q+(c[i]-b[i])*.12+(i==2?1.5:0)),6.5,6.2),gear);const d=c.map((q,i)=>q+(q-b[i])*.1);put(new T.SphereGeometry(4.6,14,10).scale(1.05,.85,1.15),'#23231f',...d);for(let i=0;i<4;i++)put(limb([d[0]+(c[0]<0?3:-3),d[1]+2.8-i*1.7,d[2]+2.5],[d[0]+(c[0]<0?7:-7),d[1]+3-i*1.7,d[2]+1],1.15,1),'#1d1d1a')});
 // boyun, atkı, baş
 put(cy(6,7,9),v.scarf&&!v.robot?cl(v.scarf,1):dark,0,49,0);if(v.scarf&&!v.robot){const q=put(new T.TorusGeometry(8,3.2,10,24),cl(v.scarf),0,49.5,1);q.rotation.x=1.45;put(new T.ConeGeometry(8,12,12).scale(1,1,.5).rotateX(Math.PI),cl(v.scarf),0,44,12)}
 const mask=k=='kukul'||k=='tac'||k=='kask'||v.robot||v.fox;
 h(new T.SphereGeometry(10,28,20).scale(.9,1.14,1),mask?(v.fox?cl('#8a4a22',1):dark):skin,0,0,0,{roughness:.62});h(new T.SphereGeometry(6.2,18,12).scale(1.02,.8,.95),mask?(v.fox?cl('#8a4a22',1):dark):skin,0,-6.4,3,{roughness:.62});
 if(!mask){h(new T.ConeGeometry(1.7,5,8).scale(1,1,.9),skin,0,-.6,9.8,{roughness:.6}).rotation.x=-.28;mouth=h(rbox(4.6,1.1,1,.3),'#6e3c33',0,-6.2,9);[-1,1].forEach(s=>{h(sp(2.2).scale(1,.7,.6),'#120d0c',s*3.6,1.9,8.2);h(sp(1).scale(1.3,.8,.6),'#d9d4c8',s*3.6,1.7,9.2,{roughness:.2});h(sp(.62),'#1a120c',s*3.6,1.7,9.75,{roughness:.1});h(rbox(4.4,1.1,1.2,.3),v.hair||'#2a1c14',s*3.7,4.1,8.9).rotation.z=-s*.12;h(sp(2.1).scale(.5,1,.7),skin,s*9,-.6,0)})}
 else if(!v.robot){h(rbox(13,3.6,1.6,.7),'#b98362',0,1.7,8.6,{roughness:.6});[-1,1].forEach(s=>{h(sp(1.05).scale(1.3,.8,.6),'#d9d4c8',s*3.4,1.7,9.5,{roughness:.2});h(sp(.65),'#1a120c',s*3.4,1.7,10,{roughness:.1})})}
 if(v.beard){h(new T.SphereGeometry(6.9,18,12).scale(1.12,.95,1),v.beard=='#eef2f0'?'#9b9a94':v.beard,0,-7.3,2.8,{roughness:1});h(rbox(7,1.6,1.6,.6),v.beard=='#eef2f0'?'#9b9a94':v.beard,0,-4.2,9.4)}
 if(v.hair)h(sp(10.8,0,7,0,1.9).scale(.95,1.12,1.02),v.hair,0,0,-1.6,{roughness:.8});
 const headset=()=>{[-1,1].forEach(s=>{t(cy(4,4,3,18).rotateZ(1.57),'#1d1e1c',s*9.6,0,0)});t(limb([-9,-3,3],[-4,-6.5,10],.5,.5),'#111')};
 const helmet=(f,o={})=>{const q=typeof f=='string'?cl(f):f;t(new T.SphereGeometry(12.4,28,16,0,6.3,0,1.62).scale(.93,1.02,1.06),q,0,2.2,-.4);t(new T.TorusGeometry(11.9,.7,8,32).scale(.95,1.08,1),'#20201c',0,1.8,-.4).rotation.x=1.57;[-1,1].forEach(s=>{t(rbox(1.6,3.4,13,.5),'#1c1d1b',s*11.6,4,-.5);t(limb([s*10,1,2],[s*4,-10.5,5],.6,.6),'#26251f')});t(rbox(5,6,2,.6),'#1c1d1b',0,8,11.2);t(rbox(7,3,1.2,.4),'#3a3a33',0,13.4,4).rotation.x=-1.2};
 const hc=v.hc;
 if(k=='bere'){t(sp(11.3,0,7,0,1.55).scale(.96,1.05,1.04),cl(hc,1),0,2.5,-.4);const q=t(new T.TorusGeometry(10.3,1.7,10,28).scale(.95,1.06,1),cl(hc,1),0,3.8,-.2);q.rotation.x=1.5;headset()}
 else if(k=='fotr'||k=='kovboy'){const w=k=='kovboy'?21:17.5,g=cy(w,w+1,1.2,40).scale(1,1,.95),a=g.attributes.position;for(let i=0;i<a.count;i++){const d=Math.hypot(a.getX(i),a.getZ(i))/w;a.setY(i,a.getY(i)+(k=='kovboy'?(a.getX(i)/w)**2*6:-d*d*2.2+Math.sin(Math.atan2(a.getZ(i),a.getX(i))*3)*.9*d))}g.computeVertexNormals();const q=cl(k=='kovboy'?'#7a5a3a':hc);t(g,q,0,6.5,0);t(cy(9.2,10.9,8.5,28),q,0,10.5,0);t(sp(9.2,0,7,0,1.6).scale(1,.32,1),q,0,14.6,0);t(cy(11,11.1,2,28),'#23231f',0,8,0)}
 else if(k=='kask')helmet(hc);
 else if(k=='bant'){t(cy(10.4,10.4,3.6,28).scale(.93,1,1.04),cl(hc,1),0,5.4,-.2);t(limb([-8,5,-7],[-15,-2,-9],1.3,.6),cl(hc,1));headset()}
 else if(k=='kaptan'){const q=cl('#2f3a48',1);t(sp(11,0,7,0,1.55).scale(.96,.95,1.05),q,0,3.2,-.4);t(cy(10,10.6,1,28,1).scale(.9,1,1.15),q,0,4,6);t(rbox(6,4,.8,.3),'#b9b39a',0,8.5,9.7).rotation.x=-.35;headset()}
 else if(k=='anten'){helmet('#59656b');h(rbox(15,5.4,5,1.4),'#15181a',0,2,8.2);[-5.4,-1.9,1.9,5.4].forEach(x=>{h(cy(1.7,1.9,5,16).rotateX(1.57),'#15181a',x,2,11.6);h(cy(1.4,1.4,.4,16).rotateX(1.57),'#52ff9a',x,2,14.2,{emissive:'#2cff80',emissiveIntensity:1.6})});h(cy(3.2,3.6,4,18).rotateX(1.35),'#202326',0,-7,9);t(cy(.4,.5,17,8),'#111',9,17,-3)}
 else if(k=='tac'){helmet('#26262a');t(rbox(2,1.2,22,.4),'#a88a3c',0,14.6,-.5,{metalness:.8,roughness:.35});[-1,1].forEach(s=>t(rbox(1.4,1.2,20,.4),'#a88a3c',s*5,13.4,-.5,{metalness:.8,roughness:.35}))}
 else if(k=='tilki'||k=='kukul'){const f=k=='tilki'?'#5d5a35':'#2b2b30',q=cl(f,k!='tilki');t(sp(12.8,0,7,0,2.15).scale(.97,1.08,1.02),q,0,.6,-3);t(new T.TorusGeometry(10.6,1.7,10,28,4.2).rotateZ(-.53).scale(.95,1.12,1),q,0,.4,4);if(k=='tilki'){let sd=5;const R=()=>(sd=sd*16807%2147483647)/2147483647;const L=[cl('#6d6a3c',1),cl('#4a5230',1),cl('#8a6a3a',1)];for(let i=0;i<90;i++){const a=R()*6.28,b=R()*1.9,x=12.8*Math.sin(b)*Math.cos(a),y=13.5*Math.cos(b),z=13*Math.sin(b)*Math.sin(a)-3;if(z>6&&y<6)continue;const e=t(new T.PlaneGeometry(2.2,8+R()*6),L[i%3],x,y,z);e.material.side=T.DoubleSide;e.rotation.set(R()-.5,a+1.57,(R()-.5)*1.4)}}}
 // keskin nişancı tüfeği: namlu bize bakar
 const u=(g,f,x,y,z,o)=>put(g,f,x,y,z,o,gun),dk='#1a1b1c',mt={metalness:.7,roughness:.42},z=(a,b,l,s=18)=>cy(a,b,l,s).rotateX(1.57),X=4,Y=44;
 u(rbox(5.4,8,24,1),'#4a4636',X,Y-2,16);u(rbox(4.6,5.4,20,.8),dk,X,Y,33,mt);u(z(1.35,1.5,30),dk,X,Y+.6,56,mt);u(z(2.3,2.3,9),dk,X,Y+.6,72,mt);u(z(1,1,.4),'#000',X,Y+.6,76.7);u(rbox(3,10,6,.7),dk,X,Y-9,22,mt);u(rbox(3.2,1.4,34,.3),dk,X,Y+4,26,mt);[[-1],[1]].forEach(([q])=>u(limb([X+q*1.5,Y-2,44],[X+q*9,Y-13,48],.7,.8),dk));
 u(z(3,3,18),dk,X,Y+9.5,24,mt);u(z(5,3.2,7),dk,X,Y+9.5,35,mt);u(z(4,4,6),dk,X,Y+9.5,13,mt);u(z(5,5,2),dk,X,Y+9.5,39,mt);u(z(4.4,4.4,.5),'#24506a',X,Y+9.5,40.1,{metalness:.9,roughness:.05,emissive:'#3f7fa8',emissiveIntensity:.35});[18,29].forEach(q=>u(rbox(3,5,2.4,.4),dk,X,Y+6,q,mt));u(limb([X,Y+12,24],[X,Y+15,24],1.8,1.8),dk);
 const fl=(g,f,x,y,z)=>put(g,f,x,y,z,{side:T.DoubleSide},flag);fl(cy(1,1,60,8),'#6b5a44',20,54,12);const fg=new T.PlaneGeometry(28,20,14,8),fa=fg.attributes.position;for(let i=0;i<fa.count;i++)fa.setZ(i,Math.sin(fa.getX(i)*.3+fa.getY(i)*.1)*3);fg.computeVertexNormals();fl(fg,'#d9d4c6',35,74,12);
 return {G,plane,hat,gun,flag,mouth,head:H,ms,wood};
}
const live=new Map();
function people(list,time){
 for(const [e,b] of live)if(!list.includes(e)||b.v!==e.v){scene.remove(b.G);b.G.traverse(o=>o.geometry?.dispose());b.ms.forEach(m=>m.dispose());live.delete(e)}
 for(const e of list){if(!e.s)continue;let b=live.get(e);if(!b){b=body(e.v,e.decoy);b.v=e.v;live.set(e,b);scene.add(b.G)}
  b.G.visible=e.u>0;b.G.position.set(e.s.x,-(e.s.y+(1-e.u)*92),e.s.z||0);b.plane.constant=e.s.y+1;b.hat.visible=!e.nohat;b.gun.visible=!e.decoy&&!e.flag;b.flag.visible=!!e.flag;
  if(!e.decoy){b.head.rotation.set(e.hurt>0?-.25:Math.sin(time*1.3)*.03,Math.sin(time*.9)*.08,e.hurt>0?.2:0);b.mouth.scale.set(e.hurt>0?.6:1,e.hurt>0?3:1,1);b.flag.rotation.z=Math.sin(time*5)*.08*(e.flag?1:0)}}
}
/* ---------- Sahne ---------- */
let main,quad,post,postS,sky,skyM,pm,envS,envRT,smoke=[],puffT,AOon=1,dprNow=1;
const target=()=>{const t=new T.WebGLRenderTarget(8,8,{samples:4,type:T.HalfFloatType,generateMipmaps:true,minFilter:T.LinearMipmapLinearFilter});t.depthTexture=new T.DepthTexture(8,8,T.UnsignedIntType);return t};
// kaba gölge (AO), ışık taşması, keskinlik, film tonu, renk düzeltme, kenar kararması, kumlanma
const mkPost=(t,scope)=>new T.ShaderMaterial({depthTest:false,depthWrite:false,toneMapped:false,transparent:!!scope,uniforms:{tC:{value:t.texture},tD:{value:t.depthTexture},uH:{value:1},uAs:{value:1},uPx:{value:new T.Vector2()},uT:uTime,uAO:{value:1},uV:{value:scope?0:1},uTint:{value:new T.Color('#ffffff')}},
 vertexShader:'varying vec2 vU;void main(){vU=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
 fragmentShader:NOI+`varying vec2 vU;uniform sampler2D tC;uniform sampler2D tD;uniform float uH,uAs,uT,uAO,uV;uniform vec2 uPx;uniform vec3 uTint;
 float Z(vec2 u){float d=texture2D(tD,u).r;return 300.*14000./(14000.-13700.*d);}
 vec3 aces(vec3 v){v=mat3(.59719,.076,.0284,.35458,.90834,.13383,.04823,.01566,.83777)*v;vec3 a=v*(v+.0245786)-.000090537,b=v*(.983729*v+.4329510)+.238081;return clamp(mat3(1.60475,-.10208,-.00327,-.53108,1.10813,-.07276,-.07367,-.00605,1.07602)*(a/b),0.,1.);}
 void main(){vec3 c=texture2D(tC,vU).rgb;vec3 s=(texture2D(tC,vU+vec2(uPx.x,0.)).rgb+texture2D(tC,vU-vec2(uPx.x,0.)).rgb+texture2D(tC,vU+vec2(0.,uPx.y)).rgb+texture2D(tC,vU-vec2(0.,uPx.y)).rgb)*.25;c=max(c+(c-s)*.35,c*.6);
  if(uAO>.5){float z=Z(vU);if(z<7000.){float o=0.,r0=hh(gl_FragCoord.xy)*6.283;for(int i=0;i<9;i++){float f=(float(i)+.5)/9.,a=r0+float(i)*2.4,rr=mix(8.,70.,f*f)*1900./(z*uH);vec2 d=vec2(cos(a)/uAs,sin(a))*rr;float q=z-(Z(vU+d)+Z(vU-d))*.5;o+=smoothstep(.6,14.,q)*(1.-smoothstep(50.,160.,q));}c*=1.-.72*o/9.*(1.-smoothstep(4000.,7000.,z));}}
  vec3 b=vec3(0);for(int i=2;i<7;i++)b+=max(textureLod(tC,vU,float(i)).rgb-1.,0.);c+=min(b,8.)*.05;
  c=aces(min(c,40.)*uTint*1.2);float l=dot(c,vec3(.25,.65,.1));c=mix(vec3(l),c,1.08);c=mix(c,c*c*(3.-2.*c),.55);c+=mix(vec3(-.004,.004,.012),vec3(.014,.006,-.012),l);
  if(uV>.5){vec2 v=vU-.5;c*=1.-dot(v,v)*.85;}
  c=pow(max(c,0.),vec3(1./2.2));c+=(hh(gl_FragCoord.xy+fract(uT)*91.)-.5)*.028;gl_FragColor=vec4(c,1.);}`});
export function init(cv){
 R=new T.WebGLRenderer({canvas:cv,antialias:true,powerPreference:'high-performance'});R.toneMapping=T.ACESFilmicToneMapping;R.toneMappingExposure=1.15;R.localClippingEnabled=true;R.shadowMap.enabled=true;R.shadowMap.type=T.PCFSoftShadowMap;R.shadowMap.autoUpdate=false;R.autoClear=false;
 scene=new T.Scene();hemi=new T.HemisphereLight('#fff','#a08a90',.5);sun=new T.DirectionalLight('#fff',3.6);sun.castShadow=true;const s=sun.shadow,big=R.capabilities.maxTextureSize>=8192&&!/Mobi/.test(navigator.userAgent)?4096:2048;s.mapSize.set(big,big);Object.assign(s.camera,{left:-1700,right:1700,top:900,bottom:-800,near:100,far:6000});s.bias=-.0005;s.normalBias=2.2;sun.target.position.set(800,-500,-150);scene.add(hemi,sun,sun.target);
 main=target();rt=target();dscene=new T.Scene();dcam=new T.OrthographicCamera(0,1,1,0,-1,1);post=mkPost(main);postS=mkPost(rt,1);disc=new T.Mesh(new T.CircleGeometry(1,72),postS);dscene.add(disc);quad=new T.Mesh(new T.PlaneGeometry(1,1).translate(.5,-.5,0),post);dscene.add(quad);
 skyM=new T.ShaderMaterial({side:T.BackSide,depthWrite:false,fog:false,uniforms:{uT:uTime,a:{value:new T.Color()},b:{value:new T.Color()},c:{value:new T.Color()},gr:{value:new T.Color()},sc:{value:new T.Color()},sd:{value:new T.Vector3()},cv:{value:.5}},
  vertexShader:'varying vec3 vD;void main(){vec4 w=modelMatrix*vec4(position,1.);vD=w.xyz-cameraPosition;gl_Position=projectionMatrix*viewMatrix*w;}',
  fragmentShader:NOI+`varying vec3 vD;uniform float uT,cv;uniform vec3 a,b,c,gr,sc,sd;float fb(vec2 p){float s=0.,k=.5;for(int i=0;i<6;i++){s+=k*nn(p);p=mat2(1.6,1.2,-1.2,1.6)*p+3.1;k*=.5;}return s;}
  void main(){vec3 d=normalize(vD);float y=d.y;vec3 k=mix(c,b,smoothstep(-.02,.13,y));k=mix(k,a,smoothstep(.1,.5,y));float m=max(dot(d,normalize(sd)),0.);k+=sc*(pow(m,900.)*14.+pow(m,60.)*.55+pow(m,7.)*.22);
   if(y>.0){vec2 p=d.xz/(y+.09)*.85+vec2(uT*.004,uT*.002);float n=fb(p*1.2+fb(p*.7)*.8),e=smoothstep(cv,cv+.32,n)*smoothstep(.0,.1,y);float n2=fb((p+normalize(sd.xz)*.12)*1.2+fb(p*.7)*.8);float lit=clamp(.62+(n-n2)*3.2,.15,1.25);vec3 q=mix(b*.42+vec3(.03),vec3(1.)*.82+sc*.35,lit)*mix(.95,1.25,pow(m,4.));k=mix(k,q,e*.86);}
   if(y<0.)k=mix(k,gr,smoothstep(0.,-.12,y));gl_FragColor=vec4(k,1.);}`});
 sky=new T.Mesh(new T.SphereGeometry(9800,48,32),skyM);sky.position.set(800,-360,1000);sky.renderOrder=-5;sky.frustumCulled=false;scene.add(sky);envS=new T.Scene();envS.add(new T.Mesh(new T.SphereGeometry(50,32,24),skyM));pm=new T.PMREMGenerator(R);
 // ufuktaki duman sütunları
 const k=document.createElement('canvas');k.width=k.height=128;const c=k.getContext('2d');for(let i=0;i<40;i++){const a=i*2.4,r=Math.sqrt(i/40)*34,x=64+Math.cos(a)*r,y=64+Math.sin(a)*r,q=c.createRadialGradient(x,y,0,x,y,26);const w=90+i*37%110;q.addColorStop(0,`rgba(${w},${w},${w},.22)`);q.addColorStop(1,`rgba(${w},${w},${w},0)`);c.fillStyle=q;c.fillRect(0,0,128,128)}puffT=new T.CanvasTexture(k);puffT.colorSpace=T.SRGBColorSpace;
 for(const [x,z,w] of [[-900,-2900,1],[2750,-3300,1.25]])for(let i=0;i<15;i++){const p=new T.Sprite(new T.SpriteMaterial({map:puffT,color:'#5a5552',transparent:true,depthWrite:false,opacity:.5}));p.userData={x,z,w,i};smoke.push(p);scene.add(p)}
 holeG=new T.CircleGeometry(4,12);holeM=new T.MeshStandardMaterial({color:'#0d0b0a',roughness:1,polygonOffset:true,polygonOffsetFactor:-4,polygonOffsetUnits:-4});loadTex();
}
const wmat=mat();
export function build(i,d){const K=kit(d);MODELS[i](K);K.left().forEach(o=>K.bay(o,o.bz??0,d.sill[1]));return K}
export function set(i,d){
 if(cur==i)return;cur=i;data=d;const K=build(i,d);
 if(world){scene.remove(world);world.geometry.dispose()}
 world=new T.Mesh(merge(K.parts),wmat);world.castShadow=world.receiveShadow=true;world.frustumCulled=false;scene.add(world);
 const tone=(f,sa,l)=>{const q=new T.Color(f),g=q.r*.3+q.g*.59+q.b*.11;return q.lerp(new T.Color(g,g,g),1-sa).multiplyScalar(l)},n=d.grad.length,u=skyM.uniforms,[sx,sy]=d.sun;
 u.a.value.copy(tone(d.grad[0],.62,.62));u.b.value.copy(tone(d.grad[Math.min(1,n-1)],.5,.85));u.c.value.copy(tone(d.grad[n-1],.55,1));u.gr.value.copy(tone(d.wall[0],.4,.35));u.sc.value.copy(tone(d.sunC||'#ffffff',.9,1));u.sd.value.set((sx-800)*2.9,(360-sy)*2.9+250,-4600).normalize();u.cv.value=d.snow||d.mist?.3:.44;
 scene.fog=new T.Fog(u.c.value.clone().multiplyScalar(.92),1700,d.fog||8200);sun.color.copy(tone(d.lightC||'#ffe2bd',.95,1));sun.intensity=d.snow||d.mist?2.4:3.7;hemi.color.copy(u.b.value).lerp(C.set('#ffffff'),.3);hemi.groundColor.copy(tone(d.wall[0],.5,.7));sun.position.set(800+(d.lx||1500),850,1500);
 envRT?.dispose();envRT=pm.fromScene(envS,.02,.1,200);scene.environment=envRT.texture;scene.environmentIntensity=.72;
 setTraffic(d);holes.forEach(h=>scene.remove(h));holes=[];R.shadowMap.needsUpdate=true;
}
export const eye=(ax,ay)=>{ax=Math.max(0,Math.min(1600,ax));ay=Math.max(0,Math.min(1000,ay));return [800+(ax-800)*.3,360+(ay-500)*.16]};
// z=0 düzlemindeki nişan noktasının z derinliğindeki karşılığı ve tersi
export const at=(ax,ay,z,e)=>[e[0]+(ax-e[0])*(D-z)/D,e[1]+(ay-e[1])*(D-z)/D];
export const proj=(x,y,z,e)=>[e[0]+(x-e[0])*D/(D-z),e[1]+(y-e[1])*D/(D-z)];
const cam=new T.PerspectiveCamera();cam.matrixAutoUpdate=true;
function view(e,x0,y0,x1,y1){const n=300,k=n/D;cam.position.set(e[0],-e[1],D);cam.near=n;cam.far=14000;cam.projectionMatrix.makePerspective((x0-e[0])*k,(x1-e[0])*k,(e[1]-y0)*k,(e[1]-y1)*k,n,14000);cam.projectionMatrixInverse.copy(cam.projectionMatrix).invert();cam.updateMatrixWorld()}
export function size(w,h,dpr){dprNow=Math.min(dpr,1.6)*ratio;R.setPixelRatio(dprNow);R.setSize(w,h,false);const W=Math.round(w*dprNow),H=Math.round(h*dprNow);main.setSize(W,H);main.samples=rt.samples=ratio<.8?0:4;main.dispose();rt.dispose()}
export function quality(q){ratio=q;AOon=q>=.75?1:0}
function shade(m,t,h){const u=m.uniforms;u.uH.value=h;u.uAs.value=t.width/t.height;u.uPx.value.set(1/t.width,1/t.height);u.uAO.value=AOon}
export function render(o){ // o: e, x0,y0,x1,y1, list, time, scope:{px,py,r,ax,ay,Z}
 uTime.value=o.time;moveTraffic(o.time);people(o.list,o.time);const pr=R.getPixelRatio();
 for(const p of smoke){const {x,z,w,i}=p.userData,t=(i/15+o.time*.012)%1;p.position.set(x+t*t*620*w+Math.sin(i*4+t*5)*40,-700+t*1500*w,z);p.scale.setScalar((170+t*760)*w);p.material.opacity=.62*Math.min(1,t*6)*(1-t);p.material.rotation=i+t*1.5}
 if(o.scope){const s=o.scope,n=Math.max(8,Math.round(2*s.r*pr));if(rt.width!=n)rt.setSize(n,n);const q=s.r/s.Z;view(o.e,s.ax-q,s.ay-q,s.ax+q,s.ay+q);R.setRenderTarget(rt);R.clear();R.render(scene,cam);shade(postS,rt,2*q)}
 view(o.e,o.x0,o.y0,o.x1,o.y1);R.setRenderTarget(main);R.clear();R.render(scene,cam);R.setRenderTarget(null);shade(post,main,o.y1-o.y0);
 dcam.left=0;dcam.right=o.w;dcam.top=0;dcam.bottom=-o.h;dcam.updateProjectionMatrix();quad.scale.set(o.w,o.h,1);quad.visible=true;disc.visible=false;R.clear();R.render(dscene,dcam);
 if(o.scope){const s=o.scope;quad.visible=false;disc.visible=true;disc.position.set(s.px,-s.py,0);disc.scale.set(s.r,s.r,1);R.clearDepth();R.render(dscene,dcam)}
 if(o.gun)drawGun(o.gun,o.w,o.h);
}
/* ---------- Yoldan geçenler: yerleri yalnızca zamana bağlıdır ---------- */
let cars=[];const models=new Map(),blobM=new T.MeshBasicMaterial({color:'#140a20',transparent:true,opacity:.3,depthWrite:false});
const mini={wins:[],sill:['#fff','#ccc'],wall:['#fff']};
const rot=(K,g,x,y,z,f,p)=>{K.parts.push([g.rotateX(Math.PI/2).translate(x,y,z).toNonIndexed(),f,p])};
const wheel=(K,x,z,r=14)=>{const s=z>0?1:-1;rot(K,new T.CylinderGeometry(r,r,9,26),x,r,z-s*2,'#17171a',9);rot(K,new T.CylinderGeometry(r*.64,r*.6,9.6,20),x,r,z-s*1.8,'#9a9da0',13);rot(K,new T.CylinderGeometry(r*.2,r*.2,10.4,10),x,r,z-s*1.8,'#2a2a2c',13);for(let i=0;i<5;i++){const a=i*1.2566;K.b(x+Math.cos(a)*r*.4-1.6,-r+Math.sin(a)*r*.4-1.6,3.2,3.2,z+s*3.4+(s<0?1:0),1,'#1a1a1c')}};
// yandan profil: tekerlek yuvaları oyuk gövde
const prof=(K,a,w,f,p,ar=[],b=3)=>{const s=new T.Shape();s.moveTo(a[0],-a[1]);for(let i=2;i<a.length;i+=2)s.lineTo(a[i],-a[i+1]);for(const [x,r,y] of ar){s.lineTo(x+r,-y);s.absarc(x,-y,r,0,Math.PI,false)}s.closePath();K.parts.push([new T.ExtrudeGeometry(s,{depth:w-2*b,bevelEnabled:true,bevelSize:b*.7,bevelThickness:b,bevelSegments:3,curveSegments:10}).translate(0,0,-w/2+b),f,p])};
const SHAPE={
 car(K,f,taxi){prof(K,[-68,-14,-70,-34,-62,-43,-40,-46,38,-45,66,-38,70,-28,69,-14],56,f,11,[[42,17,14],[-42,17,14]]);prof(K,[-50,-44,-30,-68,8,-69,36,-44],47,'#0a0c0f',12,[],2.5);prof(K,[-31,-66,-28,-70,6,-71,11,-67],45,f,11,[],2);
  [-1,1].forEach(s=>{const z=s*23.5;K.ln([-49,-45,z],[-30,-68,z],1.7,f);K.ln([36,-45,z],[9,-68,z],1.7,f);K.ln([-10,-45,z],[-11,-69,z],1.7,f);K.b(-12,-34,.8,20,s*28.3+.4,.8,'#111');K.b(-6,-38,7,1.6,s*28.6+.5,1,'#888',13);K.b(24,-50,6,5,s*28+3,6,f,11)});
  K.b(65,-34,5,7,26,13,'#fff3d8',5);K.b(65,-34,5,7,-13,13,'#fff3d8',5);K.b(-71,-37,3,6,26,14,'#c01820',5);K.b(-71,-37,3,6,-12,14,'#c01820',5);K.b(68,-26,3,8,12,24,'#15161a',13);K.b(-70,-17,140,4,28,56,'#1a1a1c');if(taxi)K.b(-14,-78,16,8,6,12,'#ffe9b0',5);[-42,42].forEach(x=>[27,-27].forEach(z=>wheel(K,x,z,13)))},
 bus(K,f){prof(K,[-121,-14,-121,-104,-116,-109,114,-109,121,-100,122,-14],64,f,11,[[76,20,16],[-72,20,16]],4);[1,-1].forEach(s=>{K.b(-112,-94,222,36,s*32+(s>0?.8:.2),1,'#0a0c0f',12);for(let i=0;i<8;i++)K.b(-114+i*31.5,-95,3,38,s*32+(s>0?1.6:.4),2,'#15161a',13);K.b(-119,-44,238,3,s*32+(s>0?1:.2),1.2,'#e6e2d8',11)});K.b(121,-98,2,46,28,56,'#0a0c0f',12);[26,-14].forEach(z=>K.b(121,-32,3,8,z,12,'#fff3d8',5));[26,-14].forEach(z=>K.b(-124,-40,3,8,z,10,'#c01820',5));K.b(-60,-115,60,7,18,36,'#55585a',13);[-72,76].forEach(x=>[30,-30].forEach(z=>wheel(K,x,z,16)))},
 jeep(K,f){ // zırhlı askerî araç
  prof(K,[-66,-20,-68,-50,-20,-54,30,-52,64,-46,67,-20],62,f,11,[[42,20,17],[-42,20,17]],3);prof(K,[-64,-50,-56,-78,16,-79,30,-52],54,f,11,[],3);[1,-1].forEach(s=>{[[-52,20],[-26,18],[-3,17]].forEach(([x,w])=>K.b(x,-73,w,16,s*27+(s>0?1.5:.5),2,'#0a0c0f',12));K.b(-66,-34,130,2,s*31+(s>0?1:.2),1.2,'#23241f')});K.b(24,-72,3,16,22,44,'#0a0c0f',12);K.b(66,-40,4,16,22,44,'#1c1d1a',13);[27,-17].forEach(z=>K.b(66,-38,4,8,z,9,'#fff3d8',5));K.cy(-20,-86,8,15,16,0,'#3a3b33',13);K.b(-10,-94,34,5,2.5,5,'#1a1b1c',13);K.b(-34,-96,18,14,2,3,f,11);K.b(-84,-46,14,28,14,28,'#17171a');[-42,42].forEach(x=>[29,-29].forEach(z=>wheel(K,x,z,17)))},
 camel(K){const c='#c08a4c';K.sp(0,-78,0,44,22,19,c);K.sp(0,-100,0,19,19,15,c);[[-28,11],[-22,-11],[24,11],[30,-11]].forEach(([x,z])=>K.cy(x,-70,70,5,4,z,'#a87440'));K.tu([[34,-80,0],[60,-84,0],[60,-124,0]],8,c,10);K.sp(72,-128,0,17,9,9,c);K.sp(0,-98,0,24,18,18,'#c2352f');K.b(-24,-92,48,6,21,42,'#e8b23a');K.sp(0,-134,0,13,20,11,'#f3ecdc');K.sp(0,-160,0,10,11,10,'#c98f62');K.sp(0,-168,0,12,8,12,'#fff')},
 boat(K){K.ex([-90,-30,90,-30,66,2,-66,2],26,52,'#8c5a3c',2);K.b(-94,-36,188,7,29,58,'#c98a58');K.b(-60,-44,40,8,18,36,'#6f4630');K.sp(-40,-70,0,14,26,12,'#3d5a8a');K.sp(-40,-104,0,11,12,11,'#efbb90');K.cy(-40,-122,12,0,24,0,'#d9bd7c');K.ln([-30,-76,16],[34,4,40],2.5,'#c9a067');K.b(20,-52,34,22,16,32,'#e8455a')},
 cow(K){K.sp(0,-58,0,44,24,21,'#f0e6d8');K.sp(12,-62,3,18,16,20,'#8a5a3c');[[-28,11],[-28,-11],[26,11],[26,-11]].forEach(([x,z])=>K.cy(x,-46,46,6,5,z,'#dccfbe'));K.sp(50,-76,0,17,13,12,'#f0e6d8');K.sp(64,-72,0,8,8,9,'#e8b3a0');[-1,1].forEach(s=>K.ln([48,-88,s*7],[54,-104,s*13],3,'#6b5a48',1))}};
const PEOPLE=[['#d8443f','#2b3a5a','#4a2c20'],['#2f8f8a','#4a3a30','#1f1a22'],['#f2b632','#3b4a6a','#7b4a2c'],['#7a5aa8','#2a2a38','#c98a3a'],['#eef0ea','#5a3f33','#2a1c1a'],['#e87a5a','#394a40','#d8d2c8']];
function walker(q){
 const [top,leg,hair]=q.map((f,i)=>i<2?new T.Color(f).lerp(C.set('#4a4a48'),.35).getStyle():f),skin=['#f0b48c','#c98f62','#8a5a3c'][PEOPLE.indexOf(q)%3],K=kit(mini);K.fr(0,-96,46,13,8,17,10,0,top);K.sp(0,-95,0,14,7,9,top);K.sp(0,-114,0,11,12.5,11,skin);K.sp(-2,-119,0,12,10,12,hair);K.sp(11,-113,0,3,2.500,2.500,skin);
 const G=new T.Group();G.add(new T.Mesh(merge(K.parts),wmat));G.limbs=[];const limb=(y,l,r,f,z,s)=>{const k=kit(mini);k.cy(0,0,l,r,r*.8,0,f);s?k.sp(0,l+2,0,5,5,5,skin):k.sp(4,l,0,9,5,6,'#2a2028');const m=new T.Mesh(merge(k.parts),wmat);m.position.set(0,y,z);G.add(m);G.limbs.push([m,s])};
 limb(52,49,6.5,leg,5,0);limb(52,49,6.5,leg,-5,0);limb(92,36,4.500,top,13,1);limb(92,36,4.500,top,-13,1);return G;
}
function thing(k,f){const key=k+f;if(!models.has(key)){const K=kit(mini);k=='taxi'?SHAPE.car(K,f,1):SHAPE[k](K,f);models.set(key,merge(K.parts))}return new T.Mesh(models.get(key),wmat)}
const FLEET=[
 [['car','#e8b23a'],['bus','#0b7f86'],['car','#e2333f'],['car','#f3ead8']],
 [['car','#d8443f'],['bus','#2f6b9a'],['jeep','#e8962e']],
 [['jeep','#7a8a4a'],['jeep','#c9a25a']],
 [['taxi','#f2b632'],['bus','#d8443f'],['car','#5b8fb0'],['taxi','#f2b632']],
 [['car','#3b5f9a'],['bus','#3f8a5a'],['car','#e2475a'],['car','#f4efe2']],
 [['camel',''],['jeep','#d9b06a'],['camel','']],
 [['car','#d8323a'],['car','#8fc0a8'],['bus','#e87a2c'],['car','#f4efe2']],
 [['cow',''],['cow','']],
 [['cow',''],['car','#f4efe2'],['bus','#e87a2c']],
 [['taxi','#f2b632'],['taxi','#f2b632'],['bus','#3b6fb0'],['car','#22283a'],['taxi','#f2b632']],
 [['boat',''],['boat',''],['boat','']]];
const HALF={car:[68,72],taxi:[68,76],bus:[122,108],jeep:[62,84],camel:[56,172],boat:[92,116],cow:[58,90],yaya:[15,126]},NAME={camel:'deve',boat:'kayık',cow:'inek',yaya:'yaya'},SPAN=3400;
function setTraffic(d){
 cars.forEach(c=>scene.remove(c.G));cars=[];const y=d.roadY||880,i=d.i??0,fl=FLEET[i]||FLEET[0],water=i==10;
 const add=(G,k,o)=>{const c={G,k,y,off:0,...o,metal:/car|taxi|bus|jeep/.test(k),n:NAME[k]||'araba',hw:HALF[k][0],h:HALF[k][1]},b=new T.Mesh(new T.CircleGeometry(1,24).rotateX(-Math.PI/2).scale(c.hw*1.1,1,k=='yaya'?12:34),blobM);b.position.y=3;if(k!='boat'){const w=new T.Group();w.add(G,b);c.G=w;c.in=G}else c.in=G;if(c.v<0)G.rotation.y=Math.PI;c.G.position.set(-9999,-y,c.z);scene.add(c.G);cars.push(c)};
 fl.forEach(([k,f],j)=>{const back=j%2,sl=/camel|cow|boat/.test(k)?.3:1;add(thing(k,f),k,{z:water?300+j*110:back?322:440,v:(back?-1:1)*(back?205:235)*sl,o:j*SPAN/fl.length+(j%2)*260})});
 if(!water)PEOPLE.forEach((q,j)=>add(walker(q),'yaya',{z:j%2?205:225,v:(j%2?-1:1)*(46+j*5),o:j*560+(j%3)*90}));
}
const tx=(c,t)=>{const p=((c.o+c.off+t*Math.abs(c.v))%SPAN+SPAN)%SPAN;return c.v>0?p-900:2500-p};
function moveTraffic(t){for(const c of cars){c.G.position.x=tx(c,t);if(c.run>0){const q=Math.min(.05,Math.max(0,t-c.rt));c.off+=q*170;c.run-=q}c.rt=t;
 if(c.in.limbs){const a=Math.sin(t*(c.run>0?17:6.5)+c.o)*(c.run>0?.9:.5);c.in.limbs.forEach(([m,s],i)=>m.rotation.z=(i%2?-1:1)*a*(s?-.8:1));c.in.position.y=Math.abs(a)*3}
 else if(c.k=='boat'){c.in.position.y=-c.y+Math.sin(t*1.4+c.o)*3;c.in.rotation.z=Math.sin(t*1.1+c.o)*.03}else if(!c.metal)c.in.rotation.z=Math.sin(t*4+c.o)*.025}}
export function traffic(ax,ay,e,t){for(const c of [...cars].sort((a,b)=>b.z-a.z)){const [x,y]=at(ax,ay,c.z,e);if(Math.abs(x-tx(c,t))<c.hw&&y<c.y&&y>c.y-c.h)return c}return null}
export const scare=(c,t)=>{c.run=2.5;c.rt=t};
// silah sesi: bütün yayalar koşar; calm: yeni düelloda yürümeye dönerler
export const panic=t=>cars.forEach(c=>{if(c.in.limbs){c.run=9;c.rt=t}});
export const walkers=t=>{moveTraffic(t);return cars.filter(c=>c.in.limbs).map(c=>tx(c,t))};
export const calm=()=>cars.forEach(c=>c.run=0);
/* ---------- Eldeki silah (dürbün kapalıyken) ---------- */
let gs,gc;const held=new Map();
function rifle(i,coat){
 const G=new T.Group(),put=(g,f,x=0,y=0,z=0,o)=>{const m=new T.Mesh(g,typeof f=='string'?std(f,o):f);m.position.set(x,y,z);G.add(m);return m},bx=(a,b,c,r=.004)=>rbox(a,b,c,Math.min(r,a*.3,b*.3)),cy=(a,b,l,s=24)=>new T.CylinderGeometry(a,b,l,s).rotateX(Math.PI/2),mt={metalness:.75,roughness:.36},pl={roughness:.72,metalness:.1},dk='#191a1c',g2='#2a2b2d';
 // z ileri doğru; namlu ucu z=1.3
 const rail=(z0,z1,y)=>{put(bx(.021,.008,z1-z0,.001),dk,0,y,(z0+z1)/2,mt);for(let z=z0+.008;z<z1;z+=.02)put(bx(.023,.007,.011,.001),dk,0,y+.006,z,mt)},slots=(z0,z1,w)=>{for(let z=z0;z<z1;z+=.075)[-1,1].forEach(s=>put(bx(.004,.016,.05,.001),'#050506',s*w,0,z))};
 if(i==0){const w='#4d4433';put(bx(.05,.062,.5,.012),w,0,-.028,.2,pl);put(bx(.046,.1,.3,.014),w,0,-.065,-.12,pl);put(bx(.05,.04,.36,.012),w,0,-.02,.58,pl);put(cy(.013,.016,.72),dk,0,.016,.84,mt);put(cy(.021,.021,.15),dk,0,.016,1.22,mt);for(let k=0;k<4;k++)put(bx(.044,.006,.012,.001),'#050506',0,.016,1.18+k*.025);put(cy(.022,.022,.34),g2,0,.014,.24,mt);put(cy(.007,.007,.07).rotateY(1.57),g2,.045,.012,.12,mt);put(new T.SphereGeometry(.013,14,10),dk,.085,.008,.12,mt);put(bx(.032,.07,.09),dk,0,-.085,.3,mt);rail(.08,.46,.038)}
 else if(i==1){put(bx(.046,.07,.34),g2,0,-.008,.12,pl);put(bx(.05,.052,.42,.012),dk,0,.006,.52,pl);slots(.36,.7,.026);put(cy(.011,.011,.4),dk,0,.006,.92,mt);put(cy(.019,.019,.2),dk,0,.006,1.2,mt);const q=put(bx(.028,.16,.062),dk,0,-.115,.27,mt);q.rotation.x=.16;const h=put(bx(.032,.1,.046,.01),dk,0,-.085,.02,pl);h.rotation.x=-.35;put(cy(.017,.017,.2),dk,0,0,-.12,mt);put(bx(.04,.1,.16,.012),dk,0,-.02,-.2,pl);rail(-.02,.72,.034);put(bx(.02,.02,.05),g2,.034,.02,.62,mt)}
 else if(i==2){const w='#5b5340';put(bx(.066,.09,.5,.012),w,0,-.014,.16,pl);put(bx(.05,.12,.12),dk,0,-.12,.26,mt);put(bx(.056,.05,.34,.01),dk,0,.006,.56,mt);slots(.44,.7,.029);put(cy(.019,.024,.6),dk,0,.012,.92,mt);for(let k=0;k<6;k++){const a=k*1.047;put(cy(.004,.004,.42,8),'#0c0c0e',Math.cos(a)*.021,.012+Math.sin(a)*.021,.9,mt)}put(bx(.074,.046,.1,.008),dk,0,.012,1.25,mt);[1.22,1.25,1.28].forEach(z=>put(bx(.078,.03,.012,.002),'#050506',0,.012,z));[-1,1].forEach(s=>{const m=put(cy(.007,.007,.3,10),dk,s*.06,-.1,.8,mt);m.rotation.set(1.2,0,s*.35)});rail(-.02,.7,.044)}
 else{put(bx(.05,.05,.95,.01),dk,0,-.016,.42,pl);put(bx(.046,.09,.24,.012),g2,0,-.05,-.1,pl);slots(.3,.7,.026);[-1,1].forEach(s=>{const c=new T.CatmullRomCurve3([[0,.004,.9],[s*.12,.004,.92],[s*.24,.004,.84],[s*.32,.004,.7]].map(a=>new T.Vector3(...a)));G.add(new T.Mesh(new T.TubeGeometry(c,20,.012,10),std(g2,mt)));const w=put(new T.CylinderGeometry(.032,.032,.014,24),dk,s*.32,.004,.7,mt);w.rotation.x=0;G.add(new T.Mesh(new T.TubeGeometry(new T.LineCurve3(new T.Vector3(s*.31,.006,.68),new T.Vector3(0,.014,.34)),2,.0028,6),std('#b9b39a')))});put(cy(.006,.006,.86,10),'#26282a',0,.02,.82,mt);put(new T.ConeGeometry(.012,.05,12).rotateX(Math.PI/2),'#8d9194',0,.02,1.27,mt);[0,2.1,4.2].forEach(a=>{const q=put(bx(.002,.02,.07,.0005),'#b0302a',Math.cos(a)*.012,.02+Math.sin(a)*.012,.45);q.rotation.z=a+1.57});const h=put(bx(.032,.1,.046,.01),dk,0,-.085,.06,pl);h.rotation.x=-.35;rail(-.04,.3,.014)}
 // refleks nişangâh ve namlu ucundaki kırmızı ışık
 const y=i==3?.03:i==2?.055:.046;put(bx(.03,.018,.07),dk,0,y+.006,.24,mt);const f=put(new T.TorusGeometry(.021,.0035,10,32),dk,0,y+.036,.25,mt);put(new T.CircleGeometry(.0195,24),'#6fa8b8',0,y+.036,.25,{transparent:true,opacity:.14,side:T.DoubleSide,roughness:.05,metalness:.5});put(new T.SphereGeometry(.0055,10,8),'#ff2020',0,i==3?.036:.036,1.27,{emissive:'#ff1010',emissiveIntensity:3});
 // kollar, eldivenler, parmaklar
 const cl=std('#ffffff',{map:camo(coat),roughness:.95}),gl={roughness:.85},arm=(a,b)=>{put(limb(b,a,.066,.04),cl);const d=new T.Vector3(...a).sub(new T.Vector3(...b)).normalize(),w=new T.Vector3(...a);put(limb(w.clone().addScaledVector(d,-.03).toArray(),w.clone().addScaledVector(d,.012).toArray(),.043,.036),'#1b1b19',gl)};
 const fz=i==1?.56:.5;arm([-.012,-.085,fz-.03],[.2,-.4,.08]);put(new T.SphereGeometry(.036,18,14).scale(1,.72,1.35),'#23231f',0,-.062,fz,gl);for(let k=0;k<4;k++){const z=fz-.036+k*.024;put(limb([-.026,-.052,z],[-.036,-.012,z+.004],.0105,.0095),'#23231f',gl);put(limb([-.036,-.012,z+.004],[-.022,.014,z+.004],.0095,.008),'#2d2c27',gl)}put(limb([.028,-.05,fz-.02],[.036,0,fz+.01],.012,.009),'#23231f',gl);
 arm([.012,-.12,-.01],[-.1,-.42,-.4]);put(new T.SphereGeometry(.036,18,14).scale(.9,1.2,1),'#23231f',.004,-.095,.02,gl);for(let k=0;k<3;k++)put(limb([.028,-.075-k*.021,.03],[-.016,-.078-k*.021,.056],.0105,.009),'#2d2c27',gl);
 return G;
}
function drawGun(o,w,h){
 if(!gs){gs=new T.Scene();gs.add(new T.HemisphereLight('#dfe6ee','#4a443c',.5));const l=new T.DirectionalLight('#ffe6c4',3);l.position.set(2.5,3,1);gs.add(l);gc=new T.PerspectiveCamera(50,1,.02,20)}
 gs.environment=scene.environment;gs.environmentIntensity=.8;const key=o.i+o.coat+o.hand;if(!held.has(key)){const g=rifle(o.i,o.coat,o.hand);held.set(key,g);gs.add(g)}held.forEach((g,k)=>g.visible=k==key);
 const G=held.get(key);gc.aspect=w/h;gc.updateProjectionMatrix();gc.updateMatrixWorld();const t=Math.tan(Math.PI*25/180),nx=(o.px/w*2-1)*t*gc.aspect,ny=(1-o.py/h*2)*t;
 // silah nişan noktasının biraz altından, namlusu noktaya bakacak şekilde durur
 const k=Math.min(1,gc.aspect*.9);G.position.set(nx*.42+.13*k,ny*.42-.27-o.low*.9-o.rel*.12,-.55+o.rec*.09);G.scale.setScalar(.8);const q=1.6;G.lookAt(nx*q,(ny-.022)*q+o.rec*.12-o.rel*.5,-q);
 R.clearDepth();R.render(gs,gc);
}
const ray=new T.Raycaster();
export function hit(ax,ay,e){const o=V(e[0],e[1],D),d=V(ax,ay,0).sub(o).normalize();ray.set(o,d);const h=ray.intersectObject(world)[0];return h&&h.point.z>-1400?h:null}
export function mark(h){const m=new T.Mesh(holeG,holeM),n=h.face.normal.clone();if(n.dot(ray.ray.direction)>0)n.negate();m.position.copy(h.point).addScaledVector(n,.6);m.quaternion.setFromUnitVectors(new T.Vector3(0,0,1),n);scene.add(m);holes.push(m);if(holes.length>40)scene.remove(holes.shift());return [h.point.x,-h.point.y,h.point.z]}
export const clearHoles=()=>{holes.forEach(h=>scene.remove(h));holes=[]};
/* ---------- Portre ---------- */
const faces=new Map();let fs;
export function face(k,v){
 const key=v.coat+v.hat+v.hc+k.width+'x'+k.height;
 if(!faces.has(key)){if(!fs){fs=new T.Scene();fs.add(new T.HemisphereLight('#c9d6e2','#3a342e',1.3));const l=new T.DirectionalLight('#ffe9cc',3.4);l.position.set(90,80,90);const l2=new T.DirectionalLight('#7fa6c8',1.6);l2.position.set(-90,40,-30);fs.add(l,l2)}
  const b=body(v);b.plane.constant=500;b.flag.visible=false;b.G.rotation.y=-.22;fs.add(b.G);const tall=k.height>k.width*1.1,hh=tall?47:33,cy=tall?46:64,c=new T.OrthographicCamera(-hh*k.width/k.height,hh*k.width/k.height,hh,-hh,-200,400);c.position.set(0,cy,100);c.updateMatrixWorld();
  const r=new T.WebGLRenderTarget(k.width,k.height,{samples:4});r.texture.colorSpace=T.SRGBColorSpace;const px=new Uint8Array(k.width*k.height*4);const old=R.getClearAlpha();R.setClearAlpha(0);R.setRenderTarget(r);R.clear();R.render(fs,c);R.readRenderTargetPixels(r,0,0,k.width,k.height,px);R.setRenderTarget(null);R.setClearAlpha(old);r.dispose();fs.remove(b.G);
  const im=new ImageData(k.width,k.height);for(let y=0;y<k.height;y++)im.data.set(px.subarray((k.height-1-y)*k.width*4,(k.height-y)*k.width*4),y*k.width*4);faces.set(key,im)}
 k.getContext('2d').putImageData(faces.get(key),0,0);
}
export const stats=()=>({tris:R.info.render.triangles,verts:world.geometry.attributes.position.count});
export const debug={T,get world(){return world}};
