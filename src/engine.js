// Camdaki Keklik: 3D dünya. Birimler harita birimi (1600x1000), y aşağı doğru, z bize doğru artar.
import * as T from 'three';
import {MODELS} from './maps.js';
export const D=1900; // göz ile z=0 düzlemi arası
let R,scene,world,rt,disc,dscene,dcam,uTime={value:0},sun,hemi,spots,cur=-1,data,ratio=1,holes=[],glow,clouds,holeG,holeM;
const C=new T.Color(),V=(x,y,z)=>new T.Vector3(x,-y,z);

/* ---------- Model kurucu: her parça tek ağda birleşir ---------- */
export function kit(d){
 const parts=[],todo=new Set(d.wins),K={d,parts,cloud:[]};
 const add=(g,f,p=0)=>{if(g.index)g=g.toNonIndexed();parts.push([g,f,p]);return g};
 K.b=(x,y,w,h,z,dp,f,p)=>add(new T.BoxGeometry(w,h,dp).translate(x+w/2,-y-h/2,z-dp/2),f,p);
 K.cy=(x,y,h,r1,r2,z,f,p,seg=28,rot=0)=>add(new T.CylinderGeometry(r1,r2,h,seg).rotateY(rot).translate(x,-y-h/2,z),f,p);
 // dört köşeli kesik piramit: üst ve alt yarı genişlik/derinlik ayrı
 K.fr=(x,y,h,w1,d1,w2,d2,z,f,p)=>{const g=new T.BoxGeometry(2,h,2).toNonIndexed(),a=g.attributes.position;for(let i=0;i<a.count;i++){const t=a.getY(i)>0;a.setX(i,a.getX(i)*(t?w1:w2));a.setZ(i,a.getZ(i)*(t?d1:d2))}g.computeVertexNormals();return add(g.translate(x,-y-h/2,z),f,p)};
 K.sp=(x,y,z,a,b,c,f,p)=>add(new T.SphereGeometry(1,...(Math.max(a,b)<14?[9,6]:Math.max(a,b)<40?[14,10]:[22,14])).scale(a,b,c).translate(x,-y,z),f,p);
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
 K.cypress=(x,y,z,h)=>K.sp(x,y-h/2,z,h*.15,h*.55,h*.15,'#2f7049',8);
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
 K.road=(y,f,line)=>{d.roadY=y;K.b(-6000,y-2,13600,6,500,250,f,line?0:7);if(line){for(let x=-1500;x<3200;x+=130)K.b(x,y-3,70,3,379,8,line);[497,258].forEach(z=>K.b(-6000,y-7,13600,8,z+6,9,'#d8d2c4'))}};
 K.left=()=>[...todo];
 return K;
}
function merge(parts){
 let n=0;for(const [g] of parts)n+=g.attributes.position.count;
 const P=new Float32Array(n*3),N=new Float32Array(n*3),L=new Float32Array(n*3),Q=new Float32Array(n);let o=0;
 for(const [g,f,p] of parts){const c=g.attributes.position.count;P.set(g.attributes.position.array,o*3);N.set(g.attributes.normal.array,o*3);C.set(f);for(let i=0;i<c;i++){L[(o+i)*3]=C.r;L[(o+i)*3+1]=C.g;L[(o+i)*3+2]=C.b}Q.fill(p||0,o,o+c);o+=c;g.dispose()}
 const g=new T.BufferGeometry();[['position',P,3],['normal',N,3],['color',L,3],['pat',Q,1]].forEach(([k,a,s])=>g.setAttribute(k,new T.BufferAttribute(a,s)));return g;
}
/* ---------- Yüzey dokuları: tuğla, kiremit, su, camlar… hepsi hesaplanır ---------- */
const mat=()=>{const m=new T.MeshLambertMaterial({vertexColors:true,side:T.DoubleSide});m.onBeforeCompile=s=>{s.uniforms.uT=uTime;
 s.vertexShader='attribute float pat;varying float vP;varying vec3 vW;varying vec3 vNo;\n'+s.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\nvP=pat;vW=position;vNo=normal;');
 s.fragmentShader='uniform float uT;varying float vP;varying vec3 vW;varying vec3 vNo;float hh(vec2 p){return fract(sin(dot(p,vec2(12.99,78.23)))*43758.5);}float nn(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(hh(i),hh(i+vec2(1,0)),f.x),mix(hh(i+vec2(0,1)),hh(i+1.),f.x),f.y);}float ln(float v,float w){float a=fwidth(v);float d=min(fract(v),1.-fract(v));return (1.-smoothstep(w,w+a*1.5,d))*clamp(1.-a*2.2,0.,1.);}\n'+s.fragmentShader.replace('#include <color_fragment>',`#include <color_fragment>
 vec3 an=abs(vNo);vec2 q=an.y>.8?vW.xz:an.x>.7?vW.zy:vW.xy;float P=floor(vP+.5);vec3 em=vec3(0);
 float gr=nn(q*.02)*.6+nn(q*.11)*.4;diffuseColor.rgb*=.9+.2*gr;
 if(P==1.){float r=floor(q.y/20.);vec2 u=vec2(q.x/44.+mod(r,2.)*.5,q.y/20.);float l=max(ln(u.x,.025),ln(u.y,.05));diffuseColor.rgb*=.88+.24*hh(floor(u)+.5);diffuseColor.rgb*=1.-.38*l;}
 else if(P==2.){float l=ln(q.x/13.,.08);float r=an.y>.05?ln(vW.y/11.,.08):0.;diffuseColor.rgb*=1.-.3*max(l,r);}
 else if(P==3.){float d=smoothstep(200.,-5200.,vW.z);vec2 u=vec2(vW.x*.012,vW.z*.03);float w=nn(u+uT*vec2(.25,.5))+.5*nn(u*2.3-uT*vec2(.4,.3));diffuseColor.rgb*=.72+.42*w;em=vec3(.75,.9,.92)*smoothstep(1.02,1.2,w)*.55;diffuseColor.rgb=mix(diffuseColor.rgb,diffuseColor.rgb*1.35+.05,d);}
 else if(P==4.){float l=max(ln(q.x/90.,.012),ln(q.y/90.,.012));diffuseColor.rgb*=1.-.3*l;}
 else if(P==5.){em=diffuseColor.rgb*.75;}
 else if(P==6.&&an.y<.5){vec2 u=q/vec2(26.,34.);vec2 f=fract(u);float a=step(.25,f.x)*step(f.x,.75)*step(.25,f.y)*step(f.y,.75);diffuseColor.rgb*=1.-.22*a;}
 else if(P==7.){vec2 u=q/vec2(1.,3.);diffuseColor.rgb*=.8+.4*nn(q*vec2(.12,.05));}
 else if(P==8.){diffuseColor.rgb*=.74+.5*nn(q*.05)*.6+.25*nn(q*.21);}
 else if(P==9.){em=diffuseColor.rgb*.25;}`).replace('#include <emissivemap_fragment>','#include <emissivemap_fragment>\ntotalEmissiveRadiance+=em;')};return m};

