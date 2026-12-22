// A brick campanile: stone-studded base courses, slit windows, open bronze
// clock dials ringed with bulbs, and an arcaded belfry with its bells on show
// beneath a corbelled cornice and a red tile roof.
import * as THREE from 'three';
import {nightMat} from './kit.js';
import {surfaceMaterial} from './materials.js';
import {assembler,archPath,rectPath,outline} from './assembly.js';
import {lettering} from './lettering.js';

const C={stone:'#ddceb0',dark:'#241f1c',bronze:'#8a7038',bell:'#6f6a4c',iron:'#2f3233',door:'#5a2f2a',concrete:'#c3bcab'};

export function buildBellTower(spec,ground={}) {
  const root=new THREE.Group();root.name='bell-tower';
  const {width:W=4.46,belt=17.2,eave=21.35,roofRise=1.55,clockY=15,slits=[6.3,11.2],door='+u'}=spec,h=W/2;
  const brick=surfaceMaterial('brick',spec.brick??'#a9664c'),soldier='#8f523e',tile=surfaceMaterial('shingles',spec.tile??'#b5573a');
  const base=Math.min(-.6,...[[-h,-h],[h,-h],[h,h],[-h,h]].map(([u,v])=>(ground.heightAt?.(u*1.5,v*1.5)??0)))-.4;
  const all=assembler(root,'bell-tower');
  all.block(W+.75,.3-base,W+.75,C.concrete,0,(.3+base)/2,0,'plinth',true);
  all.block(W,belt-.3,W,brick,0,(belt+.3)/2,0,'shaft',true);
  const F=[['+u',1,0],['-u',-1,0],['+v',0,1],['-v',0,-1]];
  for(const [key,nx,nz] of F) {
    const k=all.facing(nx*h,0,nz*h,nx,nz),front=key===door;
    // Base courses: soldiers in threes between small square stones.
    for(const [y,sh] of [[.72,.3],[3.05,.36]]) {
      if(front&&y>2){}
      for(const e of [-1,1])k.block(W+.03,.05,.03,soldier,0,y+e*(sh/2+.05),.012,'course');
      const n=9;for(let i=0;i<n;i++){const x=-W/2+W*(i+.5)/n;if(front&&Math.abs(x)<1.15)continue;k.block(.2,.2,.05,C.stone,x,y,.02,'course-stone');for(const o of [-.19,-.25,.19])if(Math.abs(x+o)<W/2-.05)k.block(.045,sh,.035,soldier,x+o,y,.015,'course-soldier');}
    }
    for(const y of slits) {
      k.add(new THREE.ShapeGeometry(archPath(0,y-.72,.3,1.45,THREE.Shape),8).translate(0,0,.012),C.dark,'slit');
      k.ring(0,y-.72,.3,1.45,.1,.05,.06,soldier,'slit-surround',8);k.block(.5,.14,.12,C.stone,0,y-.8,.05,'slit-sill');
      for(let i=0;i<6;i++)k.block(.28,.035,.05,'#7d6a58',0,y-.6+i*.2,.03,'slit-louvre');
      for(const s of [-1,1])for(const o of [-.55,.45])k.block(.09,.09,.04,C.stone,s*.62,y+o,.015,'slit-stud');
    }
    if(front) {
      k.add(new THREE.ShapeGeometry(archPath(0,.35,1.5,3.2,THREE.Shape),12).translate(0,0,.012),C.dark,'doorway');
      for(const [i,c] of [[0,'#9b5a44'],[1,'#b57359'],[2,'#9b5a44']].values())k.ring(0,2.8-.001+0,1.5+i*.36,.75+i*.18,.17,.1+.05*i,.14+.05*i,c,'door-arch',14);
      for(const s of [-1,1])for(const i of [0,1,2]){k.block(.17,2.45,.12+.05*i,i%2?'#b57359':'#9b5a44',s*(.835+i*.18),1.575,.04+.025*i,'door-jamb');}
      for(const s of [-1,1])k.block(.6,.14,.3,C.stone,s*1.02,2.78,.12,'door-impost');
      k.block(1.44,2.3,.08,C.door,0,1.5,.05,'door');for(let i=-3;i<=3;i++)k.block(.02,2.25,.03,'#3a1d1a',i*.2,1.5,.1,'door-board');
      const sign=lettering(['The','Miller','Bell Tower'],.98,.5,{bg:'#1d1c1b',fg:'#e2c98a'});sign.position.set(0,2.98,.08);sign.name='bell-tower-sign';k.parent.add(sign);
      k.block(1.9,.16,.9,C.concrete,0,.38,.42,'door-step',true);k.steps(0,2.1,.85,1.9,.3,Math.min(0,ground.heightAt?.(nx*(h+1.5),nz*(h+1.5))??0),C.concrete,'steps',{base});
    }
    // Clock: open bronze dial, bar numerals, hands and a ring of lamps.
    const R=1.02,bulb=nightMat('#d8b98a','#ff8a2a',7);
    k.add(new THREE.TorusGeometry(R,.085,6,40).translate(0,clockY,.14),'#3a3026','dial-rim');k.add(new THREE.TorusGeometry(R*.68,.03,5,32).translate(0,clockY,.14),'#3a3026','dial-rim');
    for(let i=0;i<60;i+=1)if(i%5){const a=i*Math.PI/30;k.block(.022,.07,.03,C.bronze,Math.sin(a)*R*.95,clockY+Math.cos(a)*R*.95,.14,'dial-minute').rotation.z=-a;}
    for(let i=0;i<12;i++) {
      const a=i*Math.PI/6,s=Math.sin(a),c=Math.cos(a);
      for(const o of i%3?[0]:[-.05,.05]){k.block(.085,.3,.05,'#e2cf98',s*R*.84+c*o,clockY+c*R*.84-s*o,.14,'dial-numeral').rotation.z=-a;}
      k.add(new THREE.SphereGeometry(.075,8,6).translate(s*(R+.12),clockY+c*(R+.12),.16),bulb,'clock-bulb');
    }
    for(const [turn,len,w] of [[10.15/12,.5,.085],[9/60,.8,.06]]){const a=turn*Math.PI*2;k.beam([-Math.sin(a)*.16,clockY-Math.cos(a)*.16,.19],[Math.sin(a)*len,clockY+Math.cos(a)*len,.19],w,'#e2cf98','clock-hand',false,.03);}
    k.add(new THREE.CylinderGeometry(.09,.09,.1,10).rotateX(Math.PI/2).translate(0,clockY,.17),C.bronze,'clock-hub');
    // Belfry side: four arches on slim columns between brick corner piers.
    k.block(W+.3,.34,.35,C.stone,0,belt,-.02,'belt',true);k.block(W+.44,.1,.42,C.stone,0,belt+.2,-.02,'belt-cap');
    const pier=.72,span=W-2*pier,n=4,p=span/n,sill=belt+.25,spring=sill+2.25,crown=p*.84/2,top=eave-.95;
    const wall=outline(-W/2,sill,W/2,top);wall.holes.push(rectPath(0,sill-.01,0.001,0.001));wall.holes.length=0;
    const s=new THREE.Shape();s.moveTo(-W/2,sill);s.lineTo(-span/2,sill);s.lineTo(-span/2,spring);
    for(let i=0;i<n;i++){const c=-span/2+p*(i+.5);s.lineTo(c-crown,spring);s.absarc(c,spring,crown,Math.PI,0,true);s.lineTo(c+crown,spring);}
    s.lineTo(span/2,spring);s.lineTo(span/2,sill);s.lineTo(W/2,sill);s.lineTo(W/2,top);s.lineTo(-W/2,top);s.closePath();
    k.plate(s,.5,0,brick,'belfry-wall',true,8);
    for(let i=0;i<n;i++){const c=-span/2+p*(i+.5);k.ring(c,spring,crown*2,crown,.1,.05,.09,'#b9775c','belfry-arch',8);}
    for(let i=0;i<=n;i++) {
      const x=-span/2+p*i+(i===0?.1:i===n?-.1:0),z=-.24;
      k.add(new THREE.CylinderGeometry(.095,.115,2.25-.42,10).translate(x,sill+.2+(2.25-.42)/2,z),C.stone,'belfry-column',i%2===0);
      k.block(.3,.12,.36,C.stone,x,sill+.06,z,'belfry-column-base');k.add(new THREE.CylinderGeometry(.13,.15,.1,10).translate(x,sill+.16,z),C.stone,'belfry-column-base');
      k.add(new THREE.CylinderGeometry(.19,.1,.16,8).translate(x,spring-.18,z),C.stone,'belfry-capital');k.block(.36,.1,.46,C.stone,x,spring-.05,z,'belfry-capital');
    }
    k.rod([-span/2,sill+.95,-.34],[span/2,sill+.95,-.34],.025,C.iron,'belfry-rail',5);
    k.block(W+.06,.09,.06,C.stone,0,top-.12,.03,'belfry-string');
    // Corbel table: a row of little round arches on stone consoles.
    const m=10,q=(W+.3)/m,y0=top+.02,t=new THREE.Shape();t.moveTo(-(W+.3)/2,y0+.72);t.lineTo(-(W+.3)/2,y0+.2);
    for(let i=0;i<m;i++){const c=-(W+.3)/2+q*(i+.5);t.lineTo(c-q*.36,y0+.2);t.absarc(c,y0+.2,q*.36,Math.PI,0,true);}
    t.lineTo((W+.3)/2,y0+.2);t.lineTo((W+.3)/2,y0+.72);t.closePath();
    k.plate(t,.2,.2,'#b9775c','corbel-table',false,6);
    for(let i=0;i<=m;i++)k.block(.12,.26,.2,C.stone,Math.max(-W/2-.05,Math.min(W/2+.05,-(W+.3)/2+q*i)),y0+.1,.1,'corbel');
    k.block(W+.62,.14,.4,C.stone,0,y0+.79,.12,'cornice',true);
    for(let i=0;i<15;i++)k.block(.14,.13,.34,'#8b4a34',-(W+.7)/2+(W+.7)*(i+.5)/15,y0+.9,.36,'tile-end');
  }
  // Belfry floor, dark ceiling, bell frame and ten bells in two ranks.
  all.block(W-.3,.2,W-.3,'#7a7468',0,belt+.14,0,'belfry-floor',true);
  all.block(W-.2,.12,W-.2,nightMat('#5d4a3a','#ffb765',.9),0,eave-1,0,'belfry-ceiling');all.block(W,.8,W,brick,0,eave-.5,0,'belfry-head',true);
  const bell=(x,y,z,r)=>{const p=[[.0,1.02],[.3,1.0],[.42,.86],[.5,.5],[.66,.2],[.95,.03],[1,0],[.86,.02]].map(([a,b])=>new THREE.Vector2(a*r,b*r*1.35));all.add(new THREE.LatheGeometry(p,16).translate(x,y-r*1.35,z),nightMat(C.bell,'#ffb45a',.5),'bell');all.block(r*.35,.16,.12,C.iron,x,y+.06,z,'bell-yoke');};
  const top=belt+3.0;for(const z of [-.75,.75]){all.block(3.3,.14,.14,C.iron,0,top,z,'bell-beam');all.block(3.3,.12,.12,C.iron,0,top-1.35,z,'bell-beam');}
  for(const x of [-1.5,1.5])for(const z of [-.75,.75])all.block(.13,2.8,.13,C.iron,x,belt+1.6,z,'bell-frame');
  bell(0,top-.12,-.05,.78);all.block(.14,.14,1.6,C.iron,0,top,0,'bell-beam');
  for(const z of [-.75,.75])for(const [x,r] of [[-1.05,.42],[1.05,.38],[0,.3]]){if(x||z>0)bell(x,top-.12,z*(x?1:1.35),x?r:.22);bell(x*.95,top-1.45,z,r*.72);}
  // Four-sided tile roof with hip tiles and an iron finial.
  const E=h+.5,a=eave-.02,apex=eave+roofRise;
  const g=new THREE.BufferGeometry(),P=[[-E,-E],[E,-E],[E,E],[-E,E]],v=[];
  for(let i=0;i<4;i++){const p=P[i],q=P[(i+1)%4];v.push(q[0],a,q[1],p[0],a,p[1],0,apex,0);v.push(p[0],a,p[1],q[0],a,q[1],0,a-.01,0);}
  g.setAttribute('position',new THREE.Float32BufferAttribute(v,3));g.computeVertexNormals();all.add(g,tile,'roof',true);
  for(const p of P)all.rod([p[0],a+.02,p[1]],[0,apex+.03,0],.085,'#a34a30','roof-hip',6);
  for(let i=0;i<4;i++){const p=P[i],q=P[(i+1)%4];all.beam([p[0],a-.04,p[1]],[q[0],a-.04,q[1]],.1,'#8b4a34','eave',true,.12);}
  // Rolled tile courses run up each slope.
  for(let i=0;i<4;i++){const p=P[i],q=P[(i+1)%4];for(let j=1;j<14;j++){const t=j/14,x=p[0]+(q[0]-p[0])*t,z=p[1]+(q[1]-p[1])*t,s=1-Math.abs(2*t-1),mx=(p[0]+q[0])/2,mz=(p[1]+q[1])/2;all.rod([x,a+.03,z],[x-mx*s,a+.03+(apex-a)*s,z-mz*s],.035,'#bd6444','roof-roll',4);}}
  all.add(new THREE.SphereGeometry(.16,10,8).translate(0,apex+.14,0),'#6b5a3a','finial');all.rod([0,apex,0],[0,apex+1.9,0],.03,C.iron,'finial-rod');all.add(new THREE.SphereGeometry(.07,8,6).translate(0,apex+1.0,0),'#6b5a3a','finial');
  return root;
}
