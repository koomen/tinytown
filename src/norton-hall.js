// Art Deco concert hall in board-marked white concrete: five tall arches in
// front of a rose-coloured porch, stone figures on the piers between them,
// two big relief panels in the end towers and bronze torchères by the steps.
import * as THREE from 'three';
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js';
import {mat,nightMat} from './kit.js';
import {assembler,archPath,rectPath,outline,both,glassOf} from './assembly.js';
import {lettering} from './lettering.js';
import {surfaceMaterial} from './materials.js';
import {makeRng} from './rng.js';

const C={wall:'#dedbd0',trim:'#ebe7dc',shade:'#cbc7ba',relief:'#d3cfc3',rose:'#b9807c',door:'#46352b',bronze:'#4c5a4e',step:'#a9a698',lattice:'#6d6c66'};
const SKIN=mat(0xe9e5da);

// One draped figure in low relief, `h` tall with its feet at y = 0. The pose
// gives each arm as [elbow, hand] offsets in figure heights from its shoulder.
function figure(h,{lean=0,arms=[[[-.09,-.16],[-.02,-.2]],[[.09,-.16],[.02,-.22]]],sway=.02}={}) {
  const parts=[],put=(g,x,y,z=0,sx=1,sy=1,sz=.55,rot=0)=>{g.scale(sx,sy,sz);g.rotateZ(rot);g.translate(x,y,z);parts.push(g.index?g.toNonIndexed():g);};
  const robe=[[.115,0],[.125,.03],[.1,.18],[.088,.36],[.1,.47],[.084,.56],[.105,.68],[.112,.76],[.05,.815],[.032,.83],[.032,.86]].map(([r,y])=>new THREE.Vector2(r*h,y*h));
  put(new THREE.LatheGeometry(robe,10),lean*h*.3,0);
  put(new THREE.SphereGeometry(.052*h,9,7),(lean+sway)*h*.45,.915*h,.01*h,1,1.2,.8);
  put(new THREE.SphereGeometry(.058*h,8,6),(lean+sway)*h*.45,.93*h,-.004*h,1.05,1.05,.6);
  for(let i=0;i<5;i++){const x=(-.08+.04*i)*h;put(new THREE.CylinderGeometry(.007*h,.012*h,.5*h,4),x+lean*h*.3,.27*h,.052*h,1,1,1,(i-2)*.03);} // robe folds
  arms.forEach(([elbow,hand],i)=>{
    const s=[(i?1:-1)*.095*h+lean*h*.3,.755*h],e=[s[0]+elbow[0]*h,s[1]+elbow[1]*h],k=[e[0]+(hand[0])*h,e[1]+(hand[1])*h*-1];
    for(const [a,b] of [[s,e],[e,k]]){const L=Math.hypot(b[0]-a[0],b[1]-a[1])||.01,g=new THREE.CylinderGeometry(.021*h,.024*h,L,5);put(g,(a[0]+b[0])/2,(a[1]+b[1])/2,.045*h,1,1,.9,-Math.atan2(b[0]-a[0],b[1]-a[1]));}
  });
  return mergeGeometries(parts.map(g=>{g.deleteAttribute('uv');return g;}));
}

function relief(kit,x,y,w,h,poses) {
  const s=outline(x-w/2-.24,y-.22,x+w/2+.24,y+h+.22);s.holes.push(rectPath(x,y,w,h));
  kit.plate(s,.16,.16,C.trim,'relief-frame');
  kit.block(w,h,.05,C.shade,x,y+h/2,.01,'relief-ground');
  poses.forEach((p,i)=>{
    const g=figure(h*(p.h??.92),p);g.translate(x-w/2+w*(i+.5)/poses.length,y+.02,.05);
    kit.add(g,SKIN,'relief-figure');
  });
}

