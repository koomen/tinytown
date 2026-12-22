// Carnahan–Jackson Garden, southwest of the Chautauqua Amphitheater.
// The geographic boundary/anchor live in the Chautauqua landmark sidecar.
// Small dimensions and planting placement are photo-based approximations.
import * as THREE from 'three';
import {box, mat, nightMat} from './kit.js';
import {batch, at} from './batch.js';
import {makeRng} from './rng.js';
import {drapeTriangles} from './landmark-drape.js';
import {boulder, dryWall, floweringShrub, dwarfConifer, japaneseMaple, fern, hosta, stoneLantern} from './garden-planting.js';
import {GARDEN_BRIDGE, GARDEN_LOOP, GARDEN_LOOP_WIDTH, distanceToPolyline} from './amphitheater-garden-grade.js';

const TAU=Math.PI*2;
const C={red:0x923c32,redLight:0xa94d3e,redDark:0x73342d,
  lightStone:0xb6b29c,darkStone:0x686f5c,flag:0xb6b2a1,mulch:0x6f5b49,water:0x547f76};
const BOULDER=['#99958a','#aaa494','#87857b','#a3947f','#8d9088','#b1aa9a'];
const LEDGE=['#8f8c80','#a19a89','#848277'];
const up=new THREE.Vector3(0,1,0);

// The mulched hollow, in garden coordinates: past the walk on every side, with
// a slot left for the stairs.
const MULCH=[[-5.75,-5.0],[-4.4,-7.0],[-1.6,-7.75],[1.7,-7.2],[4.4,-5.3],[5.1,-.9],[5.15,3.2],
  [4.8,6.5],[2.0,8.9],[-2.5,8.8],[-4.7,6.6],[-5.6,4.5],[-5.6,2.4],[-3.9,2.4],[-3.9,.4],[-5.75,.4]];
// Three natural pools, highest first; `drop` is the level above the hollow.
const POOLS=[{u:-1.6,v:-3.72,ru:.62,rv:.5,drop:.78},{u:-1.52,v:-2.2,ru:.74,rv:.6,drop:.51},{u:-1.52,v:-.42,ru:.8,rv:.76,drop:.21}];
const RILL=[[-1.36,.2],[-.98,.72],[-.35,1.12],[.25,1.34],[.95,1.5],[1.65,1.74],[2.2,2.1]];
// [u, v, radius, kind, colour or height]
const PLANTS=[
  [1.95,-5.35,.82,'rhododendron','#b765b4'],[2.75,-3.75,.9,'rhododendron','#a95db2'],[3.45,-2.05,.78,'rhododendron',null],
  [3.95,3.75,.85,'rhododendron','#c46fae'],[3.35,5.55,.9,'rhododendron','#b765b4'],[.35,-6.35,.62,'rhododendron',null],
  [-1.2,7.15,.75,'rhododendron',null],[1.55,-2.75,.46,'azalea','#cf4236'],[1.75,4.45,.5,'azalea','#d2483a'],
  [1.95,6.95,.66,'azalea','#cc3f39'],[-5.15,-4.1,.5,'azalea','#d2483a'],[-5.2,-2.55,.52,'azalea','#d98aa6'],
  [-5.2,-1.0,.48,'azalea','#cf4236'],[-5.05,3.5,.5,'azalea','#d98aa6'],[-4.35,5.65,.55,'azalea','#cf4236'],
  [-3.55,-6.45,.55,'azalea','#d98aa6'],[-1.65,-7.0,.55,'azalea','#cf4236'],
  [3.95,.15,.72,'cypress',1.9],[.3,7.7,.55,'conifer',1.5],[-3.0,7.3,.6,'conifer',1.7],[-1.35,3.2,.68,'maple',1.35]];
const FERNS=[[-.98,-4.2,.2],[-2.22,-4.12,.2],[-2.35,1.2,.34],[-.75,1.95,.36],[-2.25,2.45,.3],[1.35,.85,.36],[2.75,1.7,.38],[1.45,2.6,.34],[1.55,-.65,.34],
  [-2.5,-2.95,.22],[-.62,-1.32,.22],[-2.52,-1.35,.22],[2.45,2.95,.32],[-.72,-3.05,.22],[1.35,-4.15,.32]];
const HOSTAS=[[-.85,3.75,.33],[-1.6,3.92,.26],[2.35,-.55,.4],[2.9,.75,.36],[2.6,4.35,.4],[1.2,5.75,.36],[-2.75,5.9,.34],[-.55,6.2,.34],[2.3,-1.6,.34]];
const LANTERNS=[{u:-1.95,v:1.75,sides:4,scale:.92,turn:.8},{u:1.6,v:-1.55,sides:6,scale:.95,turn:.2}];

