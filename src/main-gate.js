// The institution's red-brick entrance group: a hipped drive-through canopy
// around a toll booth, two flat-roofed pedestrian ticket booths with an iron
// gate between them, and the long colonnaded Welcome Center on the road.
import * as THREE from 'three';
import {nightMat} from './kit.js';
import {surfaceMaterial} from './materials.js';
import {assembler,glassOf} from './assembly.js';
import {lettering} from './lettering.js';

const C={white:'#f0ede2',cream:'#e4dcc6',post:'#cbc3b1',stone:'#c9c0ac',iron:'#22262a',roof:0x757a76,concrete:'#b7b2a6',steel:'#cfd3d0'};
const brickOf=spec=>surfaceMaterial('brick',spec.brick??'#a35a45');
const lampGlow=()=>nightMat('#fff1d0','#ffc873',7);

function sign(k,text,x,y,z,w,h,{bg=C.white,fg='#3a3b38'}={}) {const m=lettering(text,w,h,{bg,fg,spacing:1});m.position.set(x,y,z);m.name='gate-sign';k.parent.add(m);}
// Hip roof with a level ridge; half sizes a, b with the long side on x.
function hip(k,a,b,y,rise,color,cx=0,cz=0,name='hip-roof') {
  const r=a-b,E=[[-a,-b],[a,-b],[a,b],[-a,b]].map(([x,z])=>[cx+x,y,cz+z]),R=[[cx-r,y+rise,cz],[cx+r,y+rise,cz]],v=[];
  for(const t of [[E[1],E[0],R[0]],[E[1],R[0],R[1]],[E[3],E[2],R[1]],[E[3],R[1],R[0]],[E[2],E[1],R[1]],[E[0],E[3],R[0]]])for(const p of t)v.push(...p);
  const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(v,3));g.computeVertexNormals();k.add(g,surfaceMaterial('shingles',color),name,true);
  for(const [p,q] of [[E[0],R[0]],[E[3],R[0]],[E[1],R[1]],[E[2],R[1]],[R[0],R[1]]])k.beam([p[0],p[1]+.02,p[2]],[q[0],q[1]+.02,q[2]],.15,'#5f6361','hip-cap',false,.07);
}
// Flat roof with a white crown and joist ends that run past the fascia.
function flatRoof(k,x0,x1,z0,z1,y,{over=.55,joists=true,pitch=.55}={}) {
  const w=x1-x0,d=z1-z0,x=(x0+x1)/2,z=(z0+z1)/2;
  k.block(w+.1,.34,d+.1,C.white,x,y+.17,z,'fascia',true);k.block(w+2*over,.1,d+2*over,C.white,x,y+.46,z,'roof-crown',true);k.block(w+2*over-.16,.05,d+2*over-.16,surfaceMaterial('membrane',0x4c555e),x,y+.52,z,'roof-membrane',true);
  if(joists){for(let i=0;i<=Math.round(w/pitch);i++)for(const s of [-1,1])k.block(.09,.13,over+.1,C.white,x0+w*i/Math.round(w/pitch),y+.34,s<0?z0-over/2+.05:z1+over/2-.05,'joist-end');for(let i=0;i<=Math.round(d/pitch);i++)for(const s of [-1,1])k.block(over+.1,.13,.09,C.white,s<0?x0-over/2+.05:x1+over/2-.05,y+.34,z0+d*i/Math.round(d/pitch),'joist-end');}
}
function pierAt(k,x,z,w,d,top,base,brick) {k.block(w,top-base,d,brick,x,(top+base)/2,z,'brick-pier',true);k.block(w+.08,.3,d+.08,C.stone,x,.13,z,'pier-base');k.block(w+.08,.1,d+.08,C.stone,x,top-.06,z,'pier-cap');}
function basket(k,x,y,z,hue=0) {
  k.rod([x,y,z],[x,y+.45,z],.012,C.iron,'basket-chain',4);k.add(new THREE.SphereGeometry(.2,8,5,0,Math.PI*2,Math.PI/2,Math.PI/2).translate(x,y,z),'#5b4a38','basket');
  const cols=['#d4478b','#f0e6f2','#8d5bb8','#e06a8c'];for(let i=0;i<11;i++){const a=i*2.4,r=.09+.13*((i*7)%5)/5;k.add(new THREE.SphereGeometry(.085,5,4).translate(x+Math.cos(a)*r,y+.04-(i%3)*.09,z+Math.sin(a)*r),i%3?cols[(i+hue)%4]:'#5e8a41','basket-bloom');}
}
function planter(k,x,y,z,w,yaw=0) {
  const f=k.facing(x,y,z,Math.sin(yaw),Math.cos(yaw));f.soft(w,.42,.5,C.white,0,.25,0,'planter');f.block(w+.06,.06,.56,C.white,0,.45,0,'planter-rim');
  const cols=['#7a55ad','#cf4f86','#f3eef0','#6f8fd0'];for(let i=0;i<w*9;i++)f.add(new THREE.SphereGeometry(.1,5,4).translate(-w/2+.08+(w-.16)*((i*.618)%1),.54+.05*(i%3),.15*((i%3)-1)),i%3===0?'#5e8a41':cols[i%4],'planter-bloom');
}
const lows=(ground,pts)=>Math.min(0,...pts.map(p=>ground.heightAt?.(...p)??0))-.45;