/* ---------- Karakterler ---------- */
const std=(f,o={})=>new T.MeshStandardMaterial({color:f,roughness:.75,...o});
function body(v,wood){
 const G=new T.Group(),plane=new T.Plane(new T.Vector3(0,1,0),0),ms=[],m=(f,o)=>{const q=std(f,{clippingPlanes:[plane],...o});ms.push(q);return q};
 const put=(g,f,x=0,y=0,z=0,o,par=G)=>{const q=new T.Mesh(g,typeof f=='string'?m(f,o):f);q.position.set(x,y,z);par.add(q);return q};
 const sp=(r,...a)=>new T.SphereGeometry(r,24,16,...a),cy=(a,b,h,s=24)=>new T.CylinderGeometry(a,b,h,s),bx=(a,b,c)=>new T.BoxGeometry(a,b,c);
 const skin=wood?'#d39a5c':v.skin||'#f0b48c',coat=wood?'#a86c3c':v.coat;
 put(new T.LatheGeometry([[0,47],[9,47],[17,44],[22,38],[24,29],[25,10],[27,-40],[27,-110]].reverse().map(a=>new T.Vector2(...a)),28).scale(1,1,.62),coat);
 if(!wood){put(bx(.8,60,1),'#2c1433',0,2,15.6);[30,16,2].forEach(y=>put(sp(1.9),'#ffcf5a',4,y,15.5));[-1,1].forEach(s=>{const a=put(new T.CapsuleGeometry(6.5,20,6,12),coat,s*19,29,9);a.rotation.set(-1.05,0,s*-.45)})}
 if(!wood){const t=put(new T.TorusGeometry(10,4.2,10,24),v.scarf||'#fff0dc',0,46.5,0);t.rotation.x=Math.PI/2}
 const H=new T.Group();H.position.y=61;G.add(H);const h=(g,f,x,y,z,o)=>put(g,f,x,y,z,o,H);
 v.robot&&!wood?h(bx(25,25,23),skin,0,0,0,{metalness:.5,roughness:.35}):h(sp(13),skin);
 if(!v.robot&&!v.fox)h(sp(2.6),skin,0,-1.5,13);
 const eye='#2c1433';let mouth;
 if(wood){[-5,5].forEach(x=>[.8,-.8].forEach(r=>{h(bx(7,1.5,1.5),eye,x,1,12.4).rotation.z=r}));h(bx(10,1.5,1.5),eye,0,-6,11.8)}
 else{const e=h(sp(2),eye,-5,1.5,11.6);h(bx(7,1.7,1.7),v.hair||v.beard||eye,-5.5,5.5,11.6).rotation.z=-.25;mouth=h(bx(8,1.6,1.5),eye,0,-7.5,11.3)}
 if(!wood&&v.hair)h(sp(15,0,7,0,2).scale(1.05,1.25,.95),v.hair,0,-3,-4);
 if(!wood&&v.beard){h(sp(12.5,0,7,1.55,1.6).scale(1.08,1.25,1.08),v.beard,0,-1,.6);h(bx(13,3,2.5),v.beard,0,-4.5,12)}
 if(!wood&&v.fox){h(sp(6).scale(1,.75,1.5),'#fff0dc',0,-4.5,11);h(sp(2),eye,0,-2.5,19.5)}
 // şapkalar
 const hat=new T.Group();H.add(hat);const t=(g,f,x,y,z,o)=>put(g,f,x,y,z,o,hat),hc=wood?'#7d4a2c':v.hc,k=v.hat;
 if(k=='bere'){t(sp(14.2,0,7,0,1.6),hc,0,3,0);const r=t(new T.TorusGeometry(13.4,2.8,8,28),hc,0,4,0);r.rotation.x=1.57;t(sp(4.5),wood?hc:'#fff0dc',0,19,0)}
 else if(k=='fotr'){t(cy(22,23,2,36),hc,0,6.5,0);t(cy(10.5,13,17),hc,0,15,0);t(cy(13.3,13.5,4.500),wood?'#5f3820':'#e2333f',0,9.5,0)}
 else if(k=='kask'){t(sp(16.5,0,7,0,1.6),hc,0,2,0,{metalness:.4,roughness:.4});t(cy(19,20,2.5,32),hc,0,3,0)}
 else if(k=='bant'){t(cy(13.6,13.6,6),hc,0,6,0);t(bx(12,4,2),hc,-16,3,-4).rotation.z=.6}
 else if(k=='kaptan'){t(cy(18,14,10),hc,0,13,0);t(cy(14,14,5),'#24405e',0,7,0);t(cy(13,13,1.6),'#17243a',0,5,6);t(sp(2.8),'#ffcf5a',0,12.5,15)}
 else if(k=='kovboy'){const q=t(cy(27,27,2,36).scale(1,1,.72),hc,0,6.5,0),a=q.geometry.attributes.position;for(let i=0;i<a.count;i++)a.setY(i,a.getY(i)+(a.getX(i)/27)**2*8);q.geometry.computeVertexNormals();t(cy(10,13.5,18),hc,0,15,0);t(cy(13.7,13.8,3.5),'#e2333f',0,9,0)}
 else if(k=='anten'){t(cy(1.3,1.3,12,8),'#5d737d',0,18,0);t(sp(4),hc,0,26,0,{emissive:hc,emissiveIntensity:.6});[-14,14].forEach(x=>t(cy(4,4,4).rotateZ(1.57),'#5d737d',x,0,0))}
 else if(k=='tilki')[-9,9].forEach(x=>{t(new T.ConeGeometry(6.5,17,12),hc,x,17,-1).rotation.z=-x*.03;t(new T.ConeGeometry(3.6,10,10),'#3a2d4d',x,15.5,3)});
 else if(k=='kukul')t(sp(17,0,7,0,2.1),hc,0,1,-4.5);
 else if(k=='tac'){t(cy(14,13,7),hc,0,9,0,{metalness:.7,roughness:.25});for(let i=0;i<8;i++)t(new T.ConeGeometry(4,11,4),hc,Math.cos(i*.785)*12,17,Math.sin(i*.785)*12,{metalness:.7,roughness:.25})}
 // tüfek: namlu bize bakar
 const gun=new T.Group(),flag=new T.Group();G.add(gun,flag);const u=(g,f,x,y,z,o)=>put(g,f,x,y,z,o,gun);
 if(!wood){const dk='#2a1f38',mt={metalness:.6,roughness:.3},z=(a,b,l,s)=>cy(a,b,l,s).rotateX(1.57);u(bx(9,10,26),'#8c4a3c',4,42,14);u(z(2.6,2.6,34,14),dk,4,43,34,mt);u(z(3.6,3.6,6,14),dk,4,43,50,mt);u(z(5.5,5,22,20),'#4d3a55',5,60,23,mt);u(z(7.6,6,8,24),'#4d3a55',5,60,34,mt);u(z(6,6,.8,24),'#9fe6e6',5,60,38.2,{emissive:'#4fc0c8',emissiveIntensity:.7});u(bx(3,9,8),dk,5,52,20);const hd=v.hand||skin;u(sp(5),hd,-6,39,20);u(sp(5),hd,13,38,17)}
 const fl=(g,f,x,y,z,r)=>{const q=put(g,f,x,y,z,{side:T.DoubleSide},flag);return q};fl(cy(1.6,1.6,64,8),'#8c4a3c',20,54,12);const fg=new T.PlaneGeometry(28,20,10,1),fa=fg.attributes.position;for(let i=0;i<fa.count;i++)fa.setZ(i,Math.sin(fa.getX(i)*.3)*3);fg.computeVertexNormals();fl(fg,'#ffffff',35,76,12);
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
export function init(cv){
 R=new T.WebGLRenderer({canvas:cv,antialias:true,powerPreference:'high-performance'});R.toneMapping=T.NeutralToneMapping;R.toneMappingExposure=1.06;R.localClippingEnabled=true;R.shadowMap.enabled=true;R.shadowMap.type=T.PCFSoftShadowMap;R.shadowMap.autoUpdate=false;R.autoClear=false;
 scene=new T.Scene();hemi=new T.HemisphereLight('#fff','#a08a90',1.75);sun=new T.DirectionalLight('#fff',2.5);sun.castShadow=true;const s=sun.shadow;s.mapSize.set(2048,2048);Object.assign(s.camera,{left:-1150,right:1150,top:800,bottom:-700,near:100,far:5200});s.bias=-.0006;s.normalBias=2.5;sun.target.position.set(800,-500,-150);scene.add(hemi,sun,sun.target);
 rt=new T.WebGLRenderTarget(8,8,{samples:4,type:T.HalfFloatType});dscene=new T.Scene();dcam=new T.OrthographicCamera(0,1,1,0,-1,1);disc=new T.Mesh(new T.CircleGeometry(1,72),new T.MeshBasicMaterial({map:rt.texture,toneMapped:true}));dscene.add(disc);
 const k=document.createElement('canvas');k.width=k.height=128;const c=k.getContext('2d'),q=c.createRadialGradient(64,64,0,64,64,64);q.addColorStop(0,'rgba(255,250,225,1)');q.addColorStop(.18,'rgba(255,246,214,1)');q.addColorStop(.21,'rgba(255,236,180,.5)');q.addColorStop(1,'rgba(255,226,170,0)');c.fillStyle=q;c.fillRect(0,0,128,128);const gt=new T.CanvasTexture(k);gt.colorSpace=T.SRGBColorSpace;glow=new T.Sprite(new T.SpriteMaterial({map:gt,fog:false,depthWrite:false}));scene.add(glow);
 holeG=new T.CircleGeometry(4,12);holeM=new T.MeshBasicMaterial({color:'#1c0f22',polygonOffset:true,polygonOffsetFactor:-4,polygonOffsetUnits:-4});
}
const wmat=mat();
export function build(i,d){const K=kit(d);MODELS[i](K);K.left().forEach(o=>K.bay(o,o.bz??0,d.sill[1]));return K}
export function set(i,d){
 if(cur==i)return;cur=i;data=d;const K=build(i,d);
 if(world){scene.remove(world,clouds);world.geometry.dispose();clouds.geometry.dispose()}
 world=new T.Mesh(merge(K.parts),wmat);world.castShadow=world.receiveShadow=true;world.frustumCulled=false;scene.add(world);
 clouds=new T.Mesh(merge(K.cloud.map(g=>[g.toNonIndexed(),d.cloud||'#ffffff',0])),new T.MeshLambertMaterial({color:d.cloud||'#ffffff',fog:false,emissive:d.cloud||'#ffffff',emissiveIntensity:.28}));scene.add(clouds);
 const k=document.createElement('canvas');k.width=4;k.height=256;const c=k.getContext('2d'),q=c.createLinearGradient(0,0,0,256);d.grad.forEach((f,j)=>q.addColorStop(j/(d.grad.length-1)*.68,f));c.fillStyle=q;c.fillRect(0,0,4,256);scene.background?.dispose?.();const bt=new T.CanvasTexture(k);bt.colorSpace=T.SRGBColorSpace;scene.background=bt;
 const last=d.grad[d.grad.length-1];scene.fog=new T.Fog(last,2600,d.fog||9500);const [sx,sy]=d.sun;glow.position.set(800+(sx-800)*2.9,-(360+(sy-360)*2.9),-3700);glow.scale.setScalar(d.sunR||1050);glow.material.color.set(d.sunC||'#ffffff');
 sun.color.set(d.lightC||'#fff1d8');hemi.color.set(d.grad[0]).lerp(C.set('#ffffff'),.72);hemi.groundColor.set(d.wall[0]).lerp(C.set('#ffffff'),.25);sun.position.set(800+(d.lx||900),1150,1750);
 setTraffic(d);holes.forEach(h=>scene.remove(h));holes=[];R.shadowMap.needsUpdate=true;
}
export const eye=(ax,ay)=>{ax=Math.max(0,Math.min(1600,ax));ay=Math.max(0,Math.min(1000,ay));return [800+(ax-800)*.3,360+(ay-500)*.16]};
// z=0 düzlemindeki nişan noktasının z derinliğindeki karşılığı ve tersi
export const at=(ax,ay,z,e)=>[e[0]+(ax-e[0])*(D-z)/D,e[1]+(ay-e[1])*(D-z)/D];
export const proj=(x,y,z,e)=>[e[0]+(x-e[0])*D/(D-z),e[1]+(y-e[1])*D/(D-z)];
const cam=new T.PerspectiveCamera();cam.matrixAutoUpdate=true;
function view(e,x0,y0,x1,y1){const n=300,k=n/D;cam.position.set(e[0],-e[1],D);cam.near=n;cam.far=14000;cam.projectionMatrix.makePerspective((x0-e[0])*k,(x1-e[0])*k,(e[1]-y0)*k,(e[1]-y1)*k,n,14000);cam.projectionMatrixInverse.copy(cam.projectionMatrix).invert();cam.updateMatrixWorld()}
export function size(w,h,dpr){R.setPixelRatio(Math.min(dpr,2)*ratio);R.setSize(w,h,false)}
export function quality(q){ratio=q}
export function render(o){ // o: e, x0,y0,x1,y1, list, time, scope:{px,py,r,ax,ay,Z}
 uTime.value=o.time;moveTraffic(o.time);people(o.list,o.time);clouds.position.x=Math.sin(o.time*.02)*160;const pr=R.getPixelRatio();
 if(o.scope){const s=o.scope,n=Math.max(8,Math.round(2*s.r*pr));if(rt.width!=n)rt.setSize(n,n);const q=s.r/s.Z;view(o.e,s.ax-q,s.ay-q,s.ax+q,s.ay+q);R.setRenderTarget(rt);R.clear();R.render(scene,cam);R.setRenderTarget(null)}
 view(o.e,o.x0,o.y0,o.x1,o.y1);R.clear();R.render(scene,cam);
 if(o.scope){const s=o.scope;dcam.left=0;dcam.right=o.w;dcam.top=0;dcam.bottom=-o.h;dcam.updateProjectionMatrix();disc.position.set(s.px,-s.py,0);disc.scale.set(s.r,s.r,1);R.clearDepth();R.render(dscene,dcam)}
 if(o.gun)drawGun(o.gun,o.w,o.h);
}
/* ---------- Yoldan geçenler: yerleri yalnızca zamana bağlıdır ---------- */
let cars=[];const models=new Map(),blobM=new T.MeshBasicMaterial({color:'#140a20',transparent:true,opacity:.3,depthWrite:false});
const mini={wins:[],sill:['#fff','#ccc'],wall:['#fff']};
const wheel=(K,x,z,r=14)=>{K.sp(x,-r,z,r,r,6,'#1f1f2a');K.sp(x,-r,z+(z>0?3:-3),r*.5,r*.5,5,'#cfd4da')};
const SHAPE={
 car(K,f,taxi){K.b(-66,-42,132,28,30,60,f);K.fr(0,-66,25,30,24,46,28,0,'#24344e');K.b(-31,-69,62,5,25,50,f);[-1,1].forEach(s=>{K.b(s*8-2,-66,4,25,28,56,f)});K.b(60,-38,8,9,26,12,'#fff3c0',5);K.b(60,-38,8,9,-14,12,'#fff3c0',5);K.b(-68,-38,6,9,26,52,'#d8323a');if(taxi)K.b(-12,-78,24,9,7,14,'#fff5d6',5);[-40,40].forEach(x=>[29,-29].forEach(z=>wheel(K,x,z)))},
 bus(K,f){K.b(-120,-104,240,92,34,68,f);K.b(-122,-108,244,7,36,72,'#f7efe0');K.b(-112,-92,200,36,36,72,'#24344e');for(let i=0;i<6;i++)K.b(-114+i*36,-93,5,38,37,74,f);K.b(114,-94,8,50,30,60,'#24344e');K.b(-121,-44,242,6,36,72,'#f7efe0');[24,-14].forEach(z=>K.b(117,-34,6,10,z,12,'#fff3c0',5));[-72,72].forEach(x=>[33,-33].forEach(z=>wheel(K,x,z,17)))},
 jeep(K,f){K.b(-58,-46,116,28,28,56,f);K.b(20,-74,5,30,26,52,'#4a4238');K.b(-54,-82,78,6,28,56,'#efe2c0');[-52,18].forEach(x=>[26,-22].forEach(z=>K.b(x,-80,4,38,z,4,'#4a4238')));K.b(-70,-52,12,26,14,28,'#2a2a30');K.sp(-4,-58,0,11,12,11,'#efbb90');[-36,36].forEach(x=>[28,-28].forEach(z=>wheel(K,x,z,17)))},
 camel(K){const c='#c08a4c';K.sp(0,-78,0,44,22,19,c);K.sp(0,-100,0,19,19,15,c);[[-28,11],[-22,-11],[24,11],[30,-11]].forEach(([x,z])=>K.cy(x,-70,70,5,4,z,'#a87440'));K.tu([[34,-80,0],[60,-84,0],[60,-124,0]],8,c,10);K.sp(72,-128,0,17,9,9,c);K.sp(0,-98,0,24,18,18,'#c2352f');K.b(-24,-92,48,6,21,42,'#e8b23a');K.sp(0,-134,0,13,20,11,'#f3ecdc');K.sp(0,-160,0,10,11,10,'#c98f62');K.sp(0,-168,0,12,8,12,'#fff')},
 boat(K){K.ex([-90,-30,90,-30,66,2,-66,2],26,52,'#8c5a3c',2);K.b(-94,-36,188,7,29,58,'#c98a58');K.b(-60,-44,40,8,18,36,'#6f4630');K.sp(-40,-70,0,14,26,12,'#3d5a8a');K.sp(-40,-104,0,11,12,11,'#efbb90');K.cy(-40,-122,12,0,24,0,'#d9bd7c');K.ln([-30,-76,16],[34,4,40],2.5,'#c9a067');K.b(20,-52,34,22,16,32,'#e8455a')},
 cow(K){K.sp(0,-58,0,44,24,21,'#f0e6d8');K.sp(12,-62,3,18,16,20,'#8a5a3c');[[-28,11],[-28,-11],[26,11],[26,-11]].forEach(([x,z])=>K.cy(x,-46,46,6,5,z,'#dccfbe'));K.sp(50,-76,0,17,13,12,'#f0e6d8');K.sp(64,-72,0,8,8,9,'#e8b3a0');[-1,1].forEach(s=>K.ln([48,-88,s*7],[54,-104,s*13],3,'#6b5a48',1))}};
const PEOPLE=[['#d8443f','#2b3a5a','#4a2c20'],['#2f8f8a','#4a3a30','#1f1a22'],['#f2b632','#3b4a6a','#7b4a2c'],['#7a5aa8','#2a2a38','#c98a3a'],['#eef0ea','#5a3f33','#2a1c1a'],['#e87a5a','#394a40','#d8d2c8']];
function walker(q){
 const [top,leg,hair]=q,skin=['#f0b48c','#c98f62','#8a5a3c'][PEOPLE.indexOf(q)%3],K=kit(mini);K.fr(0,-96,46,13,8,17,10,0,top);K.sp(0,-95,0,14,7,9,top);K.sp(0,-114,0,11,12.5,11,skin);K.sp(-2,-119,0,12,10,12,hair);K.sp(11,-113,0,3,2.500,2.500,skin);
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
function rifle(i,coat,hand){
 const G=new T.Group(),put=(g,f,x,y,z,o)=>{const m=new T.Mesh(g,std(f,o));m.position.set(x,y,z);G.add(m);return m},bx=(a,b,c)=>new T.BoxGeometry(a,b,c),cy=(a,b,l,s=20)=>new T.CylinderGeometry(a,b,l,s).rotateX(Math.PI/2),mt={metalness:.65,roughness:.32},dk='#2c2438';
 // z ileri doğru; namlu ucu z=1.3
 if(i==0){put(bx(.05,.075,.5),'#8c4a3c',0,-.035,.2);put(bx(.045,.1,.3),'#8c4a3c',0,-.07,-.12);put(bx(.04,.045,.4),'#a35a48',0,-.03,.6);put(cy(.014,.017,.95),dk,0,.012,.83,mt);put(bx(.05,.05,.3),dk,0,.01,.2,mt);put(cy(.009,.009,.09),dk,.05,.01,.16,mt).rotation.y=1.57}
 else if(i==1){put(bx(.062,.09,.62),'#0b7f86',0,-.01,.22);put(bx(.045,.13,.12),dk,0,-.11,.32,mt);put(bx(.04,.1,.06),dk,0,-.09,.05,mt);put(cy(.022,.022,.4),'#3c3350',0,.005,.72,mt);put(cy(.013,.013,.4),dk,0,.005,1.08,mt);for(let k=0;k<5;k++)put(cy(.027,.027,.02),'#0b7f86',0,.005,.6+k*.07)}
 else if(i==2){put(bx(.085,.11,.62),'#a3242f',0,-.02,.18);put(bx(.06,.14,.14),dk,0,-.13,.26,mt);put(cy(.024,.03,.95),dk,0,.01,.83,mt);put(bx(.085,.055,.1),dk,0,.01,1.26,mt);[-1,1].forEach(s=>{const m=put(cy(.007,.007,.3),dk,s*.06,-.1,.85,mt);m.rotation.set(1.3,0,s*.35)})}
 else{put(bx(.055,.06,1.05),'#a9713f',0,-.02,.42);put(bx(.05,.1,.28),'#7b4a2c',0,-.07,-.1);const c=new T.CatmullRomCurve3([[-.34,.01,.72],[-.2,.01,.9],[0,.01,.95],[.2,.01,.9],[.34,.01,.72]].map(a=>new T.Vector3(...a)));G.add(new T.Mesh(new T.TubeGeometry(c,24,.014,8),std(dk,mt)));[-1,1].forEach(s=>G.add(new T.Mesh(new T.TubeGeometry(new T.LineCurve3(new T.Vector3(s*.34,.01,.72),new T.Vector3(0,.02,.35)),2,.004,5),std('#efe6d2'))));put(cy(.008,.008,.8),'#e0b070',0,.025,.82);put(new T.ConeGeometry(.018,.06,10).rotateX(Math.PI/2),'#e2333f',0,.025,1.25)}
 // kırmızı nokta nişangâhı ve namlu ucu ışığı
 put(bx(.05,.012,.09),dk,0,.045,.42,mt);const f=put(new T.TorusGeometry(.026,.005,8,24),dk,0,.075,.44,mt);put(new T.SphereGeometry(.008,10,8),'#ff2020',0,i==3?.045:.032,i==3?.95:1.27,{emissive:'#ff1010',emissiveIntensity:2});
 // eller ve kollar
 const arm=(x,y,z,X,Y,Z)=>{const a=new T.Vector3(x,y,z),b=new T.Vector3(X,Y,Z),m=new T.Mesh(new T.CylinderGeometry(.045,.07,a.distanceTo(b),16),std(coat));m.position.copy(a).add(b).multiplyScalar(.5);m.quaternion.setFromUnitVectors(new T.Vector3(0,1,0),a.clone().sub(b).normalize());G.add(m);put(new T.SphereGeometry(.05,16,12).scale(1,.85,1.15),hand,x,y+.01,z)};arm(-.01,-.075,.55,.32,-.42,.1);arm(-.02,-.1,.02,-.12,-.42,-.35);
 return G;
}
function drawGun(o,w,h){
 if(!gs){gs=new T.Scene();gs.add(new T.HemisphereLight('#ffffff','#8a7288',1.7));const l=new T.DirectionalLight('#fff0d8',2.6);l.position.set(2,4,1.5);gs.add(l);gc=new T.PerspectiveCamera(50,1,.02,20)}
 const key=o.i+o.coat+o.hand;if(!held.has(key)){const g=rifle(o.i,o.coat,o.hand);held.set(key,g);gs.add(g)}held.forEach((g,k)=>g.visible=k==key);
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
 if(!faces.has(key)){if(!fs){fs=new T.Scene();fs.add(new T.HemisphereLight('#fff','#9a7f90',2));const l=new T.DirectionalLight('#fff3dd',2.8);l.position.set(60,90,120);fs.add(l)}
  const b=body(v);b.plane.constant=500;b.flag.visible=false;b.G.rotation.y=-.22;fs.add(b.G);const tall=k.height>k.width*1.1,hh=tall?47:33,cy=tall?46:64,c=new T.OrthographicCamera(-hh*k.width/k.height,hh*k.width/k.height,hh,-hh,-200,400);c.position.set(0,cy,100);c.updateMatrixWorld();
  const r=new T.WebGLRenderTarget(k.width,k.height,{samples:4});r.texture.colorSpace=T.SRGBColorSpace;const px=new Uint8Array(k.width*k.height*4);const old=R.getClearAlpha();R.setClearAlpha(0);R.setRenderTarget(r);R.clear();R.render(fs,c);R.readRenderTargetPixels(r,0,0,k.width,k.height,px);R.setRenderTarget(null);R.setClearAlpha(old);r.dispose();fs.remove(b.G);
  const im=new ImageData(k.width,k.height);for(let y=0;y<k.height;y++)im.data.set(px.subarray((k.height-1-y)*k.width*4,(k.height-y)*k.width*4),y*k.width*4);faces.set(key,im)}
 k.getContext('2d').putImageData(faces.get(key),0,0);
}
export const stats=()=>({tris:R.info.render.triangles,verts:world.geometry.attributes.position.count});
export const debug={T,get world(){return world}};
