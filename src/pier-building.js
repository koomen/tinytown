// Shingled lakeside pavilion: a broad low hip roof on bracketed rafter tails,
// white posts carrying a clerestory over deep porches on both long sides, and
// flat-roofed glazed rooms at the ends.
import * as THREE from 'three';
import {nightMat} from './kit.js';
import {surfaceMaterial} from './materials.js';
import {assembler,glassOf} from './assembly.js';

const C={white:'#f1efe6',floor:'#b9b5a8',roof:'#6a6c69',door:'#e9e6da',dark:'#33302c',bench:'#6b4a35'};

export function buildPierBuilding(spec,ground={}) {
  const root=new THREE.Group();root.name='pier-building';const k=assembler(root,'pier');
  const {hall:[hu,hv]=[9.1,5.95],end:[eu,ev]=[14.3,6.2],eave=5.55,overhang=.95,bays=7,block:bw=1.95,recess=2.3,wingH=3.45}=spec;
  const wall=surfaceMaterial('shingles',spec.wall??'#54402f'),y=(u,v)=>ground.heightAt?.(u,v)??0;
  const base=Math.min(-.5,...[[-eu,-ev],[eu,-ev],[eu,ev],[-eu,ev]].map(p=>y(...p)))-.3,cream=nightMat('#d8cfb8','#ffb765',.5);
  k.block(2*hu,.12-base,2*hv,C.floor,0,(.12+base)/2,0,'slab',true);
  // Core and the four solid corner blocks.
  k.block(2*hu-.1,eave,2*(hv-recess),wall,0,eave/2,0,'core',true);
  for(const s of [-1,1])for(const t of [-1,1])k.block(bw,eave,recess+.05,wall,s*(hu-bw/2),eave/2,t*(hv-recess/2-.02),'corner-block',true);
  const inner=2*(hu-bw),p=inner/bays,glass=glassOf(0x71807c),lit=glassOf(0x8b9285);
  for(const side of [-1,1]) {
    const f=k.facing(0,0,side*hv,0,side),g=k.facing(0,0,side*(hv-recess),0,side);
    f.block(inner,1.05,.3,wall,0,3.35,-.18,'apron',true);f.block(inner+.1,.16,.42,C.white,0,2.78,-.15,'porch-beam',true);
    f.block(inner,1.75,.22,C.white,0,4.72,-.22,'clerestory-wall',true);f.block(2*hu+.1,.42,.24,C.white,0,eave-.2,-.03,'frieze',true);
    f.block(inner,.08,recess,cream,0,2.86,-recess/2,'porch-ceiling');
    for(let i=0;i<bays;i++) {
      const x=-inner/2+p*(i+.5);f.sash(x,3.98,p-.62,.88,{cols:4,rows:1,frame:C.white,glass:lit,z:-.09,band:.07});
      // Casements stand open on the summer breeze.
      if((i*5+side+1)%3!==1)for(const s of [-1,1]){const o=f.facing(x+s*(p-.62)/2,4.42,.02,s*.86,.5);o.block(.42,.86,.03,glass,-s*.0,0,.2,'casement');for(const q of [-1,1])o.block(.45,.04,.05,C.white,0,q*.43,.2,'casement-frame');}
    }
    for(let i=0;i<=bays;i++) {
      const x=-inner/2+p*i,end=i===0||i===bays;if(end)continue;
      f.block(.3,eave-.3,.34,C.white,x,(eave-.3)/2+.1,.02,'post',true);f.block(.42,.55,.46,C.white,x,.38,.02,'post-base');f.block(.42,.14,.44,C.white,x,2.72,.04,'post-cap');
    }
    // Corner blocks carry a small square light under the eaves.
    for(const s of [-1,1]){f.sash(s*(hu-bw/2),4.2,.55,.6,{cols:1,rows:1,frame:C.white,glass:lit,z:.02,band:.09});}
    // Ground floor behind the posts.
    const kinds=side>0?['open','board','win','win','double','win','door']:['door','win','double','win','double','win','open'];
    kinds.forEach((kind,i)=>{
      const x=-inner/2+p*(i+.5);
      if(kind==='win')g.sash(x,.95,.9,1.45,{cols:2,rows:3,frame:C.white,glass,z:.02,band:.11});
      else if(kind==='board'){g.block(1.3,1.1,.08,C.white,x,1.6,.05,'notice-board');g.block(1.1,.9,.04,'#7d8f86',x,1.6,.1,'notice-sheet');}
      else {
        const w=kind==='door'?1:1.6;g.block(w+.26,2.45,.1,C.white,x,1.32,.03,'door-frame');
        if(kind==='open')g.block(w,2.25,.06,nightMat('#4a4038','#ffb25a',.9),x,1.24,.07,'open-door');
        else for(const o of w>1.2?[-.4,.4]:[0]){g.block(.7,1.9,.05,glass,x+o,1.32,.09,'french-door');for(let r=1;r<5;r++)g.block(.7,.03,.03,C.white,x+o,.37+r*.38,.13,'door-bar');g.block(.03,1.9,.03,C.white,x+o,1.32,.13,'door-bar');}
      }
    });
    for(const x of [-inner*.22,inner*.3]){g.block(1.9,.06,.42,C.bench,x,.57,.6,'porch-bench');for(const o of [-.8,.8])g.block(.08,.45,.4,C.dark,x+o,.33,.6,'porch-bench');g.block(1.9,.3,.05,C.bench,x,.92,.42,'porch-bench');}
    const bulb=nightMat('#fff3d8','#ffcf7d',6);
    for(let i=0;i<16;i++)f.add(new THREE.SphereGeometry(.055,6,5).translate(-hu+.4+(2*hu-.8)*i/15,eave-.12,overhang-.12),bulb,'eave-bulb');
  }
  for(const s of [-1,1]){const f=k.facing(s*hu,0,0,s,0);f.block(2*hv,.42,.2,C.white,0,eave-.2,.02,'frieze',true);for(const o of [-3.6,-1.3,1.3,3.6])f.sash(o,4.05,1.25,.8,{cols:2,rows:1,frame:C.white,glass:lit,z:.02,band:.08});}

  // Hip roof: a skirt to a nearly flat centre behind a white curb.
  const A=[hu+overhang,hv+overhang],B=[A[0]-3.55,A[1]-3.55],y0=eave+.05,y1=y0+(spec.roofRise??1.65),shingle=surfaceMaterial('shingles',spec.roofColor??C.roof);
  const R=([a,b])=>[[-a,-b],[a,-b],[a,b],[-a,b]],o=R(A),n=R(B),v=[],soffit=[];
  const tri=(list,...pts)=>{for(const q of pts)list.push(...q);};
  for(let i=0;i<4;i++){const j=(i+1)%4,P=(q,h)=>[q[0],h,q[1]];tri(v,P(o[j],y0),P(o[i],y0),P(n[i],y1),P(o[j],y0),P(n[i],y1),P(n[j],y1));}
  const geo=list=>{const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(list,3));g.computeVertexNormals();return g;};
  k.add(geo(v),shingle,'roof',true);
  k.block(2*B[0],.1,2*B[1],surfaceMaterial('membrane',0x5f6568),0,y1+.0,0,'roof-deck',true);
  for(const s of [-1,1]){k.block(2*B[0]+.12,.14,.12,C.white,0,y1+.06,s*B[1],'roof-curb');k.block(.12,.14,2*B[1]+.12,C.white,s*B[0],y1+.06,0,'roof-curb');}
  for(let i=0;i<4;i++)k.beam([o[i][0],y0+.03,o[i][1]],[n[i][0],y1+.03,n[i][1]],.16,'#5b5d5a','hip-cap',false,.07);
  k.block(2*A[0]-.05,.07,2*A[1]-.05,C.white,0,y0-.06,0,'soffit',true);
  for(let i=0;i<4;i++){const j=(i+1)%4;k.beam([o[i][0],y0-.05,o[i][1]],[o[j][0],y0-.05,o[j][1]],.16,C.white,'fascia',true,.09);}
  for(const s of [-1,1]) {
    for(let x=-hu;x<=hu+.01;x+=.7)k.block(.1,.16,overhang+.1,C.white,x,y0-.17,s*(hv+overhang/2),'rafter-tail');
    for(let z=-hv;z<=hv+.01;z+=.7)k.block(overhang+.1,.16,.1,C.white,s*(hu+overhang/2),y0-.17,z,'rafter-tail');
  }

  // End rooms.
  for(const s of [-1,1]) {
    const L=eu-hu+.05,c=s*(hu+L/2-.05);k.block(L,wingH-.2-base,2*ev,wall,c,(wingH-.2+base)/2,0,'end-room',true);
    k.block(L+.5,.44,2*ev+.6,C.white,c+s*.1,wingH-.1,0,'end-fascia',true);k.block(L+.6,.1,2*ev+.75,C.white,c+s*.1,wingH+.14,0,'end-crown',true);k.block(L+.3,.06,2*ev+.4,surfaceMaterial('membrane',0x5b6166),c,wingH+.18,0,'end-roof',true);
    const f=k.facing(s*eu,0,0,s,0);
    if(s>0) {
      f.block(10.6,2.35,.08,C.white,0,1.55,.02,'window-wall');
      for(const x of [-4.55,-3.5,-2.45,2.45,3.5,4.55])f.sash(x,.72,.86,1.75,{cols:3,rows:4,frame:C.white,glass:lit,z:.06,band:.07});
      for(const x of [-1.15,-.38,.38,1.15]){f.block(.66,2.15,.05,lit,x,1.3,.08,'french-door');for(let r=1;r<5;r++)f.block(.66,.03,.04,C.white,x,.22+r*.43,.11,'door-bar');for(const q of [-.34,0,.34])f.block(q?.07:.03,2.2,.05,C.white,x+q,1.3,.11,'door-bar');}
      f.block(3.4,.2,1.1,C.floor,0,.02,.55,'end-step',true);
    } else {
      for(const x of [-4.1,-.7,3.3]){f.block(1.15,2.35,.08,C.white,x,1.25,.02,'door-frame');f.block(.92,2.15,.05,C.door,x,1.18,.07,'door');f.block(.56,.7,.04,glass,x,1.65,.11,'door-light');}
      f.sash(-2.35,.45,1.25,2,{cols:2,rows:3,frame:C.white,glass:lit,z:.02,band:.11});f.block(.5,.6,.2,'#c9cbc5',1.5,1.3,.1,'fountain-box');
      for(const x of [-4.1,-.7,3.3])f.add(new THREE.SphereGeometry(.09,8,6).translate(x,2.65,.16),nightMat('#fff3d8','#ffc46a',7),'door-lamp');
    }
    for(const t of [-1,1]){const g=k.facing(c,0,t*ev,0,t);if(t<0){ // toward the street: one window by the lake court, a triple at the far end
      for(const x of s>0?[0]:[-1.12,0,1.12])g.sash(x,.75,.98,1.7,{cols:3,rows:4,frame:C.white,glass:lit,z:.03,band:.1});
    } else if(s>0){g.sash(-t*1.55,.8,.86,1.65,{cols:3,rows:4,frame:C.white,glass:lit,z:.03,band:.09});g.sash(t*1.55,.8,.86,1.65,{cols:3,rows:4,frame:C.white,glass:lit,z:.03,band:.09});for(const q of [-.36,.36]){g.block(.68,2.15,.05,lit,q,1.3,.05,'french-door');for(let r=1;r<5;r++)g.block(.68,.03,.04,C.white,q,.22+r*.43,.09,'door-bar');}for(const q of [-.74,0,.74])g.block(.09,2.25,.09,C.white,q,1.3,.06,'door-frame');g.block(1.6,.1,.1,C.white,0,2.44,.06,'door-frame');}else g.sash(0,.95,.95,1.4,{cols:3,rows:4,frame:C.white,glass:lit,z:.03,band:.11});}
  }
  // Timber pergola off the glazed room.
  if(spec.pergola) {
    const {u:[a,b],v:[c,d],height:H=2.75}=spec.pergola,wood='#e9e4d6';
    for(const u of [a+.3,b-.3])for(let i=0;i<4;i++){const v=c+.4+(d-c-.8)*i/3,low=y(u,v)-.1;k.block(.18,H-low,.18,wood,u,(H+low)/2,v,'pergola-post');}
    for(const u of [a+.3,b-.3])k.block(.14,.24,d-c,wood,u,H,(c+d)/2,'pergola-beam');
    const n=Math.round((d-c)/.55);for(let i=0;i<=n;i++)k.block(b-a+.3,.2,.09,wood,(a+b)/2,H+.2,c+(d-c)*i/n,'pergola-rafter');
    for(let i=0;i<9;i++)k.add(new THREE.SphereGeometry(.05,6,5).translate((a+b)/2+(i%2?1.2:-1.2),H-.06,c+.4+(d-c-.8)*i/8),nightMat('#fff3d8','#ffcf7d',6),'pergola-bulb');
  }
  return root;
}