export function buildGateCanopy(spec,ground={}) {
  const root=new THREE.Group();root.name='main-gate-canopy';const k=assembler(root,'gate'),brick=brickOf(spec);
  const {u:[u0,u1]=[-8,9],half=3.05,clear=3.75,booth:[b0,b1]=[-.1,2.6]}=spec,cx=(u0+u1)/2,L=(u1-u0)/2,base=lows(ground,[[u0,-half],[u1,-half],[u1,half],[u0,half]]);
  // Deep white fascia beams carry the lane names; the soffit is lit at night.
  k.block(2*L-.5,.06,2*half-.5,nightMat('#e9e3d2','#ffc37a',.75),cx,clear+.05,0,'soffit',true);
  for(const s of [-1,1]){k.block(2*L-.3,.8,.26,C.white,cx,clear+.4,s*(half-.2),'fascia',true);k.block(2*L,.12,.4,C.white,cx,clear+.02,s*(half-.2),'fascia-foot');k.block(.26,.8,2*half-.3,C.white,cx+s*(L-.2),clear+.4,0,'fascia',true);}
  k.block(2*L+1.42,.1,2*half+1.42,C.white,cx,clear+.89,0,'eave-soffit',true);
  for(let i=0;i<=26;i++)for(const s of [-1,1])k.block(.1,.14,.7,C.white,u0+(u1-u0)*i/26,clear+.76,s*(half+.3),'bracket');
  for(let i=0;i<=8;i++)for(const s of [-1,1])k.block(.7,.14,.1,C.white,cx+s*(L+.3),clear+.76,-half+2*half*i/8,'bracket');
  hip(k,L+.72,half+.72,clear+.93,spec.roofRise??1.45,spec.roofColor??C.roof,cx,0);
  for(const [side,texts] of [[1,[['ENTER',-.5],['EXIT ONLY',.62]]],[-1,[['DO NOT ENTER',-.52],['ENTRANCE ONLY',.5]]]]){const f=k.facing(cx,0,side*(half-.07),0,side);for(const [t,x] of texts)sign(f,t,x*L,clear+.4,.015,t.length*.235,.34);}
  // Outer piers in pairs, the booth on its raised island between the lanes.
  for(const u of [u0+.55,u1-.55])for(const v of [-half+.5,half-.5])pierAt(k,u,v,.82,.82,clear,base,brick);
  const bw=b1-b0,bx=(b0+b1)/2,bd=2*half-1.1;
  k.block(bw,clear-base,bd,brick,bx,(clear+base)/2,0,'booth',true);k.block(bw+.06,.35,bd+.06,C.stone,bx,.16,0,'booth-base');
  k.block(bw+.9,.16-base,bd+.9,C.concrete,bx,(.16+base)/2,0,'island',true);
  for(const s of [-1,1]){k.add(new THREE.CylinderGeometry(bw/2+.45,bw/2+.45,.16-base,20,1,false,s>0?-Math.PI/2:Math.PI/2,Math.PI).translate(bx,(.16+base)/2,s*(bd/2+.4)),C.concrete,'island-nose',true);
    for(const o of [-.6,.6]){k.add(new THREE.CylinderGeometry(.09,.09,.95,10).translate(bx+o,.6,s*(bd/2+1.1)),'#e3a13a','bollard');k.add(new THREE.CylinderGeometry(.095,.095,.1,10).translate(bx+o,.82,s*(bd/2+1.1)),'#f4f0e4','bollard-band');}}
  const glass=glassOf(0x74868a,{nightWindows:'all'});
  for(const s of [-1,1]) {
    const f=k.facing(bx,0,s*bd/2,0,s);f.block(1.7,2.3,.08,C.white,0,1.33,.02,'booth-door-frame');
    for(const o of [-.4,.4]){f.block(.66,1.95,.05,glass,o,1.3,.07,'booth-door-glass');f.block(.05,.3,.07,C.steel,o*.24,1.2,.12,'door-pull');}
    f.block(1.7,.1,.12,C.white,0,2.12,.06,'booth-door-bar');f.block(.36,.22,.12,'#d9d4c4',.0,2.95,.08,'booth-vent');
    const g=k.facing(s>0?b1:b0,0,0,s,0);g.sash(.9,1.12,1.3,1.1,{cols:2,rows:1,frame:C.white,glass,z:.02,band:.11});g.sash(-.9,1.12,1.3,1.1,{cols:2,rows:1,frame:C.white,glass,z:.02,band:.11});g.block(3.4,.07,.5,C.steel,0,1.02,.22,'booth-counter');
  }
  for(const x of [cx-L*.55,cx+L*.58])for(const v of [-1.4,1.4])k.add(new THREE.CylinderGeometry(.16,.16,.05,12).translate(x,clear+.0,v),lampGlow(),'soffit-lamp');
  return root;
}