// A weeping cherry: a short leaning trunk and long switches hung from a dome.
export function weepingTree(k,rng,x,z,h=6.2,r=2.3) {
  const bark='#5d4c3f',greens=['#6f8f4b','#5f8143','#83a058'],hung=greens.map(()=>[]),top=h*.8;
  k.rod([x,-.3,z],[x+.14,h*.46,z],.17,bark,'tree-trunk',7,true);k.rod([x+.14,h*.44,z],[x,top,z],.12,bark,'tree-trunk',6);
  for(let i=0;i<6;i++){const a=i*Math.PI/3+.3;k.rod([x+.06,h*.6,z],[x+Math.cos(a)*r*.62,top+.1,z+Math.sin(a)*r*.62],.05,bark,'tree-bough',4);}
  const put=(g,i,...at)=>{g.deleteAttribute('uv');g.translate(...at);hung[i].push(g.index?g.toNonIndexed():g);};
  for(let i=0;i<16;i++){const a=rng.range(0,6.28),d=r*rng.range(.1,.7),s=rng.range(.34,.6);put(new THREE.SphereGeometry(s,7,5).scale(1.2,.75,1.2),i%3,x+Math.cos(a)*d,top+.45*(1-d/r),z+Math.sin(a)*d);}
  for(let i=0;i<120;i++) {
    const a=rng.range(0,6.28),t=Math.sqrt(rng.range(.12,1)),d=r*t,y=top+.5*(1-t*t),L=rng.range(.5,.92)*(y-.5)*(.45+.55*t),w=rng.range(.07,.13);
    put(new THREE.ConeGeometry(w,L,4,1,true).rotateX(Math.PI).scale(1.5,1,.8).rotateY(a),i%3,x+Math.cos(a)*d*(1+.06*L),y-L/2,z+Math.sin(a)*d*(1+.06*L));
  }
  hung.forEach((g,i)=>k.add(mergeGeometries(g),greens[i],'tree-switches',true));
}

// From the street: broad low steps between splayed kerbs, a brick terrace,
// four more steps, then a brick landing with paths off to either side.
function forecourt(k,spec,{frontU,floorH:F,flight}) {
  const {upper,lower,half}=spec,brick=surfaceMaterial('paving-brick','#a26c58'),z=u=>u-frontU,T=-upper.drop,S=T-lower.drop;
  const [a,b]=upper.u.map(z),[c,d]=lower.u.map(z),mouth=half+.9,stone='#b9b5a6';
  // Extruded downward from its top, so no gap opens where the lawn dips.
  const slab=(pts,top,thick,m,name)=>{const s=new THREE.Shape(pts.map(p=>new THREE.Vector2(...p)));k.add(new THREE.ExtrudeGeometry(s,{depth:thick,bevelEnabled:false}).rotateX(Math.PI/2).translate(0,top,0),m,name,true);};
  const rect=(w,z0,z1)=>[[-w,z0],[w,z0],[w,z1],[-w,z1]];
  slab(rect(half+.6,.1,a),0,.7,brick,'landing');
  k.block(half*2+1.2,.1,.36,stone,0,-.035,a-.16,'landing-nosing');
  k.steps(0,half*2-.6,a,b,0,T,C.step,'terrace-step',{base:T-.5});
  // The terrace widens toward the street in a quarter curve.
  const side=s=>Array.from({length:9},(_,i)=>{const t=i/8,q=c-2.6+2.6*t;return [s*(half-.3+(mouth-half+.3)*(1-Math.cos(t*Math.PI/2))),q];});
  const edge=s=>[[s*(half-.3),a+.02],...side(s)];
  slab([...edge(1),...edge(-1).reverse()],T,.7,brick,'terrace');
  k.steps(0,mouth*2-.1,c,d,T,S,C.step,'street-step',{base:S-.5});k.block(mouth*2-.1,.1,.34,stone,0,T-.03,c-.15,'terrace-nosing');
  for(const s of [-1,1]) {
    const line=[...edge(s),[s*(mouth+.25),d+.25]],h=q=>q<b?T+.12+(q<a+.4?.16:0):q<c?T+.12:S+.14+(T-S)*Math.max(0,1-(q-c)/(d-c));
    for(let i=1;i<line.length;i++){const p=line[i-1],q=line[i];k.beam([p[0],h(p[1])-.24,p[1]],[q[0],h(q[1])-.24,q[1]],.34,stone,'terrace-kerb',true,.5);}
    k.soft(1.3,.12,1.5,stone,s*(mouth+.75),S+.1,d-.35,'terrace-kerb-foot');
    // Square planters end the landing; slatted tubs stand beside the terrace.
    k.soft(1.05,.72,1.05,stone,s*(half-.05),.36,a-.75,'forecourt-planter',true);k.block(.85,.05,.85,'#4e3d2f',s*(half-.05),.72,a-.75,'forecourt-planter-soil');
    const rng=makeRng('norton-planter'+s);
    for(let i=0;i<14;i++)k.add(new THREE.IcosahedronGeometry(rng.range(.1,.19),0).translate(s*(half-.05)+rng.range(-.36,.36),.8+rng.range(0,.16),a-.75+rng.range(-.36,.36)),rng.pick(['#5f8b40','#4f7a3d','#d9688f','#f2ede2']),'forecourt-planter-plants');
    const x=s*(half-.95),q=b+2.1;k.block(.7,.95,.7,'#8b7a62',x,T+.48,q,'forecourt-bin');for(let i=0;i<5;i++)for(const o of [-.36,.36])k.block(.1,.95,.03,'#75664f',x-.28+i*.14,T+.48,q+o,'forecourt-bin-slat');k.block(.5,.1,.5,'#33363a',x,T+1,q,'forecourt-bin-lid');
    weepingTree(k,makeRng('norton-weeping'+s),s*(half+2.1),2.7);
    // Rails: a pair on each flight.
    const rail=(x,z0,y0,z1,y1)=>{k.rod([x,y0+.9,z0],[x,y1+.9,z1],.03,'#2f3231','forecourt-rail',5);for(const [q,y] of [[z0,y0],[z1,y1]])k.rod([x,y-.1,q],[x,y+.9,q],.03,'#2f3231','forecourt-rail',5);};
    rail(s*3.6,flight[0]+.25,F,flight[1]+.1,0);rail(s*3.6,a,0,b+.15,T);
  }
}

