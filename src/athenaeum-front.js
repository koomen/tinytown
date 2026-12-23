// The Athenaeum Hotel's street and lake fronts: deep two-storey verandas on tall
// bracketed columns, pierced balustrades, a convex mansard tower with a triple
// arched dormer, awninged corner terraces and splayed stairs round a fountain.
// Dimensions are read from aerials and photographs; ground heights are sampled
// from the scene so stair feet and veranda supports meet its terrain.
import * as THREE from 'three';
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js';
import {box,mat,nightMat} from './kit.js';
import {frameGeometry,paneUV,surfaceMaterial} from './materials.js';
import {flagEl} from './flag.js';
import {batch} from './batch.js';
import {makeRng} from './rng.js';
import {lettering} from './lettering.js';
import {floweringShrub} from './garden-planting.js';
import {porticoKerb,PAVING_LIFT} from './athenaeum-grade.js';
import {WALK_LEVEL} from './street-grade.js';

const UP=new THREE.Vector3(0,1,0),TAU=Math.PI*2;
const C={trim:0xf0e6cf,accent:0xa07a70,column:0xead9c3,floor:0xb9b6a6,roof:0x55565a,slate:0x5b5752,glass:0x496577,cream:0xe9d9a6,wine:0x7d2338};
export function buildAthenaeumFront(spec={},ground={}) {
  const root=new THREE.Group();root.name='athenaeum-front';
  const heightAt=ground.heightAt||(()=>-.2),floorH=spec.floorH??1.4;
  const wallV=spec.wallV??18.4,main=spec.main??{from:-16,to:14,depth:6.2},wingDepth=spec.wingDepth??3.3;
  const E=spec.entranceU??.5,S=spec.stairU??1.6,EAVE=spec.eave??7.35,upper=spec.galleryH??4.35;
  // Everything is built in a facade frame: x along the wall, z out from it.
  let target=root,yAt=heightAt;
  const facade=(origin,yaw,build)=>{
    const g=new THREE.Group();g.position.set(origin[0],0,origin[1]);g.rotation.y=yaw;root.add(g);
    const c=Math.cos(yaw),n=Math.sin(yaw);target=g;yAt=(x,z)=>heightAt(origin[0]+c*x+n*z,origin[1]-n*x+c*z);
    build();target=root;yAt=heightAt;return g;
  };
  const place=(mesh,name,coarse=true)=>{mesh.name=name;mesh.castShadow=true;mesh.receiveShadow=true;if(coarse)mesh.userData.streamCoarse=true;target.add(mesh);return mesh;};
  const add=(geometry,material,name,coarse=true)=>place(new THREE.Mesh(geometry,typeof material==='number'?mat(material):material),name,coarse);
  const block=(w,h,d,color,u,y,v,name,coarse=true)=>place(box(w,h,d,color,u,y,v),name,coarse);
  const beam=(a,b,w,color,name,coarse=true,h=w)=>{
    const p=new THREE.Vector3(...a),q=new THREE.Vector3(...b),delta=q.clone().sub(p);
    const mesh=add(new THREE.BoxGeometry(w,delta.length(),h),color,name,coarse);
    mesh.position.copy(p.add(q).multiplyScalar(.5));mesh.quaternion.setFromUnitVectors(UP,delta.normalize());return mesh;
  };
  // Cream boards pierced by a row of dark keyhole ovals, between two rails.
  const front=new THREE.CircleGeometry(1,8),back=front.clone().rotateY(Math.PI);front.translate(0,0,.5);back.translate(0,0,-.5);
  const oval=mergeGeometries([front,back]);
  const pierced=(a,b,ya,yb,{height=.92,pitch=.42,rows=1,r=.085,color=C.cream}={})=>{
    const L=Math.hypot(b[0]-a[0],b[1]-a[1]);if(L<.12)return;
    const yaw=-Math.atan2(b[1]-a[1],b[0]-a[0]),slope=(yb-ya)/L,shear=new THREE.Matrix4().makeShear(slope,0,0,0,0,0);
    const g=new THREE.Group();g.position.set((a[0]+b[0])/2,(ya+yb)/2,(a[1]+b[1])/2);g.rotation.y=yaw;target.add(g);
    const bar=(h,d,c,y,name,coarse)=>{const o=box(L,h,d,c,0,y,0);o.geometry=o.geometry.clone().applyMatrix4(shear);o.name=name;o.castShadow=o.receiveShadow=true;if(coarse)o.userData.streamCoarse=true;g.add(o);};
    bar(height-.16,.07,color,height/2,'athenaeum-pierced-panel',true);bar(.09,.2,C.trim,height,'athenaeum-handrail',false);bar(.08,.14,C.accent,.1,'athenaeum-lower-rail',false);
    const n=Math.max(1,Math.round(L/pitch)),hole=mat(0x4a4033),holes=new THREE.InstancedMesh(oval,hole,n*rows),m=new THREE.Matrix4();
    for(let j=0;j<rows;j++)for(let i=0;i<n;i++){const x=-L/2+L*(i+.5)/n;m.makeScale(r,Math.min(.24,(height-.3)/rows*.36),.1);m.setPosition(x,.14+(height-.2)*(j+.5)/rows+slope*x,0);holes.setMatrixAt(j*n+i,m);}
    holes.instanceMatrix.needsUpdate=true;holes.name='athenaeum-balustrade-piercing';holes.userData.keep=true;g.add(holes);
  };
  const footing=(u,v,width=.5)=>{
    const bottom=Math.min(yAt(u-width/2,v-width/2),yAt(u+width/2,v+width/2))-.06,top=floorH-.13;
    if(top>bottom)block(width,top-bottom,width,C.trim,u,(top+bottom)/2,v,'athenaeum-veranda-footing');
  };
  // Slender square timber column with a pedestal, neck mouldings and pairs of
  // scroll brackets under the entablature.
  const column=(u,v,low,top,{w=.34,pedestal=true,brackets=true,reach=.78}={})=>{
    let y=low;
    if(pedestal){block(w+.2,.92,w+.2,C.trim,u,y+.46,v,'athenaeum-column-plinth');block(w+.3,.1,w+.3,C.accent,u,y+.97,v,'athenaeum-column-base-cap',false);y+=1.02;}
    const shaft=add(new THREE.CylinderGeometry(w*.44*Math.SQRT2,w*.5*Math.SQRT2,top-y,4),C.column,'athenaeum-column-shaft');
    shaft.rotation.y=Math.PI/4;shaft.position.set(u,(y+top)/2,v);
    block(w+.12,.1,w+.12,C.accent,u,top-.86,v,'athenaeum-column-capital-neck',false);
    block(w+.16,.16,w+.16,C.trim,u,top-.08,v,'athenaeum-column-capital',false);
    if(brackets)for(const sign of [-1,1]){
      const k=reach,shape=new THREE.Shape();shape.moveTo(0,0);shape.lineTo(sign*k,0);shape.lineTo(sign*k,-.12);
      shape.bezierCurveTo(sign*k*.62,-.12,sign*k*.5,-.34,sign*k*.3,-.72);shape.lineTo(0,-.8);shape.closePath();
      const hole=new THREE.Path();hole.absarc(sign*k*.36,-.27,.11,0,TAU,true);shape.holes.push(hole);
      const m=add(new THREE.ExtrudeGeometry(shape,{depth:.1,bevelEnabled:false,curveSegments:5}),C.trim,'athenaeum-column-bracket',false);m.position.set(u,top,v-.05);
    }
  };
  const flags=[];
  // A run of veranda: deck and pierced skirt, columns, entablature and roof.
  // `tiers` 2 inserts an upper gallery between shorter columns.
  const veranda=(u0,u1,depth,xs,{tiers=1,gap=null,railing=true,ends=[true,true],flag=[],roofDeck=false,street=false}={})=>{
    const front=depth-.18,eave=floorH+EAVE,w=u1-u0,mid=(u0+u1)/2;
    block(w,.2,depth,C.floor,mid,floorH-.1,depth/2,'athenaeum-veranda-deck');
    if(!street)block(w+.1,.24,.12,C.accent,mid,floorH-.13,depth+.01,'athenaeum-deck-fascia');
    const drop=roofDeck?.1:.75,roofMat=roofDeck?surfaceMaterial('membrane',0x6a6a68):surfaceMaterial('shingles',C.roof),run=Math.hypot(depth+.7,drop);
    const roof=add(new THREE.BoxGeometry(w+.7,.12,run),roofMat,'athenaeum-veranda-roof');roof.position.set(mid,eave+.42+drop/2,(depth+.7)/2-.02);roof.rotation.x=Math.atan2(drop,depth+.7);
    const under=nightMat('#d9c993','#ffb75c',.4),lid=block(w+.2,.06,depth,C.cream,mid,eave+.3,depth/2,'athenaeum-veranda-ceiling',false);lid.material=under;
    block(w+.34,.36,.28,C.trim,mid,eave+.14,front+.02,'athenaeum-entablature');
    block(w+.8,.12,.5,C.accent,mid,eave+.39,front+.28,'athenaeum-entablature-cap');
    for(const s of [0,1])if(ends[s])block(.28,.36,depth,C.trim,s?u1-.14:u0+.14,eave+.14,depth/2,'athenaeum-entablature');
    const teeth=Math.round(w/.62);for(let i=0;i<=teeth;i++)block(.13,.17,.32,C.trim,u0+w*i/teeth,eave+.23,front+.26,'athenaeum-dentil',false);
    for(const x of xs){
      footing(x,front);
      if(tiers===1)column(x,front,floorH,eave);
      else {column(x,front,floorH,floorH+upper-.2,{w:.3,reach:.62});column(x,front,floorH+upper,eave,{w:.26,reach:.55,pedestal:false});}
    }
    // The street porch has two black pipe rails in place of a balustrade.
    const pipes=(a,b)=>{for(const y of [.5,1.0])beam([a[0],floorH+y,a[1]],[b[0],floorH+y,b[1]],.055,0x2b2c2e,'athenaeum-pipe-rail',false);};
    const rails=y=>{for(let i=1;i<xs.length;i++){
      const a=xs[i-1]+.24,b=xs[i]-.24;if(b-a<.5)continue;
      if(street){if(!(a<gap[1]&&b>gap[0]))pipes([a,front],[b,front]);}
      else if(gap&&y===floorH&&a<gap[1]&&b>gap[0]){if(gap[0]-a>.2)pierced([a,front],[gap[0],front],y,y);if(b-gap[1]>.2)pierced([gap[1],front],[b,front],y,y);}
      else pierced([a,front],[b,front],y,y,y===floorH?{}:{height:.8});
    }};
    if(railing)rails(floorH);
    if(tiers>1){
      block(w,.22,depth,C.floor,mid,floorH+upper-.11,depth/2,'athenaeum-upper-gallery');
      block(w+.1,.26,.14,C.accent,mid,floorH+upper-.13,depth+.02,'athenaeum-gallery-fascia');
      rails(floorH+upper);
    }
    if(roofDeck)for(let i=1;i<xs.length;i++)pierced([xs[i-1],front],[xs[i],front],eave+.5,eave+.5,{height:.85});
    for(const s of [0,1])if(ends[s]){
      const x=s?u1-.12:u0+.12;if(street){pipes([x,.1],[x,front-.25]);continue;}
      pierced([x,.1],[x,front-.2],floorH,floorH);if(tiers>1)pierced([x,.1],[x,front-.2],floorH+upper,floorH+upper,{height:.8});
    }
    // Below the deck, boards pierced by rows of round holes reach the ground.
    const skirt=(a,b)=>{
      const n=Math.max(1,Math.round(Math.hypot(b[0]-a[0],b[1]-a[1])/2.2));
      for(let i=0;i<n;i++){
        const p=[a[0]+(b[0]-a[0])*i/n,a[1]+(b[1]-a[1])*i/n],q=[a[0]+(b[0]-a[0])*(i+1)/n,a[1]+(b[1]-a[1])*(i+1)/n];
        const low=Math.min(yAt(...p),yAt(...q))-.12,h=floorH-.24-low;
        // Beside the pavement the slab stands on a plain concrete footing.
        if(street){const high=Math.max(.1,floorH-.1-low);block(Math.abs(q[0]-p[0])+.1,high,Math.abs(q[1]-p[1])+.1,C.floor,(p[0]+q[0])/2,low+high/2,(p[1]+q[1])/2,'athenaeum-porch-footing');continue;}
        if(h<.35)continue;
        pierced(p,q,low,low,{height:h,pitch:.36,rows:Math.max(1,Math.round(h/.42)),r:.1});
      }
    };
    skirt([u0,depth-.06],[u1,depth-.06]);for(const s of [0,1])if(ends[s])skirt([s?u1-.05:u0+.05,.1],[s?u1-.05:u0+.05,depth-.1]);
    for(const x of flag)flags.push([target,x,eave+.5,depth+.1]);
    // Doorway lamps beneath the ceiling.
    for(let x=u0+3;x<u1-1;x+=4.3){const o=add(new THREE.SphereGeometry(.15,8,6),nightMat('#fff0d0','#ffcf87',4),'athenaeum-veranda-lamp',false);o.position.set(x,eave-.25,depth*.45);}
  };

  // Lake front: the great porch between two-tier wing galleries.
  const wings=spec.wings??[[-27.5,-16],[14,31.4]];
  facade([0,wallV],0,()=>{
    const span=S+2.25,left=S-2.25,xs=[main.from+.25,main.from+2.4];
    for(let x=left-4.25;x>main.from+4;x-=4.25)xs.push(x);xs.push(left,span);
    for(let x=span+4.25;x<main.to-3.6;x+=4.25)xs.push(x);xs.push(main.to-2.4,main.to-.25);xs.sort((a,b)=>a-b);
    veranda(main.from,main.to,main.depth,xs,{gap:[S-1.75,S+1.75],flag:xs.filter((_,i)=>i%2===1)});
    for(const [u0,u1] of wings){
      const n=Math.max(2,Math.round((u1-u0)/2.9)),list=[];
      for(let i=0;i<=n;i++){const x=u0+.3+(u1-u0-.6)*i/n;list.push(x);if(i===0||i===n)list.push(x+(i?-.62:.62));}
      veranda(u0,u1,wingDepth,list.sort((a,b)=>a-b),{tiers:2,ends:[u0<main.from-1,u1>main.to+1],flag:[(u0*2+u1)/3,(u0+u1*2)/3]});
    }
  });
  // Street portico along the +u side, with a railed deck on its flat roof.
  if(spec.portico){
    const {u,from,to,depth}=spec.portico,length=to-from,n=Math.round(length/3.9),door=spec.portico.door??(from+to)/2;
    facade([u,(from+to)/2],Math.PI/2,()=>{
      const list=Array.from({length:n+1},(_,i)=>-length/2+.3+(length-.6)*i/n),x=(from+to)/2-door;
      veranda(-length/2,length/2,depth,list,{roofDeck:true,street:Boolean(spec.portico.kerb),gap:[x-1.7,x+1.7]});
      // Balcony over the street door, with an arched centre window above it.
      const y=floorH+4.1;block(3.6,.2,1.2,C.accent,x,y,.62,'athenaeum-door-balcony');pierced([x-1.7,1.16],[x+1.7,1.16],y+.1,y+.1,{height:.75});
      for(const s of [-1,1]){pierced([x+s*1.72,.08],[x+s*1.72,1.12],y+.1,y+.1,{height:.75});block(.16,.7,.9,C.trim,x+s*1.3,y-.42,.45,'athenaeum-balcony-bracket',false);
        const pole=beam([x+s*1.75,floorH+2.3,.15],[x+s*2.0,floorH+3.7,1.5],.045,0xc9b48a,'athenaeum-door-flagpole',false);
        const cloth=flagEl(1.5,1.35);cloth.position.set(x+s*2.0,floorH+2.75,1.42);cloth.rotation.z=s*-.12;target.add(cloth);}
    });
  }
  if(spec.portico?.kerb) {
    const {u,from,to,depth,door}=spec.portico,edge=u+depth+.04,start=from-1.7,span=to-from+2.2,n=Math.round(span/1.5);
    // Pavement from the porch to the kerb. It climbs with the street while the
    // porch stays level, so it steps up beside the porch above the door.
    const walk=batch(),row=v=>{const k=porticoKerb(spec.portico,v),y=heightAt(k,v)+WALK_LEVEL+PAVING_LIFT,low=Math.min(y,heightAt(edge,v),heightAt(k,v))-.5;
      return [[edge,low],[edge,y],[k,y],[k,low]].map(([x,h])=>new THREE.Vector3(x,h,v));};
    for(let i=0;i<n;i++) {
      const v0=start+span*i/n,a=row(v0+.012),b=row(v0+span/n-.012),tone=i%3===1?0xaaa79b:0xb1aea2;
      const face=(p,q,r,s)=>walk.triangle(p,q,r,tone).triangle(p,r,s,tone);
      face(a[1],b[1],b[2],a[2]);face(a[0],b[0],b[1],a[1]);face(a[2],b[2],b[3],a[3]);face(a[0],a[1],a[2],a[3]);face(b[3],b[2],b[1],b[0]);
    }
    root.add(walk.mesh('athenaeum-street-walk'));
    // Doormat, potted shrubs either side of the way in, and wicker seats.
    block(depth-.5,.024,2.7,C.wine,u+depth/2+.05,floorH+.012,door,'athenaeum-doormat');
    const mat0=lettering(['ATHENAEUM','HOTEL'],2.0,.9,{bg:'#7d2338',fg:'#c9a7a0'});mat0.name='athenaeum-doormat-lettering';
    mat0.rotation.set(-Math.PI/2,0,Math.PI/2);mat0.position.set(u+depth-1.6,floorH+.03,door);root.add(mat0);
    const rng=makeRng('athenaeum-portico'),core=batch(),fine=batch();
    for(const s of [-1,1])for(const [du,dv,r,flower] of [[depth-.75,2.35,.42,null],[.75,2.1,.45,null],[depth-.7,4.3,.32,'#d4574f'],[depth-.7,5.7,.32,'#d96a78']]) {
      const pu=u+du,pv=door+s*dv,h=flower?.34:.5;
      block(.5,h,.5,flower?0x7a6a58:0x2e302f,pu,floorH+h/2,pv,'athenaeum-planter');
      floweringShrub(core,fine,rng,pu,floorH+h-.06,pv,r,{flower,azalea:true,green:'#4d7a3c'});
    }
    // Globe lamps flank the door, and a bulb hangs under the canopy.
    for(const [x,y,z,r] of [[u+.34,2.05,door-1.62,.19],[u+.34,2.05,door+1.62,.19],[u+depth+1.5,4.6,door,.14],[u+depth+5.5,4.6,door,.14]]) {
      const o=add(new THREE.SphereGeometry(r,12,9),nightMat('#fff3d8','#ffd592',4),'athenaeum-door-globe',false);o.position.set(x,floorH+y,z);
    }
    root.add(core.mesh('athenaeum-potted-shrubs'),fine.mesh('athenaeum-potted-foliage',false));
    for(const [v,w] of [[door+4.2,1.7],[door+6.3,.75],[door+7.5,.75]]) {
      const x=u+.95;block(.7,.14,w,0xf1eee4,x,floorH+.42,v,'athenaeum-wicker-seat',false);block(.12,.62,w,0xf1eee4,x-.33,floorH+.7,v,'athenaeum-wicker-seat',false);
      block(.62,.36,w-.08,0xe4e0d4,x,floorH+.18,v,'athenaeum-wicker-seat',false);for(const s of [-1,1])block(.66,.24,.1,0xf1eee4,x,floorH+.6,v+s*(w/2-.05),'athenaeum-wicker-seat',false);
      block(.56,.1,w-.24,0xb56a62,x+.03,floorH+.54,v,'athenaeum-wicker-cushion',false);
    }
  }
  for(const [parent,x,y,z] of flags){const o=flagEl(1.75,.8);o.position.set(x,y,z);o.rotation.x=.16;parent.add(o);}

  // Retain the existing door leaf and its frontage definition. The tall
  // grouped glazing sits wholly above its head and uses actual arched pieces.
  let entranceU=E;const wall=wallV;
  const arch=(cx,bottom,w,h,name,glass=true)=>{
    const r=w/2,spring=bottom+h-r,pts=[[-r,bottom],[r,bottom]];
    for(let i=0;i<=24;i++){const a=i*Math.PI/24;pts.push([Math.cos(a)*r,spring+Math.sin(a)*r]);}
    const outer=pts.map(([x,y])=>[x*(w+.17)/w,y<spring?y+(y===bottom?-.09:0):spring+(y-spring)*(r+.09)/r]);
    const frame=add(frameGeometry(outer,pts),C.trim,name+'-frame');frame.position.set(cx,0,wall+.34);
    if(glass){const g=new THREE.ShapeGeometry(new THREE.Shape(pts.map(p=>new THREE.Vector2(...p))));paneUV(g);const pane=add(g,surfaceMaterial('shop',C.glass),name+'-glass');pane.position.set(cx,0,wall+.27);pane.material.side=THREE.DoubleSide;}
  };
  arch(entranceU,4.15,3.1,4.3,'athenaeum-entry-outer');
  arch(entranceU-.65,4.26,1.06,3.1,'athenaeum-entry-paired',false);
  arch(entranceU+.65,4.26,1.06,3.1,'athenaeum-entry-paired',false);
  for(const [dx,r,y] of [[0,.46,7.62],[-.95,.22,7.3],[.95,.22,7.3]]){
    const ring=add(new THREE.TorusGeometry(r,.075,6,32),C.trim,'athenaeum-entry-roundel',false);ring.position.set(entranceU+dx,y,wall+.41);
  }
  for(const dx of [-1.54,0,1.54])block(.11,2.9,.10,C.trim,entranceU+dx*.94,5.65,wall+.39,'athenaeum-entry-mullion');
  block(3.40,.16,.20,C.trim,entranceU,4.14,wall+.35,'athenaeum-entry-transom-sill');
  for(const dx of [-1.72,1.72]){
    block(.18,5.5,.22,C.trim,entranceU+dx,4.15,wall+.32,'athenaeum-entry-jamb');
    block(.32,.32,.30,C.accent,entranceU+dx,1.57,wall+.16,'athenaeum-entry-jamb-base');
  }


  // Central tower: a square body with a tall triple window, then a mansard
  // that swells outward before it leans in, with a dormer breaking its face.
  if(spec.tower){
    const {u:[t0,t1],v:[w0,w1],base=12.4,wallTop=15.5}=spec.tower,cu=(t0+t1)/2,cv=(w0+w1)/2,hu=(t1-t0)/2,hv=(w1-w0)/2;
    const body=block(hu*2,wallTop-base,hv*2,C.cream,cu,(wallTop+base)/2,cv,'athenaeum-tower-wall');body.material=surfaceMaterial('siding',0xe3d197);
    for(const [k,h,y,c] of [[.12,.3,wallTop-.32,C.trim],[.42,.16,wallTop-.06,C.accent],[.62,.2,wallTop+.12,C.accent]])block((hu+k)*2,h,(hv+k)*2,c,cu,y,cv,'athenaeum-tower-cornice');
    for(let i=0;i<=14;i++)for(const s of [-1,1]){block(.16,.34,.4,C.trim,t0+(t1-t0)*i/14,wallTop-.2,s>0?w1+.22:w0-.22,'athenaeum-tower-bracket',false);if(i<13)block(.4,.34,.16,C.trim,s>0?t1+.22:t0-.22,wallTop-.2,w0+(w1-w0)*(i+.5)/13,'athenaeum-tower-bracket',false);}
    const H=4.9,profile=[[0,0],[-.02,.55],[.1,1.25],[.36,2.05],[.8,2.9],[1.42,3.7],[2.2,4.4],[2.75,H]],P=[],y0=wallTop+.22;
    const ring=([d,y])=>[[-hu+d,y,-hv+d],[hu-d,y,-hv+d],[hu-d,y,hv-d],[-hu+d,y,hv-d]].map(([x,yy,z])=>[cu+x,y0+yy,cv+z]);
    for(let i=1;i<profile.length;i++){const a=ring(profile[i-1]),b=ring(profile[i]);for(let k=0;k<4;k++){const j=(k+1)%4;P.push(...a[k],...b[k],...b[j],...a[k],...b[j],...a[j]);}
      for(let k=0;k<4;k++)beam(a[k],b[k],.16,C.accent,'athenaeum-tower-hip',false);}
    const geo=new THREE.BufferGeometry();geo.setAttribute('position',new THREE.Float32BufferAttribute(P,3));geo.computeVertexNormals();add(geo,surfaceMaterial('shingles',C.slate),'athenaeum-tower-roof');
    const top=y0+H,ru=hu-2.75,rv=hv-2.75;
    block((ru+.45)*2,.3,(rv+.45)*2,C.accent,cu,top+.08,cv,'athenaeum-tower-cap');block((ru+.62)*2,.12,(rv+.62)*2,C.accent,cu,top+.27,cv,'athenaeum-tower-cap');
    block(ru*1.1,.5,rv*1.1,C.roof,cu,top+.55,cv,'athenaeum-tower-hatch');
    for(const [a,b] of [[[-1,-1],[1,-1]],[[1,-1],[1,1]],[[1,1],[-1,1]],[[-1,1],[-1,-1]]])pierced([cu+a[0]*ru*.62,cv+a[1]*rv*.62],[cu+b[0]*ru*.62,cv+b[1]*rv*.62],top+.75,top+.75,{height:.62,pitch:.3});
    const pole=flagEl(5.2,2.5);pole.position.set(cu,top+.8,cv);root.add(pole);
    // Dormer and the window bay beneath it stand proud of the tower face.
    const face=(z,yb,yt,w)=>{const o=block(w,yt-yb,1.6,C.cream,cu,(yb+yt)/2,z-.8,'athenaeum-tower-dormer');o.material=surfaceMaterial('siding',0xead9a6);return o;};
    const dz=w1+.38,dTop=top-.12;face(dz,y0-.1,dTop,4.9);face(w1+.22,base+.2,wallTop-.5,3.5);
    block(5.5,.22,2.3,C.accent,cu,dTop+.02,dz-.75,'athenaeum-dormer-cornice');block(5.1,.18,1.9,C.trim,cu,dTop-.2,dz-.75,'athenaeum-dormer-cornice');
    block(5.1,.18,.3,C.accent,cu,y0+.16,dz+.05,'athenaeum-dormer-sill');
    const glass=surfaceMaterial('shop',C.glass);
    const lancet=(x,yb,w,h,z)=>{
      const r=w/2,points=[[-r,yb],[r,yb]];for(let i=0;i<=16;i++){const a=i*Math.PI/16;points.push([Math.cos(a)*r,yb+h-r+Math.sin(a)*r]);}
      const outer=points.map(([px,py])=>[px*(w+.26)/w,py<=yb?yb-.13:py>yb+h-r?yb+h-r+(py-yb-h+r)*(r+.13)/r:py]);
      const f=add(frameGeometry(outer,points),C.trim,'athenaeum-dormer-frame');f.position.set(x,0,z+.02);
      const g=new THREE.ShapeGeometry(new THREE.Shape(points.map(p=>new THREE.Vector2(...p))));paneUV(g);const o=add(g,glass,'athenaeum-dormer-glass');o.position.set(x,0,z+.05);
      block(.06,h-r,.08,C.trim,x,yb+(h-r)/2,z+.1,'athenaeum-dormer-mullion',false);block(w,.07,.08,C.trim,x,yb+h*.48,z+.1,'athenaeum-dormer-mullion',false);
    };
    lancet(cu,y0+.42,1.15,2.55,dz);for(const s of [-1,1])lancet(cu+s*1.62,y0+.42,.82,3.0,dz);
    const eye=add(new THREE.TorusGeometry(.5,.12,6,24),C.trim,'athenaeum-dormer-roundel');eye.position.set(cu,y0+3.75,dz+.06);
    const disc=add(new THREE.CircleGeometry(.48,20),glass,'athenaeum-dormer-glass');paneUV(disc.geometry);disc.position.set(cu,y0+3.75,dz+.04);
    for(const s of [-1,1]){block(.2,4.3,.24,C.trim,cu+s*2.38,y0+2.3,dz+.02,'athenaeum-dormer-pilaster');block(.16,2.9,.2,C.trim,cu+s*.88,y0+1.75,dz+.02,'athenaeum-dormer-pilaster',false);}
    const wide=3.0,low=base+.5,high=wallTop-.68;
    for(let i=0;i<3;i++){const g=new THREE.PlaneGeometry(wide/3-.12,high-low);paneUV(g);const o=add(g,glass,'athenaeum-tower-glass');o.position.set(cu+(i-1)*wide/3,(low+high)/2,w1+.25);}
    for(let i=0;i<4;i++)block(.14,high-low+.2,.14,C.trim,cu-wide/2+i*wide/3,(low+high)/2,w1+.28,'athenaeum-tower-mullion');
    for(const y of [low-.05,(low+high)/2,high+.05])block(wide+.14,.12,.14,C.trim,cu,y,w1+.28,'athenaeum-tower-mullion');
    for(const [cx,cz,h] of spec.chimneys||[]){const o=block(.95,h,1.3,0x9a5f48,cx,base+h/2-.4,cz,'athenaeum-chimney');o.material=surfaceMaterial('brick',0x9a5f48);block(1.15,.2,1.5,C.accent,cx,base+h-.35,cz,'athenaeum-chimney-cap');}
  }

  // Rounded open-air terraces off each end of the porch, under wine canopies.
  for(const t of spec.terraces||[]){
    const {u,v,radius:r,height=2.9}=t,n=20,edge=Array.from({length:n},(_,i)=>{const a=i*TAU/n;return [u+Math.cos(a)*r,v+Math.sin(a)*r];});
    const deck=add(new THREE.CylinderGeometry(r,r,.2,n),C.floor,'athenaeum-terrace-deck');deck.position.set(u,floorH-.1,v);
    const from=t.open??[0,0];
    for(let i=0;i<n;i++){const a=edge[i],b=edge[(i+1)%n],mid=(i+.5)*TAU/n;
      const low=Math.min(yAt(...a),yAt(...b))-.12,h=floorH-.22-low;if(h>.3)pierced(a,b,low,low,{height:h,rows:Math.max(1,Math.round(h/.42)),pitch:.36,r:.1});
      const d=Math.atan2(Math.sin(mid-from[0]),Math.cos(mid-from[0]));if(Math.abs(d)>from[1])pierced(a,b,floorH,floorH,{pitch:.36});}
    const wine=nightMat('#7d2338','#c2433f',.16,THREE.DoubleSide),y=floorH+height,cone=new THREE.ConeGeometry(r+.7,1.75,n,1,true),tent=add(cone,wine,'athenaeum-terrace-canopy');tent.position.set(u,y+.87,v);
    const skirt=add(new THREE.CylinderGeometry(r+.7,r+.7,.42,n,1,true),wine,'athenaeum-canopy-valance');skirt.position.set(u,y-.2,v);
    for(let i=0;i<n;i+=4)block(.09,height,.09,0xe8e0cc,edge[i][0]*.98+u*.02,floorH+height/2,edge[i][1]*.98+v*.02,'athenaeum-canopy-post',false);
    const bulbs=new THREE.InstancedMesh(new THREE.SphereGeometry(.075,7,5),nightMat('#fff0cf','#ffd48a',6),n*3),m=new THREE.Matrix4();
    for(let i=0;i<n*3;i++){const a=i*TAU/n/3;bulbs.setMatrixAt(i,m.makeTranslation(u+Math.cos(a)*(r+.72),y-.5-.1*Math.abs(Math.sin(i*Math.PI/6)),v+Math.sin(a)*(r+.72)));}
    bulbs.instanceMatrix.needsUpdate=true;bulbs.name='athenaeum-canopy-bulbs';bulbs.userData.keep=true;root.add(bulbs);
    for(const [dx,dz] of [[-.45,-.4],[.5,-.2],[0,.55]]){const g=new THREE.Group();g.position.set(u+dx*r,floorH,v+dz*r);g.add(box(1,.06,1,'#f1ece0',0,.74,0),box(.08,.74,.08,'#5b4b3c',0,.37,0));for(const k of [-1,1])g.add(box(.42,.05,.42,'#6a4a35',k*.78,.46,0),box(.05,.5,.42,'#6a4a35',k*.97,.7,0),box(.32,.44,.32,'#5b4b3c',k*.78,.22,0));g.traverse(o=>{if(o.isMesh)o.name='athenaeum-terrace-table';});root.add(g);}
  }

  // Three-globe lamp standards either side of the stair head.
  for(const s of [-1,1]){
    const u=S+s*2.25,v=wallV+main.depth-.18,g=new THREE.Group();g.position.set(u+s*.36,floorH+.95,v+.24);
    g.add(box(.09,1.5,.09,'#e9e2d0',0,.75,0));for(const [dx,dy] of [[-.32,1.35],[.32,1.35],[0,1.75]]){const o=new THREE.Mesh(new THREE.SphereGeometry(.18,12,9),nightMat('#f6f1e2','#ffdca6',2.6));o.position.set(dx,dy,0);g.add(o,box(Math.abs(dx)||.05,.05,.05,'#e9e2d0',dx/2,1.2,0));}
    g.traverse(o=>{if(o.isMesh)o.name='athenaeum-stair-lamp';});root.add(g);
  }

  // A central flight leads from the veranda to a shared landing. Two curved
  // lower flights leave its sides and frame the fountain on the entrance axis.
  // All treads share their edge vertices with their neighbours; each solid
  // foundation continues below the sampled terrain, including the landings.
  entranceU=S;
  const V0=wallV+main.depth+.1,landingBack=V0+2.4,landingFront=V0+4.2,halfLanding=2.4,stairWidth=1.9;
  const toeV=V0+7.7,feet=[entranceU-6,entranceU+6];
  const toeGrade=Math.max(...feet.map(u=>yAt(u,toeV)));
  const centralDrop=Math.max(.54,(floorH-toeGrade-.2)*.34);
  const middleH=floorH-centralDrop,reports=[];
  const solid=(corners,top,name)=>{
    const shape=new THREE.Shape(corners.map(([u,v])=>new THREE.Vector2(u,-v)));
    const geo=new THREE.ExtrudeGeometry(shape,{depth:1,bevelEnabled:false});geo.rotateX(-Math.PI/2);
    const pos=geo.attributes.position;
    for(let i=0;i<pos.count;i++){
      const u=pos.getX(i),v=pos.getZ(i);
      pos.setY(i,pos.getY(i)<.1?Math.min(yAt(u,v)-.08,top-.16):top);
    }
    geo.computeVertexNormals();return add(geo,C.floor,name);
  };
  const newel=(p,y)=>{
    block(.20,1.08,.20,C.trim,p[0],y+.54,p[1],'athenaeum-stair-newel');
    block(.30,.13,.30,C.trim,p[0],y+1.14,p[1],'athenaeum-newel-cap');
  };
  const halfEntry=1.6,startV=V0,centralSteps=Math.ceil(centralDrop/.18);
  for(let i=0;i<centralSteps;i++){
    const a=startV+(landingBack-startV)*i/centralSteps,b=startV+(landingBack-startV)*(i+1)/centralSteps;
    solid([[entranceU-halfEntry,a],[entranceU+halfEntry,a],[entranceU+halfEntry,b],[entranceU-halfEntry,b]],floorH-centralDrop*(i+1)/centralSteps,'athenaeum-stair-tread');
  }
  solid([[entranceU-halfLanding,landingBack],[entranceU+halfLanding,landingBack],[entranceU+halfLanding,landingFront],[entranceU-halfLanding,landingFront]],middleH,'athenaeum-stair-shared-landing');
  for(const side of [-1,1]){
    const a=[entranceU+side*halfEntry,startV],b=[a[0],landingBack];
    pierced(a,b,floorH,middleH);newel(a,floorH);
    pierced(b,[entranceU+side*halfLanding,landingBack],middleH,middleH);
  }
  pierced([entranceU-halfLanding,landingFront],[entranceU+halfLanding,landingFront],middleH,middleH);
  reports.push({kind:'central',start:[entranceU,startV],end:[entranceU,landingBack],steps:centralSteps,top:floorH,toe:middleH,width:halfEntry*2});
  for(const side of [-1,1]){
    const curve=new THREE.CubicBezierCurve3(
      new THREE.Vector3(entranceU+side*halfLanding,0,V0+3.3),
      new THREE.Vector3(entranceU+side*4.5,0,V0+3.3),
      new THREE.Vector3(entranceU+side*6,0,V0+5.5),
      new THREE.Vector3(entranceU+side*6,0,toeV));
    const toeU=entranceU+side*6;
    const footCorners=[[toeU-stairWidth/2,toeV],[toeU+stairWidth/2,toeV],[toeU+stairWidth/2,toeV+.85],[toeU-stairWidth/2,toeV+.85]];
    const toe=Math.max(...footCorners.map(p=>yAt(...p)))+.20;
    const drop=middleH-toe,steps=Math.max(3,Math.ceil(drop/.18));
    const stations=Array.from({length:steps+1},(_,i)=>{
      const t=i/steps,p=curve.getPointAt(t),d=curve.getTangentAt(t),n=new THREE.Vector3(-d.z,0,d.x).multiplyScalar(stairWidth/2);
      return {left:[p.x+n.x,p.z+n.z],right:[p.x-n.x,p.z-n.z],y:middleH-drop*t,center:[p.x,p.z]};
    });
    for(let i=0;i<steps;i++){
      const a=stations[i],b=stations[i+1];
      solid([a.left,a.right,b.right,b.left],b.y,'athenaeum-stair-tread');
      pierced(a.left,b.left,a.y,b.y,{pitch:.3});pierced(a.right,b.right,a.y,b.y,{pitch:.3});
    }
    solid(footCorners,toe,'athenaeum-stair-foot');
    for(const edge of ['left','right']){
      const a=stations[0][edge],b=stations[steps][edge],end=[b[0],toeV+.85];
      newel(a,middleH);pierced(b,end,toe,toe);newel(end,toe);
    }
    reports.push({kind:'curved',side,start:stations[0].center,end:[toeU,toeV+.85],steps,top:middleH,toe,width:stairWidth,stations});
  }
  if(spec.fountain){
    const {u=S,v=V0+7.4,radius:r=1.5}=spec.fountain;
    const samples=Array.from({length:32},(_,i)=>yAt(u+(r+.2)*Math.cos(i*Math.PI/16),v+(r+.2)*Math.sin(i*Math.PI/16)));
    const low=Math.min(...samples)-.08,lip=Math.max(...samples)+.45;
    const basin=add(new THREE.CylinderGeometry(r+.12,r+.20,lip-low,48),0xc4c0ad,'athenaeum-forecourt-basin');basin.position.set(u,(low+lip)/2,v);
    const water=add(new THREE.CircleGeometry(r,48),surfaceMaterial('water',0x54a9af),'athenaeum-forecourt-water');water.rotation.x=-Math.PI/2;water.position.set(u,lip+.006,v);water.castShadow=false;
    const rim=add(new THREE.TorusGeometry(r+.07,.10,8,48),0xe2ddca,'athenaeum-forecourt-rim');rim.rotation.x=Math.PI/2;rim.position.set(u,lip+.065,v);
    // Dark tiered metal fountain, as in the supplied lakefront photographs.
    const metal=0x343e39;
    for(const [rt,rb,h,y,name] of [[.26,.34,.15,.08,'base'],[.075,.16,.77,.48,'stem'],[.40,.12,.13,.83,'lower-bowl'],[.055,.085,.46,1.12,'upper-stem'],[.25,.08,.10,1.34,'upper-bowl'],[.025,.055,.25,1.50,'finial']]){
      const part=add(new THREE.CylinderGeometry(rt,rb,h,24),metal,'athenaeum-fountain-'+name);part.position.set(u,lip+y,v);
    }
  }
  root.userData.athenaeumFront={stairs:reports,landing:{u:entranceU,back:landingBack,front:landingFront,width:halfLanding*2,y:middleH},fountain:spec.fountain,floorH};
  return root;
}