export function buildGateBooths(spec,ground={}) {
  const root=new THREE.Group();root.name='main-gate-booths';const k=assembler(root,'gate'),brick=brickOf(spec);
  const {v:[v0,v1]=[-2.65,2.4],height:H=2.95,booths=[{u:[-7.2,-3.6],roof:[-7.5,-1.15],post:-1.6,sign:'EXIT'},{u:[4.3,7.7],roof:[1.35,8],post:1.8,sign:'ENTER'}]}=spec;
  const base=lows(ground,[[-7.8,v0],[7.8,v0],[7.8,v1],[-7.8,v1]]),glass=glassOf(0x6d8184,{nightWindows:'all'});
  k.block(15.6,.06-base,v1-v0,'#a88b78',0,(.06+base)/2,(v0+v1)/2,'threshold',true);
  for(const {u:[a,b],roof:[r0,r1],post,sign:text} of booths) {
    const w=b-a,x=(a+b)/2,in_=post>x?1:-1;
    flatRoof(k,r0,r1,v0+.12,v1-.12,H);
    k.block(r1-r0-.2,.04,v1-v0-.4,nightMat('#e9e3d2','#ffc37a',.7),(r0+r1)/2,H-.01,(v0+v1)/2,'booth-soffit');
    k.block(w,H-base,v1-v0-.4,brick,x,(H+base)/2,(v0+v1)/2,'booth',true);k.block(w+.06,.24,v1-v0-.34,C.stone,x,.12,(v0+v1)/2,'booth-base');
    for(const v of [v0+.45,v1-.45])pierAt(k,post,v,.56,.56,H,base,brick);
    for(const s of [-1,1]) {
      const f=k.facing(x,0,s>0?v1-.2:v0+.2,0,s);
      f.sash(0,.95,w-1.15,1.4,{cols:3,rows:1,frame:C.white,glass,z:.02,band:.12,sill:false});f.block(w-.7,.08,.46,C.steel,0,.88,.2,'ticket-counter');
      const g=k.facing((r0+r1)/2,0,s>0?v1-.05:v0+.05,0,s);sign(g,s>0?text:text==='EXIT'?'EXIT':'GATE',(post-(r0+r1)/2)*s*.72,H+.17,.13,1.15,.26);
      basket(k,post-in_*0,H-.75,s>0?v1-.02:v0+.02,s+1);
      planter(k,x,.06,s>0?v1+.45:v0-.45,w-1,s>0?0:Math.PI);
    }
    const f=k.facing(in_>0?b:a,0,(v0+v1)/2,in_,0);f.block(1.2,2.35,.08,C.white,.7,1.2,.02,'booth-door-frame');f.block(.95,2.1,.05,glass,.7,1.15,.07,'booth-door-glass');f.sash(-.95,1,1.2,1.35,{cols:2,rows:1,frame:C.white,glass,z:.02});f.block(1.8,.08,.42,C.steel,-.95,.93,.2,'ticket-counter');
    k.add(new THREE.CylinderGeometry(.14,.14,.05,12).translate((post+(in_>0?b:a))/2,H-.05,(v0+v1)/2),lampGlow(),'soffit-lamp');
  }
  // Iron pedestrian gates stand open against the inner posts.
  const p=booths.map(b=>b.post),mid=(v0+v1)/2;
  p.forEach((u,i)=>{const s=i?1:-1;for(let j=0;j<12;j++)k.rod([u-s*.3,.15,mid-1+.17*j],[u-s*.3,1.95+.18*Math.sin(j/11*Math.PI),mid-1+.17*j],.016,C.iron,'iron-gate',4);for(const y of [.25,1.1,1.85])k.beam([u-s*.3,y,mid-1],[u-s*.3,y,mid+.9],.04,C.iron,'iron-gate-rail');});
  return root;
}