export function buildNortonHall(spec) {
  const root=new THREE.Group();root.name='norton-hall';
  const {floorH=.7,height=11.4,width=25.4,depth=4.4,base=-3.2,wing=4.4,recess=2.5}=spec;
  const front=new THREE.Group();front.position.set(spec.frontU,0,0);front.rotation.y=Math.PI/2;root.add(front);
  const k=assembler(front,'norton'),half=width/2,cw=width-2*wing,F=floorH,plane=-.28;
  const pitch=spec.archPitch??2.95,open=spec.archWidth??1.95,crown=5.45,xs=[-2,-1,0,1,2].map(i=>i*pitch);

  // Pierced centre, then the porch behind it: floor, rose walls, warm ceiling.
  const face=outline(-cw/2,base,cw/2,height);for(const x of xs)face.holes.push(archPath(x,F,open,crown));
  k.plate(face,.8,plane,C.wall,'arcade',true,14);
  k.block(cw,.3,recess+.8,C.step,0,F-.15,plane-.4-recess/2,'porch-floor',true);
  const rose=nightMat(C.rose,'#ff8f5a',.5),back=plane-.8-recess;
  k.block(cw,height-F,.3,C.wall,0,F+(height-F)/2,back-.15,'porch-back',true);
  k.block(cw,6.3,.05,rose,0,F+3.15,back+.03,'porch-back-paint',true);
  for(const s of [-1,1])k.block(.05,6.3,recess,rose,s*(cw/2-.03),F+3.15,back+recess/2,'porch-side-paint');
  k.block(cw,.2,recess,nightMat('#cfa39a','#ff9a5e',.55),0,F+6.3,back+recess/2,'porch-ceiling');
  k.block(cw,.4,depth-.1,'#b9b8b0',0,height-.35,-depth/2-.05,'front-roof',true);

  // Doors in stepped surrounds, transoms above plank leaves.
  for(const x of xs) {
    const s=new THREE.Shape(),pts=[[-1.28,0],[-1.28,2.95],[-1.12,2.95],[-1.12,3.22],[-.9,3.22],[-.9,3.42],[0,3.74],[.9,3.42],[.9,3.22],[1.12,3.22],[1.12,2.95],[1.28,2.95],[1.28,0],[.86,0],[.86,2.62],[.72,2.8],[-.72,2.8],[-.86,2.62],[-.86,0]];
    pts.forEach(([a,b],i)=>s[i?'lineTo':'moveTo'](x+a,F+b));s.closePath();k.plate(s,.16,back+.22,C.trim,'door-surround');
    k.block(1.72,2.8,.08,C.door,x,F+1.4,back+.09,'door-leaf');
    for(const o of [-.42,.42]){k.block(.44,.5,.04,glassOf(0x70796f),x+o,F+1.62,back+.14,'door-light');k.block(.05,.42,.06,'#a89a74',x+o*.24,F+1.12,back+.15,'door-pull');}
    for(const o of [-.5,0,.5])k.block(.46,.36,.04,nightMat('#8d9489','#ffc27a',1.2),x+o,F+2.46,back+.14,'door-transom');
    k.block(.03,2.2,.05,'#2c211a',x,F+1.1,back+.14,'door-gap');
  }
  // Lanterns: tiers of rose glass in bronze.
  const lamp=nightMat('#8c4a52','#ff7d5c',2.6);
  for(const x of xs) {
    const y=F+4.25,z=back+recess*.62;
    k.rod([x,F+6.2,z],[x,y+.75,z],.022,C.bronze,'lantern-chain',4);
    for(const [w,h,o] of [[.2,1.35,.05],[.36,.85,0],[.5,.6,-.08]]){k.block(w,h,w,lamp,x,y+o,z,'lantern-glass');for(const e of [h/2,-h/2])k.block(w+.05,.04,w+.05,C.bronze,x,y+o+e,z,'lantern-band');}
  }

  // Pilasters, imposts, hood moulds, a string course and the four Muses.
  const tops=6.35+F;
  for(const x of [-2.5,-1.5,-.5,.5,1.5,2.5].map(i=>i*pitch)) {
    const inner=Math.abs(x)<2.2*pitch;
    k.block(.92,tops-F,.26,C.wall,x,F+(tops-F)/2,plane+.12,'pilaster',true);
    k.soft(1.06,.42,.4,C.trim,x,F+.21,plane+.17,'pilaster-base');
    k.soft(1.0,.2,.34,C.trim,x,tops+.06,plane+.15,'pilaster-cap');
    k.block(1.0,.12,.33,C.trim,x,F+crown-open/2,plane+.14,'pilaster-impost');
    if(inner) {
      k.block(.66,1.85,.03,C.shade,x,tops-1.1,plane+.255,'muse-niche');
      const left=x<0,g=figure(1.72,{arms:Math.abs(x)<pitch?[[[-.08,-.17],[.11,-.08]],[[.08,-.18],[-.07,-.06]]]:left?[[[-.05,-.2],[.1,-.1]],[[.06,-.2],[-.01,.17]]]:[[[-.06,-.2],[.01,.18]],[[.07,-.12],[-.09,-.12]]]});
      g.translate(x,tops-2.0,plane+.27);k.add(g,SKIN,'muse');
    }
  }
  for(const x of xs)k.ring(x,F+crown-open/2,open,open/2,.17,plane+.1,.12,C.trim,'arch-hood',14);
  k.block(cw,.16,.16,C.trim,0,tops-.28,plane+.06,'string-course');

  // Incised lettering, two small plaques and a torch at either side.
  const text=(lines,w,h,x,y,size)=>{const m=lettering(lines,w,h,{bg:C.wall,fg:'#8c8879',spacing:size});m.position.set(x,y,plane+.02);m.name='norton-inscription';m.receiveShadow=true;front.add(m);};
  text('NORTON MEMORIAL HALL',7.4,.62,0,height-1.72,2);text('DEDICATED TO MUSIC LITERATURE DRAMA',7.7,.4,0,height-2.3,2);
  for(const x of both(1.55))k.block(.7,.3,.05,C.shade,x,height-2.85,plane+.02,'inscription-plaque');
  for(const x of both(4.75)){k.block(.34,1.15,.08,C.shade,x,height-2.15,plane+.03,'torch-panel');k.beam([x,height-2.65,plane+.1],[x,height-1.9,plane+.1],.1,C.trim,'torch-relief');k.add(new THREE.SphereGeometry(.13,8,6).scale(1,1.5,.5).translate(x,height-1.75,plane+.09),SKIN,'torch-relief');}
  // The centre parapet rises in two shallow steps between plain copings.
  k.block(cw,.2,1.02,C.trim,0,height+.05,plane-.38,'centre-coping',true);
  k.block(cw*.62,.2,.9,C.wall,0,height+.22,plane-.4,'centre-parapet');k.block(cw*.62+.1,.09,1,C.trim,0,height+.36,plane-.4,'centre-coping');

  // End towers.
  const poses=[
    [{arms:[[[-.07,-.15],[-.02,-.18]],[[.06,-.1],[.06,.16]]]},{lean:.05,h:.84},{h:.98,arms:[[[-.1,.08],[.13,-.16]],[[.1,.08],[-.13,-.16]]]},{lean:-.04,h:.86},{lean:-.05,h:.9}],
    [{lean:.05,h:.86},{lean:.03,h:.9,arms:[[[-.08,-.12],[.1,-.1]],[[.08,.05],[.06,-.14]]]},{h:.98,arms:[[[-.09,-.16],[.1,.02]],[[.09,-.16],[-.1,.02]]]},{lean:-.05,h:.84},{lean:-.06,h:.82}]];
  for(const side of [-1,1]) {
    const x=side*(cw/2+wing/2),H=height+.35;
    k.block(wing,H-base,depth,C.wall,x,(H+base)/2,-depth/2,'end-tower',true);
    k.soft(wing+.16,.2,depth+.16,C.trim,x,H+.06,-depth/2,'tower-coping',true);
    k.block(wing+.1,.5,.14,C.trim,x,F-.05,.02,'tower-plinth');
    for(const o of [-1,1])k.block(.42,H-F-.2,.12,C.trim,x+o*(wing/2-.24),F+(H-F)/2,.04,'tower-pier');
    k.block(wing,.16,.18,C.trim,x,tops+.42,.05,'tower-string');
    relief(k,x,tops+.82,2.7,2.55,poses[side<0?0:1]);
    for(const o of [-1,0,1]) { // lozenge screens
      const c=x+o*.98,y0=tops-1.75,w=.66,h=1.72;k.block(w,h,.05,C.lattice,c,y0+h/2,.01,'lattice-shade');
      const s=outline(c-w/2-.09,y0-.09,c+w/2+.09,y0+h+.09);s.holes.push(rectPath(c,y0,w,h));k.plate(s,.1,.1,C.trim,'lattice-frame');
      for(let r=0;r<5;r++)for(const q of [-1,1])k.beam([c-q*w/2,y0+h*r/5,.06],[c+q*w/2,y0+h*(r+1)/5,.06],.075,C.wall,'lattice-bar',false,.06);
    }
    // Tower flank: small lights, tall sunk panels and a zigzag frieze.
    const f=k.facing(side*half,0,-depth/2,side,0);
    for(const o of [-1,0,1]) {
      const c=o*1.12;f.sash(c,1.5,.5,1.05,{cols:2,rows:2,frame:C.trim,z:.02});
      f.block(.62,3.6,.03,C.shade,c,5.1,.01,'sunk-panel');for(const q of [-1,1])f.block(.09,3.7,.1,C.trim,c+q*.36,5.1,.03,'sunk-panel-edge');f.block(.8,.1,.1,C.trim,c,6.98,.03,'sunk-panel-edge');
      f.sash(c,7.55,.72,1.6,{cols:2,rows:4,frame:C.trim,z:.02,sill:false});
    }
    f.block(3.5,.72,.06,C.relief,0,9.95,.03,'zigzag-frieze');
    for(let i=0;i<7;i++){const a=-1.65+i*.47;f.beam([a,9.66,.08],[a+.235,10.2,.08],.07,C.trim,'zigzag');f.beam([a+.235,10.2,.08],[a+.47,9.66,.08],.07,C.trim,'zigzag');}
  }

  // Porch steps, and the forecourt they land on.
  if(spec.forecourt) {
    const flight=[plane+.12,2.95];k.steps(0,cw-.2,flight[0],flight[1],F,0,C.step,'porch-step',{base:-.6});
    forecourt(k,spec.forecourt,{frontU:spec.frontU,floorH:F,flight});
  }

  // Pedestals with bronze torchères flank the steps.
  const glowLamp=nightMat('#5c4b42','#ff8a5c',3);
  for(const s of [-1,1]) {
    const x=s*(cw/2+.55),z=1.15;
    const P=F+.2; // cap level
    k.soft(1.5,P-base,2,C.wall,x,(P+base)/2,z,'pedestal',true);k.soft(1.7,.18,2.2,C.trim,x,P+.05,z,'pedestal-cap',true);
    for(let i=0;i<6;i++){const a=i*Math.PI/3;k.rod([x+Math.cos(a)*.2,P+.1,z+Math.sin(a)*.2],[x+Math.cos(a)*.13,P+1.8,z+Math.sin(a)*.13],.035,C.bronze,'torchere-stem',5);}
    k.add(new THREE.CylinderGeometry(.3,.38,.12,6).translate(x,P+.18,z),C.bronze,'torchere-foot');
    for(const [w,h,y] of [[.3,1.05,P+2.38],[.46,.72,P+2.2],[.2,.3,P+3.02]]){k.block(w,h,w,glowLamp,x,y,z,'torchere-glass');for(const e of [-1,1])k.block(w+.05,.045,w+.05,C.bronze,x,y+e*h/2,z,'torchere-band');}
  }

  // Auditorium flanks: pilasters between tall round-headed windows.
  for(const flank of spec.flanks||[]) {
    const [u0,u1]=flank.u,n=flank.bays,sign=Math.sign(flank.v),H=flank.height,L=u1-u0,b=L/n;
    const f=assembler(root,'norton').facing((u0+u1)/2,0,flank.v,0,sign),dir=sign>0?1:-1; // +x runs toward the front when v > 0
    for(let i=0;i<=n;i++){const x=-L/2+i*b,w=i===0||i===n?.7:1.05,q=Math.max(-L/2+w/2,Math.min(L/2-w/2,x));f.block(w,H-1.05,.32,C.wall,q,(H-1.05)/2,.12,'flank-pilaster',true);f.block(w*.6,.42,.26,C.wall,q,H-.86,.1,'flank-pilaster-step');f.block(w+.12,.7,.42,C.trim,q,.35,.12,'flank-pilaster-base');}
    for(let i=0;i<n;i++) {
      const x=-L/2+(i+.5)*b,isDoor=(dir>0?n-1-i:i)===(flank.door??-1);
      f.block(b-1,.16,.2,C.trim,x,H-1.75,.06,'flank-string');for(let t=0;t<7;t++)f.block(.24,.08,.12,C.shade,x+(t-3)*(b-1.3)/7,H-1.92,.05,'flank-dentil');
      if(isDoor) {
        f.block(1.9,2.9,.08,C.door,x,1.75+.3,.04,'flank-door');f.ring(x,.6,1.9,3.3,.2,.14,.16,C.trim,'flank-door-surround');
        f.block(3,.6-base,1.6,C.step,x,(.6+base)/2,.95,'flank-door-landing',true);f.steps(x,2.6,1.75,3.1,.6,-.35,C.step,'flank-door-step');
        for(const s of [-1,1])f.beam([x+s*1.35,1.5,1.7],[x+s*1.25,.6,3.05],.05,'#30332f','flank-door-rail');
      } else {
        f.sash(x,1.9,2.25,5.4,{cols:4,rows:4,frame:'#c9b996',glass:glassOf(0x8a8f78),z:.02,arch:true,fan:8,band:.09});
        f.ring(x,1.9+5.4-1.125-.02,2.45,1.225,.2,.16,.16,C.trim,'flank-arch-hood',12);
      }
    }
  }
  return root;
}