// Outline of a pool as a multiple of its half-widths.
const shore=(i,a)=>1+.075*Math.sin(2*a+i*2.1)+.05*Math.sin(3*a+1.3+i);
// Rough signed distance to that outline, negative in the water.
const beyond=(p,i,u,v)=>{
  const x=(u-p.u)/p.ru,y=(v-p.v)/p.rv,q=Math.hypot(x,y);
  return (q-shore(i,Math.atan2(y,x)))*(p.ru+p.rv)/2;
};
const smoothRing=ring=>{
  for(let k=0;k<2;k++)ring=ring.flatMap((p,i)=>{const q=ring[(i+1)%ring.length];return[.2,.8].map(t=>[p[0]+(q[0]-p[0])*t,p[1]+(q[1]-p[1])*t]);});
  return ring;
};

export function buildAmphitheaterGarden(feature, grade=()=>0, grid=null) {
  const root=new THREE.Group();root.name='carnahan-jackson-garden';
  const spec=feature.garden||{},anchor=spec.position;
  if(!anchor?.every(Number.isFinite)||anchor.length!==2)return root;
  const [x,z]=anchor,angle=spec.angle||0,c=Math.cos(angle),s=Math.sin(angle);
  const base=grade(x,z);root.position.set(x,base,z);root.rotation.y=angle;
  const ground=(u,v)=>grade(x+c*u+s*v,z-s*u+c*v)-base;
  const add=(geometry,color,name,coarse=true)=>{
    const mesh=new THREE.Mesh(geometry,typeof color==='object'?color:mat(color));
    mesh.name=name;mesh.castShadow=true;mesh.receiveShadow=true;
    if(coarse)mesh.userData.streamCoarse=true;
    root.add(mesh);return mesh;
  };
  const block=(w,h,d,color,u,y,v,name,coarse=true)=>{
    const mesh=box(w,h,d,color,u,y,v);mesh.name=name;
    mesh.castShadow=true;mesh.receiveShadow=true;
    if(coarse)mesh.userData.streamCoarse=true;root.add(mesh);return mesh;
  };
  const rod=(a,b,r,color,name,coarse=true)=>{
    const aa=new THREE.Vector3(...a),bb=new THREE.Vector3(...b),axis=bb.clone().sub(aa);
    const mesh=add(new THREE.CylinderGeometry(r,r,axis.length(),6),color,name,coarse);
    mesh.position.copy(aa.add(bb).multiplyScalar(.5));
    mesh.quaternion.setFromUnitVectors(up,axis.normalize());return mesh;
  };
  const slab=(points,top,color,name,coarse=true,supported=false)=>{
    const shape=new THREE.Shape(points.map(([u,v])=>new THREE.Vector2(u,-v)));
    const geo=new THREE.ExtrudeGeometry(shape,{depth:.12,bevelEnabled:false});
    geo.rotateX(-Math.PI/2); // shape y=-v becomes local z=v
    const p=geo.attributes.position;
    for(let i=0;i<p.count;i++) {
      const u=p.getX(i),v=p.getZ(i),bottom=top(u,v);
      p.setY(i,supported&&p.getY(i)<.01?Math.min(ground(u,v)-.025,bottom):bottom+p.getY(i));
    }
    geo.computeVertexNormals();return add(geo,color,name,coarse);
  };

  // Every bare patch of the hollow is dark mulch, draped on the town's terrain.
  const bark=smoothRing(MULCH),flat=THREE.ShapeUtils.triangulateShape(bark.map(([u,v])=>new THREE.Vector2(u,-v)),[]).flat();
  const drape=drapeTriangles(bark.map(([u,v])=>[x+c*u+s*v,z-s*u+c*v]),flat,grade,grid,.05);
  for(let i=0;i<drape.positions.length;i+=3) {
    const dx=drape.positions[i]-x,dz=drape.positions[i+2]-z;
    drape.positions[i]=c*dx-s*dz;drape.positions[i+2]=s*dx+c*dz;
    // Tuck it under the flags so none of it can show through them.
    drape.positions[i+1]-=base+(distanceToPolyline(GARDEN_LOOP,drape.positions[i],drape.positions[i+2])<GARDEN_LOOP_WIDTH/2?.03:0);
  }
  const bed=new THREE.BufferGeometry();
  bed.setAttribute('position',new THREE.Float32BufferAttribute(drape.positions,3));
  bed.setIndex(drape.indices);bed.computeVertexNormals();
  add(bed,C.mulch,'garden-planting-bed').castShadow=false;

  const rng=makeRng(`garden:${feature.id}`),bridge=GARDEN_BRIDGE;
  // Boulders and ledges: the big ones also stand for the rockery from afar.
  const rocks=batch(),pebbles=batch(),stones=[];
  const stone=(u,v,y,size,{ledge=false,...options}={})=>{
    const big=Math.max(size[0],size[2])>.27;
    boulder(big?rocks:pebbles,rng,[u,y,v],size,rng.pick(ledge?LEDGE:BOULDER),{detail:big&&!ledge?2:1,...options});
    stones.push({u,v,r:Math.max(size[0],size[2])});
  };
  const walkClear=(u,v)=>distanceToPolyline(GARDEN_LOOP,u,v)-GARDEN_LOOP_WIDTH/2;

  // Three still pools step down a rockery. `floor` is the highest ground under
  // them, so no pool can sink into the hollow.
  const floor=Math.max(...POOLS.flatMap(p=>Array.from({length:12},(_,i)=>
    ground(p.u+Math.cos(i*TAU/12)*(p.ru+.2),p.v+Math.sin(i*TAU/12)*(p.rv+.2)))))+.05;
  const pools=POOLS.map(p=>({...p,r:Math.max(p.ru,p.rv)})),levels=pools.map(p=>floor+p.drop);
  root.userData.garden={anchor:[...anchor],poolCount:3,pools,waterLevels:levels.map(v=>v+base),
    source:feature.source,reference:'User garden photograph, 2026-09-13'};
  const edge=(p,i,a,scale=1)=>[p.u+Math.cos(a)*p.ru*shore(i,a)*scale,p.v+Math.sin(a)*p.rv*shore(i,a)*scale];
  const inPool=(u,v,pad=0)=>pools.some((p,i)=>beyond(p,i,u,v)<pad);
  const channel=floor+.075;
  const rill=new THREE.CatmullRomCurve3(RILL.map(([u,v])=>new THREE.Vector3(u,0,v)));
  const rillPath=rill.getSpacedPoints(24).map(p=>[p.x,p.z]);
  const rillWidth=t=>.17+.05*Math.sin(t*9)+.05*t;

  // The mulched bank under the rockery: from the walk's inner edge up to each
  // pool, falling away outside it.
  const bank=(u,v)=>{
    const low=ground(u,v)+.055,room=Math.min(walkClear(u,v),bridge.u-bridge.width/2-.04-u);
    let y=low;
    pools.forEach((p,i)=>{y=Math.max(y,levels[i]-.06-1.15*Math.max(0,beyond(p,i,u,v)));});
    y=Math.min(y,low+1.9*Math.max(0,room));
    pools.forEach((p,i)=>{if(beyond(p,i,u,v)<.06)y=Math.min(y,levels[i]-.1);});
    if(distanceToPolyline(rillPath,u,v)<.34)y=Math.min(y,channel-.09);
    return y;
  };
  const inner=[];
  for(let i=0;i<GARDEN_LOOP.length;i+=2) {
    const p=GARDEN_LOOP[Math.max(0,i-1)],q=GARDEN_LOOP[Math.min(GARDEN_LOOP.length-1,i+1)],l=Math.hypot(q[0]-p[0],q[1]-p[1]);
    inner.push([GARDEN_LOOP[i][0]+(q[1]-p[1])/l*(GARDEN_LOOP_WIDTH/2-.03),GARDEN_LOOP[i][1]-(q[0]-p[0])/l*(GARDEN_LOOP_WIDTH/2-.03)]);
  }
  for(let v=3;v>-.4;v-=.32)inner.push([bridge.u-bridge.width/2-.02,v]);
  const slope=batch(),rings=9,spot=(i,k)=>{
    const [u,v]=inner[i%inner.length],t=k/rings,U=u+(-1.55-u)*t,W=v+(Math.max(-3.7,Math.min(3.4,v))-v)*t;
    return new THREE.Vector3(U,bank(U,W),W);
  };
  for(let i=0;i<inner.length;i++)for(let k=0;k<rings;k++) {
    const [p,q,r,o]=[spot(i,k),spot(i+1,k),spot(i+1,k+1),spot(i,k+1)];
    for(const t of [[p,q,r],[p,r,o]]) {
      const n=t[1].clone().sub(t[0]).cross(t[2].clone().sub(t[0]));
      if(n.length()>1e-6)slope.triangle(t[0],n.y>0?t[1]:t[2],n.y>0?t[2]:t[1],C.mulch);
    }
  }
  root.add(slope.mesh('garden-rockery-bank'));

  const water=mat(C.water,{roughness:.33,metalness:.12});
  const upward=(points,index)=>{
    const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(points.flat(),3));
    g.setIndex(index);g.computeVertexNormals();return g;
  };
  pools.forEach((p,i)=>{
    const level=levels[i],foot=Math.min(ground(p.u,p.v),level-.3)-.12,n=36,ringAt=(y,scale)=>Array.from({length:n},(_,k)=>{
      const [u,v]=edge(p,i,k*TAU/n,scale);return[u,y,v];});
    // Exactly three horizontal water surfaces.
    const disc=add(upward([[p.u,level,p.v],...ringAt(level,1.04)],
      Array.from({length:n},(_,k)=>[0,1+(k+1)%n,1+k]).flat()),water,'garden-splash-pool');
    disc.castShadow=false;disc.userData.poolIndex=i;
    // A dark stone lining closes the pool behind its boulders.
    add(upward([...ringAt(foot,1.1),...ringAt(level+.015,1.06)],
      Array.from({length:n},(_,k)=>{const j=(k+1)%n;return[k,n+k,n+j,k,n+j,j];}).flat()),C.darkStone,'garden-pool-wall');
    const next=pools[i+1],previous=pools[i-1];
    const outlet=next?Math.atan2(next.v-p.v,next.u-p.u):Math.atan2(RILL[0][1]+.2-p.v,RILL[0][0]+.06-p.u);
    const inlet=previous?Math.atan2(previous.v-p.v,previous.u-p.u):null;
    const near=(a,b,d)=>b!==null&&Math.abs(Math.atan2(Math.sin(a-b),Math.cos(a-b)))<d;
    // Rounded stones shoulder to shoulder round the water, big and small.
    for(let a=rng.range(0,.3),first=a,k=0;a<first+TAU-.18;k++) {
      const size=k%3===1?rng.range(.27,.34):rng.range(.17,.25),reach=(p.ru+p.rv)/2,half=size*.8/reach;a+=half;
      if(a<first+TAU&&!near(a,outlet,next?.52:.36)&&!near(a,inlet,.5)) {
        const [u,v]=edge(p,i,a,1+size*.55/reach);
        if(walkClear(u,v)>size+.02&&u+size<bridge.u-bridge.width/2-.06)stone(u,v,level-.02,[size,size*rng.range(.6,.85),size*rng.range(.75,.95)]);
        else {const [m,o]=edge(p,i,a,1.1);stone(m,o,level-.03,[.17,.13,.16]);}
      }
      a+=half*.9;
    }
    // A flat ledge bridges the drop to the next pool, on stacked risers.
    if(next) {
      const [u,v]=edge(p,i,outlet,1),[m,o]=edge(next,i+1,Math.atan2(p.v-next.v,p.u-next.u),1),mid=[(u+m)/2,(v+o)/2];
      stone(mid[0],mid[1]-.03,level-.035,[.44,.085,.3],{ledge:true,turn:.1});
      for(const side of [-1,1])stone(mid[0]+side*.46,mid[1]+.02,level-.06,[.25,.22,.24]);
      for(const side of [-1,0,1])stone(mid[0]+side*.3,mid[1]+.12,levels[i+1]+.05,[.2,.17,.15],{ledge:true});
    }
  });
  // A small memorial plaque on a boulder behind the upper pool faces the walk.
  const [pu,pv]=[-1.55,-4.6];
  stone(pu,pv,ground(pu,pv)+.26,[.33,.36,.2],{turn:0});
  const plaque=block(.3,.19,.035,0x665b43,pu,ground(pu,pv)+.33,pv-.185,'garden-memorial-plaque',false);
  plaque.rotation.x=.2;
  // Tumbled stones hold the bank below the upper pools.
  for(const [offset,size] of [[.24,.2],[.42,.2],[.6,.19],[.82,.22]])pools.forEach((p,i)=>{
    if(i===2&&offset>.5)return;
    for(let a=rng.range(0,.4),end=a+TAU-.2;a<end;a+=size*1.6/((p.ru+p.rv)/2+offset)) {
      const k=size*rng.range(.8,1.25),scale=1+offset/((p.ru+p.rv)/2),[u,v]=edge(p,i,a,scale);
      if(inPool(u,v,k*.7)||walkClear(u,v)<k+.01||u+k>bridge.u-bridge.width/2-.04||distanceToPolyline(rillPath,u,v)<k+.24)continue;
      if(stones.some(o=>Math.hypot(o.u-u,o.v-v)<(o.r+k)*.5))continue;
      stone(u,v,bank(u,v)+k*.18,[k,k*rng.range(.6,.8),k*rng.range(.75,.95)]);
    }
  });

  // More are stacked up the steep face that rises straight from the walk.
  for(const [inset,size] of [[.2,.19],[.4,.2],[.58,.17]])for(let i=2,next=0,run=0;i<GARDEN_LOOP.length-2;i++) {
    const p=GARDEN_LOOP[i-1],q=GARDEN_LOOP[i+1],l=Math.hypot(q[0]-p[0],q[1]-p[1]);run+=l/2;
    const u=GARDEN_LOOP[i][0]+(q[1]-p[1])/l*(GARDEN_LOOP_WIDTH/2+inset),v=GARDEN_LOOP[i][1]-(q[0]-p[0])/l*(GARDEN_LOOP_WIDTH/2+inset);
    if(run<next||v>-.9||bank(u,v)-ground(u,v)<.12)continue;
    const k=size*rng.range(.8,1.15);
    if(walkClear(u,v)<k-.02||inPool(u,v,k*.25)||stones.some(o=>Math.hypot(o.u-u,o.v-v)<(o.r+k)*.45))continue;
    stone(u,v,bank(u,v)+k*.1,[k,k*rng.range(.7,.9),k*rng.range(.8,.95)]);next=run+k*1.3;
  }

  // A shallow rill leaves the lowest pool, slips under the bridge and is lost
  // among the boulders beyond it.
  const side=(i,w)=>{
    const p=rillPath[Math.max(0,i-1)],q=rillPath[Math.min(24,i+1)],l=Math.hypot(q[0]-p[0],q[1]-p[1]);
    return[rillPath[i][0]-(q[1]-p[1])/l*w,rillPath[i][1]+(q[0]-p[0])/l*w];
  };
  const strip=rows=>{
    const w=rows[0].length;
    return upward(rows.flat(),rows.slice(1).flatMap((_,i)=>Array.from({length:w-1},(_,k)=>{
      const a=i*w+k;return[a,a+w+1,a+1,a,a+w,a+w+1];}).flat()));
  };
  add(strip(rillPath.map((_,i)=>[-.42,-.03,.06,-.06,.03,.42].map((d,k)=>{
    const half=rillWidth(i/24),w=k<3?-half+(k===2?.06:d):half+(k===3?-.06:d),[u,v]=side(i,-w);
    return[u,k===0||k===5?ground(u,v)-.03:k===2||k===3?channel-.09:channel+.03,v];}))),0x736d5c,'garden-rill-bed');
  add(strip(rillPath.map((_,i)=>[-1,1].map(e=>{const [u,v]=side(i,-e*rillWidth(i/24));return[u,channel,v];}))),water,'garden-rill-water').castShadow=false;
  for(const e of [-1,1])for(let t=.05;t<.97;) {
    const i=Math.round(t*24),under=Math.abs(rillPath[i][0]-bridge.u)<bridge.width/2+.14;
    const k=under?.13:rng.range(.15,.27),[u,v]=side(i,-e*(rillWidth(i/24)+k*.6));
    if(!inPool(u,v,k*.4))stone(u,v,channel-.02,[k,k*(under?.5:.7),k*.85]);
    t+=k*1.75/rill.getLength();
  }
  // The largest boulders lie in the mulch east of the bridge, as in the
  // garden's published photograph.
  for(const [u,v,k,h=.68] of [[2.5,2.2,.42],[2.2,2.55,.34],[2.62,1.45,.3],[1.75,1.12,.34],[1.55,2.4,.36],[2.05,1.35,.24],
    [1.3,3.1,.27],[3.05,2.5,.36],[3.2,1.75,.26],[1.3,.45,.3],[1.85,.3,.42,.42],[2.0,3.1,.4,.4],[2.75,3.2,.24],[2.35,-2.55,.3],[1.25,-4.75,.26],
    [-2.05,1.15,.22],[-.65,2.6,.28],[-2.05,3.0,.2],[-.75,3.2,.2],[4.35,1.5,.32],[2.5,6.1,.3],[-2.2,6.45,.3]])
    stone(u,v,ground(u,v)+.05+k*h*.42,[k,k*h,k*rng.range(.78,.95)]);
  root.userData.garden.stones=stones;

  // Low dry-stone walls hold the slope behind the walk, either side of the stairs.
  const steps0=[-1,1].map(e=>1.4+e*1.0);
  const wallLine=[];
  for(let i=1;i<GARDEN_LOOP.length-1;i++) {
    const p=GARDEN_LOOP[i-1],q=GARDEN_LOOP[i+1],l=Math.hypot(q[0]-p[0],q[1]-p[1]);
    wallLine.push([GARDEN_LOOP[i][0]-(q[1]-p[1])/l*.98,GARDEN_LOOP[i][1]+(q[0]-p[0])/l*.98]);
  }
  const wall=batch(),wallStones=batch();
  for(const run of [wallLine.filter(([u,v])=>u<-.2&&v<steps0[0]),wallLine.filter(([u,v])=>u<-.6&&v>steps0[1])]) {
    const d=[0];for(let i=1;i<run.length;i++)d.push(d[i-1]+Math.hypot(run[i][0]-run[i-1][0],run[i][1]-run[i-1][1]));
    const locate=t=>{let i=1;while(i<run.length-1&&d[i]<t)i++;const [p,q]=[run[i-1],run[i]],f=(t-d[i-1])/(d[i]-d[i-1]||1);
      return[p[0]+(q[0]-p[0])*f,p[1]+(q[1]-p[1])*f,Math.atan2(-(q[1]-p[1]),q[0]-p[0])];};
    dryWall(wall,wallStones,rng,locate,d.at(-1),.6,ground);
  }
  root.add(wall.mesh('garden-wall'),wallStones.mesh('garden-wall-stones',false));

  // A small hump-backed plank footbridge with red post-and-rail sides. It
  // clears the rill at the crossing.
  const deck=Math.max(channel+.2,...[-1,1].flatMap(side=>[-1,1].map(end=>
    ground(bridge.u+side*bridge.width/2,bridge.v+end*bridge.length/2)+.12)));
  const deckY=t=>deck+.34*Math.sin(Math.PI*t),count=25;
  for(let i=0;i<count;i++) {
    const t=(i+.5)/count,v=bridge.v-bridge.length/2+t*bridge.length;
    const plank=block(bridge.width,.075,bridge.length/count-.014,i%4===0?C.redLight:C.red,
      bridge.u,deckY(t),v,'garden-bridge-plank');
    plank.rotation.x=-Math.atan(.34*Math.PI*Math.cos(Math.PI*t)/bridge.length);
  }
  const frame=batch(),rails=batch(),cube=new THREE.BoxGeometry(1,1,1);
  // A squared timber bent along the arch, `lift` above the deck.
  const timber=(b,u,lift,w,h,color,segments=10)=>{
    const row=i=>{const t=i/segments,y=deckY(t)+lift,v=bridge.v+(t-.5)*bridge.length;
      return[[u-w/2,y-h/2,v],[u+w/2,y-h/2,v],[u+w/2,y+h/2,v],[u-w/2,y+h/2,v]].map(p=>new THREE.Vector3(...p));};
    for(let i=0;i<segments;i++) {
      const a=row(i),q=row(i+1);
      for(let k=0;k<4;k++){const j=(k+1)%4;b.triangle(a[k],q[j],a[j],color).triangle(a[k],q[k],q[j],color);}
    }
  };
  for(const side of [-1,1]) {
    const u=bridge.u+side*(bridge.width/2-.03);
    timber(frame,u,-.12,.09,.17,C.redDark);timber(frame,u,.94,.1,.075,C.red);
    for(const lift of [.34,.64])timber(rails,u,lift,.055,.085,C.redLight);
    for(let i=0;i<=3;i++) {
      const t=i/3,v=bridge.v+(t-.5)*bridge.length*.965,y=deckY(.5+(t-.5)*.965);
      frame.add(cube,C.red,at(u,y+.44,v,.12,1.2,.12));
      rails.add(cube,C.redLight,at(u,y+1.06,v,.16,.05,.16));
    }
    for(const end of [-1,1]) {
      const v=bridge.v+end*bridge.length/2,foot=ground(u,v)-.05;
      frame.add(cube,C.redDark,at(u,(deck+foot)/2,v,.2,deck-foot,.2));
    }
  }
  root.add(frame.mesh('garden-bridge-frame'),rails.mesh('garden-bridge-rails',false));
  root.userData.garden.bridge={...bridge,deck:deck+base,archRise:.34,channelLevel:channel+base};

  // The public approach is on the Amphitheater side. Its short level landing
  // feeds a west-to-east flight down into the planted pocket, and the lower
  // landing runs on to meet the single flagstone loop around the pools.
  const entry=spec.entry||[-10.8,1.4];
  const upperPosition=spec.stairs?.upper||[-8.4,1.4],lowerPosition=spec.stairs?.lower||[-5.7,1.4];
  const entryLift=spec.entryLift??.04;
  const top=ground(...entry)+entryLift,lower=ground(...lowerPosition)+.12;
  const run=Math.hypot(lowerPosition[0]-upperPosition[0],lowerPosition[1]-upperPosition[1]);
  const direction=lowerPosition.map((v,i)=>(v-upperPosition[i])/run),across=[-direction[1],direction[0]];
  const steps=Math.max(2,Math.ceil((top-lower)/.18));
  const flightPoint=(t,side=0)=>upperPosition.map((v,i)=>v+direction[i]*run*t+across[i]*side);
  // The loop ramps up to the plank ends so the bridge deck continues the walk.
  const bridgeEnds=[bridge.v-bridge.length/2,bridge.v+bridge.length/2],deckTop=deck+.03;
  const walkTop=(u,v)=>{
    const floor=ground(u,v)+.1;
    const weight=Math.max(...bridgeEnds.map(e=>1-Math.hypot(u-bridge.u,v-e)/2.2),0);
    return Math.max(floor,floor+(deckTop-floor)*weight);
  };
  const loop=GARDEN_LOOP,width=GARDEN_LOOP_WIDTH,lengths=[0];
  for(let i=1;i<loop.length;i++)lengths.push(lengths[i-1]+Math.hypot(loop[i][0]-loop[i-1][0],loop[i][1]-loop[i-1][1]));
  const total=lengths[lengths.length-1];
  const along=d=>{
    d=Math.max(0,Math.min(total,d));
    let i=1;while(i<loop.length-1&&lengths[i]<d)i++;
    const t=(d-lengths[i-1])/(lengths[i]-lengths[i-1]);
    return loop[i-1].map((v,k)=>v+(loop[i][k]-v)*t);
  };
  const point=(d,w)=>{
    const p=along(d),a=along(d-.1),b=along(d+.1),l=Math.hypot(b[0]-a[0],b[1]-a[1]);
    return [p[0]-(b[1]-a[1])/l*w,p[1]+(b[0]-a[0])/l*w];
  };
  // One continuous run of paired flags from the north plank end, round the
  // pools, to the south plank end; joints are the only breaks.
  const n=Math.ceil(total/.64);
  for(let j=0;j<n;j++)for(let side=0;side<2;side++) {
    const d0=total*(j+.025)/n,d1=total*(j+.975)/n,l=-width/2+side*width/2+.015,r=l+width/2-.03;
    const p0=point(d0,l),p1=point(d1,l),p2=point(d1,r),p3=point(d0,r);
    // Diagonal joints alternate with broad flags like the reference path.
    const flags=(j+side)%3===0?[[p0,p1,p2],[p0,p2,p3]]:[[p0,p1,p2,p3]];
    for(const flag of flags)slab(flag,(u,v)=>Math.max(walkTop(u,v),ground(u,v)+.08)-.12,
      (j+side)%3?C.flag:C.lightStone,'garden-flagstone',true,true);
  }
  // Broad, gapless landings prevent the flagstone joints becoming a lip at
  // either end of the stairs.
  const landing=(a,b,width,height,name)=>{
    const du=b[0]-a[0],dv=b[1]-a[1],length=Math.hypot(du,dv),side=[-dv/length*width/2,du/length*width/2];
    return slab([[a[0]+side[0],a[1]+side[1]],[b[0]+side[0],b[1]+side[1]],
      [b[0]-side[0],b[1]-side[1]],[a[0]-side[0],a[1]-side[1]]],
      typeof height==='function'?(u,v)=>height(u,v)-.12:()=>height-.12,C.flag,name,true,true);
  };
  landing(entry,upperPosition,1.44,top,'garden-upper-landing');
  // The lower landing continues along the flight until it tucks under the
  // loop's outer flags, easing from the stair foot to the loop's level.
  let join=null;
  for(let i=1;i<loop.length&&!join;i++) {
    const a=loop[i-1],b=loop[i],e=[b[0]-a[0],b[1]-a[1]],q=[a[0]-lowerPosition[0],a[1]-lowerPosition[1]];
    const den=direction[0]*e[1]-direction[1]*e[0];if(Math.abs(den)<1e-9)continue;
    const s=(q[0]*e[1]-q[1]*e[0])/den,t=(q[0]*direction[1]-q[1]*direction[0])/den;
    if(s>0&&t>=0&&t<=1)join={distance:s,point:[a[0]+e[0]*t,a[1]+e[1]*t]};
  }
  const reach=join?Math.max(.65,join.distance-width/4):.65;
  const lowerEnd=lowerPosition.map((v,i)=>v+direction[i]*reach);
  const endTop=join?walkTop(...lowerEnd)-.012:lower;
  landing(lowerPosition,lowerEnd,1.44,(u,v)=>{
    const s=(u-lowerPosition[0])*direction[0]+(v-lowerPosition[1])*direction[1];
    const t=Math.max(0,Math.min(1,(s-.65)/Math.max(.01,reach-.65)));
    return lower+(endTop-lower)*t;
  },'garden-lower-landing');
  root.userData.garden.path={loop,width,length:total,closedBy:'bridge',join:join?.point??null,
    landingEnd:lowerEnd};
  for(let i=0;i<steps;i++) {
    const y=top-(top-lower)*(i+1)/steps,[u,v]=flightPoint((i+.5)/steps);
    const edges=[flightPoint(i/steps,-.72),flightPoint(i/steps,.72),
      flightPoint((i+1)/steps,-.72),flightPoint((i+1)/steps,.72)];
    const bottom=Math.min(...edges.map(p=>ground(...p)))-.08;
    const tread=block(1.44,Math.max(.1,y-bottom),run/steps+.014,C.flag,u,(y+bottom)/2,v,'garden-entrance-step');
    tread.rotation.y=Math.atan2(direction[0],direction[1]);
    tread.userData.stepIndex=i;
    const nose=flightPoint((i+1)/steps-.018/run);
    const nosing=block(1.48,.035,.07,C.lightStone,nose[0],y-.005,nose[1],'garden-step-nosing',false);
    nosing.rotation.y=tread.rotation.y;
  }
  for(const side of [-1,1]) {
    const a=flightPoint(-.14/run,side*.83),b=flightPoint(1+.14/run,side*.83);
    rod([a[0],top+.8,a[1]],[b[0],lower+.8,b[1]],.028,C.darkStone,'garden-stair-handrail');
    for(const [p,y] of [[a,top],[b,lower]])
      rod([p[0],ground(...p),p[1]],[p[0],y+.8,p[1]],.03,C.darkStone,'garden-stair-post');
  }
  root.userData.garden.stairs={count:steps,upper:top+base,lower:lower+base,
    entryLevel:ground(...entry)+base+entryLift,riser:(top-lower)/steps,entry,
    upperPosition,lowerPosition,run,direction};

  // Rhododendrons, azaleas and dwarf conifers ring the hollow; ferns and hostas
  // fill between the stones. Every plant leaves the walk open.
  const core=batch(),fine=batch(),soil=(u,v)=>Math.max(ground(u,v)+.04,walkClear(u,v)>0&&u<bridge.u-.6&&distanceToPolyline([[-1.5,-3.7],[-1.5,3.4]],u,v)<1.1?bank(u,v):-Infinity);
  for(const [u,v,r,kind,value] of PLANTS) {
    const y=soil(u,v);
    if(kind==='cypress')dwarfConifer(core,fine,rng,u,y,v,r,value,['#a9a943','#c2bb4f','#93993c']);
    else if(kind==='conifer')dwarfConifer(core,fine,rng,u,y,v,r,value,['#3f6340','#4d7249','#34553a']);
    else if(kind==='maple')japaneseMaple(core,fine,rng,u,y,v,r,value);
    else floweringShrub(core,fine,rng,u,y,v,r,{flower:value,azalea:kind==='azalea',green:kind==='azalea'?'#58803f':'#456b3a'});
  }
  for(const [u,v,r] of FERNS)fern(fine,rng,u,soil(u,v),v,r);
  for(const [u,v,r] of HOSTAS)hosta(fine,rng,u,soil(u,v),v,r);
  root.userData.garden.plants=[...PLANTS,...FERNS,...HOSTAS].map(([u,v,r,kind='groundcover'])=>({u,v,r,kind}));
  root.add(core.mesh('garden-shrubs'),fine.mesh('garden-foliage',false));

  // Two granite pagoda lanterns, lit after dark.
  const granite=batch();
  root.userData.garden.lanterns=LANTERNS.map(({u,v,...options})=>{
    const y=soil(u,v),[h,w]=stoneLantern(granite,u,y,v,options);
    const light=block(w*1.6,w*2,w*1.6,0xffffff,u,y+h,v,'garden-lantern-light',false);
    light.material=nightMat('#d9cfae','#ffc774',3.4);light.castShadow=false;light.rotation.y=-options.turn;
    return {u,v,r:.45*options.scale};
  });
  root.add(granite.mesh('garden-lantern'));

  root.add(rocks.mesh('garden-boulders'),pebbles.mesh('garden-stones',false));
  return root;
}