export function buildWelcomeCenter(spec,ground={}) {
  const root=new THREE.Group();root.name='welcome-center';const k=assembler(root,'welcome'),brick=brickOf(spec);
  const {u:[u0,u1]=[-34.4,25.6],v:[v0,v1]=[-10.2,8.1],porch=3,height:H=4.15,carport:[c1,cv0,cv1]=[38.6,-2.6,8.1],upper:{u:[p0,p1],v:[q0,q1],height:UH}={u:[-27.4,3.4],v:[-5.9,.7],height:7.1}}=spec;
  const base=lows(ground,[[u0,v0],[u1,v0],[u1,v1],[u0,v1]]),w0=v0+porch,glass=glassOf(0x6f8285),x=(u0+u1)/2;
  k.block(u1-u0-.5,H-base,v1-w0,brick,x,(H+base)/2,(w0+v1)/2,'walls',true);k.block(u1-u0-.4,.5,v1-w0+.1,C.stone,x,.2,(w0+v1)/2,'water-table',true);
  k.block(u1-u0,.16-base,porch+.3,C.concrete,x,(.16+base)/2,v0+porch/2,'porch-floor',true);
  // White entablature: deep plain architrave, brackets, crown, one roof over everything.
  const roof=(a,b,c,d)=>{k.block(b-a,1.02,d-c+.06,C.white,(a+b)/2,H+.41,(c+d)/2,'entablature',true);k.block(b-a+1.1,.13,d-c+1.1,C.white,(a+b)/2,H+.97,(c+d)/2,'cornice',true);k.block(b-a+.95,.05,d-c+.95,surfaceMaterial('membrane',0x4b545d),(a+b)/2,H+1.05,(c+d)/2,'membrane',true);
    for(const s of [-1,1]){const n=Math.round((b-a)/.8);for(let i=0;i<=n;i++)k.block(.19,.26,.54,C.white,a+(b-a)*i/n,H+.81,s<0?c-.22:d+.22,'cornice-bracket');const m=Math.round((d-c)/.8);for(let i=0;i<=m;i++)k.block(.54,.26,.19,C.white,s<0?a-.22:b+.22,H+.81,c+(d-c)*i/m,'cornice-bracket');}};
  roof(u0,u1,v0,v1);roof(u1-.2,c1,cv0,cv1);
  k.block(u1-u0-.4,.05,porch-.1,nightMat('#e8e1cf','#ffc37a',.6),x,H-.11,v0+porch/2,'porch-ceiling');k.block(c1-u1-.3,.05,cv1-cv0-.3,nightMat('#e8e1cf','#ffc37a',.7),(c1+u1)/2,H-.11,(cv0+cv1)/2,'carport-ceiling');
  // Square stone-coloured posts on bases along the road and round the ends.
  const post=(a,b)=>{const low=Math.min(.16,ground.heightAt?.(a,b)??0)-.2;k.block(.62,H-low-.1,.62,C.post,a,(H-.1+low)/2,b,'porch-post',true);k.block(.8,.34,.8,C.post,a,.33,b,'post-base');k.block(.78,.14,.78,C.post,a,H-.18,b,'post-cap');};
  const n=spec.posts??15;for(let i=0;i<n;i++)post(u0+.4+(u1-u0-.8)*i/(n-1),v0+.35);
  for(const u of [(u1+c1)/2+.6,c1-.45])for(const v of [cv0+.45,cv1-.45])post(u,v);post(u1+.45,cv0+.45);
  const front=k.facing(x,0,w0,0,-1),L=(u1-u0-.5)/2; // +x runs toward -u
  for(let i=0;i<n-1;i++) {
    const c=-L+2*L*(i+.5)/(n-1);
    if(i===3||i===7||i===11){front.block(2.1,2.95,.08,C.white,c,1.65,.02,'door-frame');for(const o of [-.47,.47]){front.block(.8,2.1,.05,glass,c+o,1.27,.08,'entry-door');front.block(.05,.35,.07,C.steel,c+o*.2,1.25,.13,'door-pull');}front.block(1.75,.5,.05,glass,c,2.75,.08,'entry-transom');}
    else front.sash(c,.95,i%2?2.5:1.7,2,{cols:i%2?3:2,rows:2,frame:C.white,glass,z:.02,band:.12});
    front.add(new THREE.SphereGeometry(.11,8,6).translate(c+1.9,2.9,.2),lampGlow(),'porch-lamp');
  }
  // The grounds side is the public front: round grey columns against broad shop
  // windows, two pairs of signed doors and the name along the architrave.
  const back=k.facing(x,0,v1,0,1),bays=14,bay=2*L/bays,black='#2b2e2d',column='#a7a193';
  back.block(2*L,.26,.06,C.white,0,H-.2,.02,'architrave-foot',true);
  for(let i=0;i<=bays;i++) {
    const c=-L+bay*i,z=.32,low=Math.min(0,ground.heightAt?.(x+c,v1+.4)??0)-.2;
    back.add(new THREE.CylinderGeometry(.27,.31,H-low-.24,14).translate(c,(H-.24+low)/2,z),column,'grounds-column',true);
    back.block(.76,.16,.7,column,c,H-.17,z,'column-cap');back.block(.78,.26,.72,column,c,.1,z,'column-base');
  }
  for(let i=0;i<bays;i++) {
    const c=-L+bay*(i+.5),w=bay-.72,door=i===7||i===9;
    back.block(w,.62,.06,glass,c,3.5,.03,'transom-window');back.block(w,.09,.1,C.white,c,3.15,.05,'transom-bar');back.block(.07,.62,.09,C.white,c,3.5,.05,'transom-bar');
    if(door) {
      back.block(w,.62,.09,black,c,2.76,.05,'door-sign');sign(back,'VISITOR INFORMATION CENTER',c,2.76,.11,w-.5,.34,{bg:black,fg:'#e9e6dc'});
      back.block(w,2.4,.07,C.white,c,1.25,.02,'door-frame',true);
      for(let j=0;j<4;j++){const o=(j-1.5)*w/4;back.block(w/4-.14,2.14,.05,glass,c+o,1.24,.07,'entry-door');if(j===1||j===2)back.block(.05,.4,.07,C.steel,c+o+(j===1?1:-1)*(w/8-.14),1.15,.12,'door-pull');}
      back.block(w+.3,.12,1.1,C.concrete,c,.03,.75,'entry-step',true);
    } else {
      back.sash(c,.95,w-.2,1.95,{cols:3,rows:1,frame:C.white,glass,z:.02,band:.1});
    }
    back.add(new THREE.SphereGeometry(.1,8,6).translate(c,H-.16,.5),lampGlow(),'entry-lamp');
  }
  sign(back,'CHAUTAUQUA INSTITUTION WELCOME CENTER',-L+bay*8.5,H+.2,.05,8.2,.36,{fg:'#4b5c56'});
  const south=k.facing(u0+.25,0,(w0+v1)/2,-1,0);
  south.sash(-3.4,1.15,2.6,1.75,{cols:3,rows:2,frame:C.white,glass,z:.02,band:.13});for(const o of [-5.6,-1.2])south.sash(o,1.15,.8,1.75,{cols:1,rows:2,frame:'#4b4d4a',glass,z:.02,band:.08});
  south.block(2,3,.08,C.white,2.4,2.0,.02,'door-frame');for(const o of [-.45,.45])south.block(.78,2.1,.05,glass,2.4+o,1.6,.08,'entry-door');south.block(1.7,.55,.05,glass,2.4,3.05,.08,'entry-transom');
  south.steps(2.4,2.6,.0,1.8,.5,ground.heightAt?.(u0-1.2,1)??0,C.concrete,'entry-step');for(const o of [-1.35,1.35])south.beam([2.4+o,1.4,.1],[2.4+o,1.0,1.75],.05,C.iron,'entry-rail');south.sash(5.7,1.15,1.6,1.75,{cols:2,rows:2,frame:C.white,glass,z:.02});
  const north=k.facing(u1-.25,0,(cv0+cv1)/2,1,0);
  for(const c of [-3.4,0,3.4]){north.block(2.9,2.95,.08,C.white,c,1.65,.02,'glazed-front');for(const o of [-.92,0,.92])north.block(.78,2.6,.05,glass,c+o,1.6,.08,'glazed-front-glass');}
  // The upper storey stands back behind the parapet under a grey hip roof.
  const ux=(p0+p1)/2,uz=(q0+q1)/2,uw=p1-p0,ud=q1-q0;
  k.block(uw,UH-H,ud,brick,ux,(UH+H)/2,uz,'upper-storey',true);k.block(uw+.12,.32,ud+.12,C.white,ux,UH-.1,uz,'upper-frieze',true);k.block(uw+1.3,.12,ud+1.3,C.white,ux,UH+.12,uz,'upper-soffit',true);
  for(const s of [-1,1]){const m=Math.round(uw/.8);for(let i=0;i<=m;i++)k.block(.12,.17,.6,C.white,p0+uw*i/m,UH,uz+s*(ud/2+.3),'upper-bracket');}
  hip(k,uw/2+.75,ud/2+.75,UH+.18,1.5,spec.roofColor??C.roof,ux,uz);
  for(const s of [-1,1]){const f=k.facing(ux,0,uz+s*ud/2,0,s);for(let i=0;i<9;i++)f.sash(-uw/2+uw*(i+.5)/9,H+1.32,i%2?1.25:1.9,1.15,{cols:i%2?2:3,rows:1,frame:C.white,glass,z:.02,band:.1});}
  k.soft(1.7,.95,1.5,C.steel,p1+2.2,H+1.52,q1-.6,'roof-unit');k.block(1.4,.1,1.2,'#8b918f',p1+2.2,H+2.04,q1-.6,'roof-unit-fan');for(let i=0;i<5;i++)k.soft(.95,.75,.95,C.steel,-7.5-i*1.35,H+1.42,q1+2.2,'roof-unit');
  return root;
}
