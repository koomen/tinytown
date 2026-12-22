// Lenna Hall: an eight-sided shingled bell-cast roof that gathers to a
// four-cornered top, carried by raking masonry buttresses with walk-through
// arches. Cedar walls jut out above the porch beneath a band of windows; a
// lower rear roof runs on in the same plane to a walled equipment court.
import * as THREE from 'three';
import {box,rbox,mat,nightMat} from './kit.js';
import {surfaceMaterial} from './materials.js';
import {lettering} from './lettering.js';

const C={stone:0xcfc2a0,deck:0xaaa493,wood:0x62432c,cedar:0xa4582f,cedarLight:0xb86c3b,rail:0x4b3526,roof:0x85847e,dark:0x3b2d24};
function inset(points,d) {
  return points.map((p,i)=>{
    const a=points[(i+points.length-1)%points.length],b=points[(i+1)%points.length];
    const l0=Math.hypot(p[0]-a[0],p[1]-a[1]),l1=Math.hypot(b[0]-p[0],b[1]-p[1]);
    const n0=[(p[1]-a[1])/l0,-(p[0]-a[0])/l0],n1=[(b[1]-p[1])/l1,-(b[0]-p[0])/l1];
    const k=-d/(1+n0[0]*n1[0]+n0[1]*n1[1]);
    return [p[0]+k*(n0[0]+n1[0]),p[1]+k*(n0[1]+n1[1])];
  });
}
const mix=(p,q,t)=>p.map((v,i)=>v+(q[i]-v)*t);

export function buildLennaHall(spec,ground={}) {
  const root=new THREE.Group();root.name='lenna-covered-porch';
  const outer=spec.outline,porch=spec.porchDepth,inner=inset(outer,porch),floor=spec.floorH,eave=spec.eave,rear=spec.rearEdge??4;
  const yAt=ground.heightAt||(()=>-.2),UP=new THREE.Vector3(0,1,0),N=outer.length;
  const add=(g,m,name,coarse=true)=>{const mesh=new THREE.Mesh(g,typeof m==='number'?mat(m):m);mesh.name=name;mesh.castShadow=true;mesh.receiveShadow=true;if(coarse)mesh.userData.streamCoarse=true;root.add(mesh);return mesh;};
  const place=(m,name,coarse=true)=>{m.name=name;m.castShadow=true;m.receiveShadow=true;if(coarse)m.userData.streamCoarse=true;root.add(m);return m;};
  const block=(w,h,d,c,u,y,v,name,coarse=true)=>place(box(w,h,d,c,u,y,v),name,coarse);
  const beam=(a,b,w,c,name,coarse=true,h=w)=>{const p=new THREE.Vector3(...a),q=new THREE.Vector3(...b),delta=q.clone().sub(p);const m=add(new THREE.BoxGeometry(w,delta.length(),h),c,name,coarse);m.position.copy(p.add(q).multiplyScalar(.5));m.quaternion.setFromUnitVectors(UP,delta.normalize());return m;};
  const slab=(pts,bottom,top,c,name)=>{
    const shape=new THREE.Shape(pts.map(([u,v])=>new THREE.Vector2(u,-v)));
    const geo=new THREE.ExtrudeGeometry(shape,{depth:top-bottom,bevelEnabled:false});geo.rotateX(-Math.PI/2);geo.translate(0,bottom,0);return add(geo,c,name);
  };
  // Triangles wound to face outward and upward, whatever order they arrive in.
  const centre=outer.reduce((p,q)=>[p[0]+q[0]/N,p[1]+q[1]/N],[0,0]);
  const skin=(tris,material,name,coarse=true,flip=false)=>{
    const position=[],a=new THREE.Vector3(),b=new THREE.Vector3(),c=new THREE.Vector3(),n=new THREE.Vector3();
    for(const [p,q,r] of tris) {
      a.set(...p);b.set(...q);c.set(...r);n.crossVectors(b.clone().sub(a),c.clone().sub(a));
      if(n.length()<1e-7)continue;
      const up=n.y>=0;for(const s of up!==flip?[p,q,r]:[p,r,q])position.push(...s);
    }
    const geo=new THREE.BufferGeometry();geo.setAttribute('position',new THREE.Float32BufferAttribute(position,3));geo.computeVertexNormals();return add(geo,material,name,coarse);
  };
  const shingle=surfaceMaterial('shingles',C.roof),ceiling=nightMat('#9a5a34','#ff9a3c',.3);

  // Main roof: eave ring -> knee ring -> four cap corners -> apex. The steep
  // middle tier is concave, so its hips sweep up like a tent.
  // Without surveyed breaks, draw the knee and crown in toward the middle.
  const heart=outer.reduce((p,q)=>[p[0]+q[0]/N,p[1]+q[1]/N],[0,0]),inward=t=>outer.map(p=>mix(p,heart,t)),square=inward(.72);
  const knee=spec.knee??inward(.35),cap=spec.cap??[0,1,2,3].map(i=>mix(square[(2*i)%N],square[(2*i+1)%N],.5)),kneeY=eave+(spec.kneeRise??1.55),capY=eave+(spec.capRise??7.55),apex=capY+.75;
  const Y=(p,y)=>[p[0],y,p[1]],tris=[],soffit=[],hips=[];
  for(let i=0;i<N;i++) {
    const j=(i+1)%N;if(i===rear)continue;
    const quad=[Y(outer[i],eave),Y(outer[j],eave),Y(knee[j],kneeY),Y(knee[i],kneeY)];
    tris.push([quad[0],quad[1],quad[2]],[quad[0],quad[2],quad[3]]);soffit.push([quad[0],quad[1],quad[2]],[quad[0],quad[2],quad[3]]);
  }
  // Which cap corner each knee corner runs to: the octagon folds into a square.
  const to=spec.capOf??knee.map((_,i)=>Math.min(3,i>>1)),rings=6,sweep=t=>[t,kneeY+(capY-kneeY)*(.62*t+.38*t*t)];
  const tier=i=>Array.from({length:rings+1},(_,k)=>{const [t,y]=sweep(k/rings);return Y(mix(knee[i],cap[to[i]],t),y);});
  const tiers=knee.map((_,i)=>tier(i));
  for(let i=0;i<N;i++) {
    const a=tiers[i],b=tiers[(i+1)%N];
    for(let k=0;k<rings;k++)tris.push([a[k],b[k],b[k+1]],[a[k],b[k+1],a[k+1]]);
    hips.push([Y(outer[i],eave),a[0]],...a.slice(1).map((p,k)=>[a[k],p]));
  }
  const mid=[...cap.reduce((p,q)=>[p[0]+q[0]/4,p[1]+q[1]/4],[0,0])];
  for(let i=0;i<4;i++){tris.push([Y(cap[i],capY),Y(cap[(i+1)%4],capY),Y(mid,apex)]);hips.push([Y(cap[i],capY),Y(mid,apex)]);}
  skin(tris,shingle,'lenna-main-roof');
  for(const [a,b] of hips)if(!(a[1]===eave&&[rear,(rear+1)%N].some(i=>outer[i][0]===a[0]&&outer[i][2]===a[2])))
    beam([a[0],a[1]+.05,a[2]],[b[0],b[1]+.05,b[2]],.17,0x6f6e69,'lenna-hip-cap',false,.1);
  // The rear roof continues the skirt in one plane down to a lower eave.
  if(spec.annexOutline) {
    const p=knee[rear],q=knee[(rear+1)%N],L=Math.hypot(q[0]-p[0],q[1]-p[1]),n=[(q[1]-p[1])/L,-(q[0]-p[0])/L];
    const out=([u,v])=>(u-p[0])*n[0]+(v-p[1])*n[1],far=Math.max(...spec.annexOutline.map(out)),low=spec.annexEave??4.3;
    const ring=[p,outer[rear],...spec.annexOutline,outer[(rear+1)%N],q].map(o=>[o[0],kneeY-(kneeY-low)*Math.max(0,out(o))/far,o[1]]);
    const flat=THREE.ShapeUtils.triangulateShape(ring.map(o=>new THREE.Vector2(o[0],o[2])),[]).map(t=>t.map(i=>ring[i]));
    skin(flat,shingle,'lenna-annex-roof');
    skin(flat.map(t=>t.map(o=>[o[0],o[1]-.3,o[2]])),mat(C.dark),'lenna-annex-soffit',false,true);
    for(let i=1;i<ring.length-2;i++)beam([ring[i][0],ring[i][1]-.13,ring[i][2]],[ring[i+1][0],ring[i+1][1]-.13,ring[i+1][2]],.16,C.dark,'lenna-annex-fascia',true,.3);
  }
  skin(soffit.map(t=>t.map(o=>[o[0],o[1]-.34,o[2]])),ceiling,'lenna-soffit',false,true);
  for(let i=0;i<N;i++) {
    if(i===rear)continue;const a=outer[i],b=outer[(i+1)%N];
    beam([a[0],eave-.17,a[1]],[b[0],eave-.17,b[1]],.2,C.dark,'lenna-main-roof-fascia',true,.36);
    beam([a[0],eave+.03,a[1]],[b[0],eave+.03,b[1]],.26,0x5f605c,'lenna-gutter',false,.08);
  }

  slab(inset(outer,.9),floor-.20,floor,C.deck,'lenna-wraparound-deck');
  const deck=inset(outer,.9);
  // Fill under the veranda to the local terrain, including its downhill side.
  for(let i=0;i<N;i++){
    if(i===rear)continue; // the rear annex joins the hall here
    const a=deck[i],b=deck[(i+1)%N],L=Math.hypot(b[0]-a[0],b[1]-a[1]);
    const n=Math.ceil(L/1.5);
    for(let j=0;j<n;j++){
      const t=(j+.5)/n,u=a[0]+(b[0]-a[0])*t,v=a[1]+(b[1]-a[1])*t;
      const bottom=Math.min(yAt(u,v),yAt(u+(b[0]-a[0])/n/2,v+(b[1]-a[1])/n/2))-.15;
      if(bottom<floor-.2){const m=block(L/n+.025,floor-.2-bottom,.32,C.stone,u,(floor-.2+bottom)/2,v,'lenna-porch-foundation');m.rotation.y=-Math.atan2(b[1]-a[1],b[0]-a[0]);}
    }
  }
  const frame=(ring,i)=>{const a=ring[i],b=ring[(i+1)%N],L=Math.hypot(b[0]-a[0],b[1]-a[1]),t=[(b[0]-a[0])/L,(b[1]-a[1])/L],n=[t[1],-t[0]];return {a,b,L,t,n,yaw:-Math.atan2(t[1],t[0]),at:(d,o=0)=>[a[0]+t[0]*d+n[0]*o,a[1]+t[1]*d+n[1]*o]};};
  const rail=(a,b)=>{
    beam([a[0],floor+1.02,a[1]],[b[0],floor+1.02,b[1]],.15,C.rail,'lenna-porch-handrail',true,.09);
    beam([a[0],floor+.17,a[1]],[b[0],floor+.17,b[1]],.1,C.rail,'lenna-porch-lower-rail',false);
    const L=Math.hypot(b[0]-a[0],b[1]-a[1]),n=Math.max(1,Math.round(L/.3));
    for(let j=1;j<n;j++){
      const f=j/n,u=a[0]+f*(b[0]-a[0]),v=a[1]+f*(b[1]-a[1]);
      block(.07,.78,.07,C.rail,u,floor+.58,v,'lenna-porch-baluster',false);
      block(.13,.24,.13,C.rail,u,floor+.5,v,'lenna-porch-baluster-turning',false);
    }
    const posts=Math.max(1,Math.round(L/2.6));
    for(let j=0;j<=posts;j++){const f=j/posts;block(.17,1.2,.17,C.rail,a[0]+f*(b[0]-a[0]),floor+.6,a[1]+f*(b[1]-a[1]),'lenna-porch-post',false);}
  };
  const stairs=6.4;
  for(let i=0;i<N;i++){
    if(i===rear)continue;
    const f=frame(inset(outer,1.15),i);
    if(i===0){rail(f.at(.3),f.at(f.L/2-stairs/2));rail(f.at(f.L/2+stairs/2),f.at(f.L-.3));}
    else rail(f.at(.3),f.at(f.L-.3));
  }

  // Walls: vertical cedar below, a lapped soffit box that jets out at mid
  // height, then a recessed strip of timber-framed windows under the roof.
  const boards=nightMat('#a4582f','#ff7a26',.17),boards2=nightMat('#98502b','#ff7a26',.13),lap=nightMat('#b06a3a','#ff9838',.24),lap2=nightMat('#a56134','#ff9838',.19);
  const glow=nightMat('#54605c','#ffb45a',1.1),jet0=floor+3.15,jet1=floor+4.5,out=.85;
  for(let i=0;i<N;i++) {
    if(i===rear)continue;
    const f=frame(inner,i),m0=.34,W=f.L-2*m0,n=Math.round(W/.34);
    for(let k=0;k<n;k++) {
      const [u,v]=f.at(m0+W*(k+.5)/n,.05),o=block(W/n-.025,jet0-floor,.07,C.cedar,u,(jet0+floor)/2,v,'lenna-wall-board',false);
      o.material=k%2?boards:boards2;o.rotation.y=f.yaw;
    }
    // Sloped lapped boards: the box grows outward as it rises.
    const laps=8;
    for(let k=0;k<laps;k++) {
      const t=(k+.5)/laps,[u,v]=f.at(f.L/2,.06+out*Math.min(1,t*1.5)),o=block(W,(jet1-jet0)/laps+.03,.12,C.cedarLight,u,jet0+(jet1-jet0)*t,v,'lenna-jetty-lap',k%3===0);
      o.material=k%2?lap:lap2;o.rotation.y=f.yaw;o.rotation.order='YXZ';o.rotation.x=.12;
    }
    {const [u,v]=f.at(f.L/2,out/2+.06),o=block(W,.08,out+.08,C.wood,u,jet1+.03,v,'lenna-jetty-shelf');o.rotation.y=f.yaw;}
    // Clerestory: groups of three lights between plain boards.
    const groups=Math.max(1,Math.round(W/4.4)),y=(jet1+eave)/2+.02,h=Math.min(.95,eave-jet1-.5);
    for(let k=0;k<groups;k++) {
      const c=m0+W*(k+.5)/groups,w=Math.min(3.5,W/groups-.55);
      const [bu,bv]=f.at(c,.07),back=block(w+.3,h+.26,.1,C.wood,bu,y,bv,'lenna-clerestory-frame',false);back.rotation.y=f.yaw;
      for(let p=0;p<3;p++){const [u,v]=f.at(c+(p-1)*w/3,.13),o=block(w/3-.13,h,.06,0x54605c,u,y,v,'lenna-clerestory-glass',false);o.material=glow;o.rotation.y=f.yaw;}
    }
  }
  // Brass letters on a long board, a servery hatch below, and porch benches.
  {
    const f=frame(inner,0);
    const [su,sv]=f.at(f.L/2,out+.2),board=block(7.0,.5,.1,0x9a7a3c,su,jet1-.42,sv,'lenna-name-board');board.rotation.y=f.yaw;
    const [tu,tv]=f.at(f.L/2,out+.27),name=lettering('ELIZABETH S. LENNA HALL',6.8,.42,{bg:'#a3823f',fg:'#ecd79a',spacing:1});
    name.position.set(tu,jet1-.42,tv);name.rotation.y=Math.atan2(f.n[0],f.n[1]);name.name='lenna-name-lettering';root.add(name);
    const [hu,hv]=f.at(f.L/2,.12),hatch=block(3.7,1.25,.12,C.dark,hu,floor+1.75,hv,'lenna-front-hatch');hatch.rotation.y=f.yaw;
    const [iu,iv]=f.at(f.L/2,.19),light=block(3.4,.55,.06,C.cedar,iu,floor+1.98,iv,'lenna-hatch-panel',false);light.material=boards2;light.rotation.y=f.yaw;
    const [lu,lv]=f.at(f.L/2,.3),sill=block(3.9,.1,.42,C.stone,lu,floor+1.12,lv,'lenna-hatch-sill',false);sill.rotation.y=f.yaw;
    for(const s of [-1,1]) {
      const [bu,bv]=f.at(f.L/2+s*4.6,.62),g=new THREE.Group();g.position.set(bu,floor,bv);g.rotation.y=f.yaw+Math.PI;
      for(const z of [-.18,0,.18])g.add(box(2.6,.05,.15,'#cbb98a',0,.46,z));
      for(const yy of [.66,.84])g.add(box(2.6,.12,.05,'#cbb98a',0,yy,.27));
      for(const x of [-1.1,1.1])g.add(box(.1,.46,.5,'#6a5640',x,.23,0));
      g.traverse(o=>{if(o.isMesh)o.name='lenna-porch-bench';});root.add(g);
    }
  }

  // Painted masonry buttresses rake from the wall head to a low outer pier;
  // each is pierced by a round arch that meets the porch floor.
  const stoneGlow=nightMat('#cfc2a0','#ffae45',.2);
  for(let i=0;i<N;i++){
    if(i===rear||i===(rear+1)%N)continue;
    const a=inner[i],b=inset(outer,.55)[i],dx=b[0]-a[0],dz=b[1]-a[1],L=Math.hypot(dx,dz);
    const r=Math.min(1.02,(L-1.5)/2),x0=L*.44-r,x1=x0+2*r,spring=1.05,foot=Math.min(yAt(...b),yAt(...a))-floor-.35,low=2.75,high=eave-floor-.12;
    const shape=new THREE.Shape();shape.moveTo(0,foot);shape.lineTo(0,0);shape.lineTo(x0,0);shape.lineTo(x0,spring);
    shape.absarc((x0+x1)/2,spring,r,Math.PI,0,true);shape.lineTo(x1,0);shape.lineTo(x1,foot);shape.lineTo(L,foot);
    shape.lineTo(L,low);shape.lineTo(.62,high);shape.lineTo(0,high);shape.closePath();
    const geo=new THREE.ExtrudeGeometry(shape,{depth:.66,bevelEnabled:false,curveSegments:14});geo.translate(0,0,-.33);
    const m=add(geo,stoneGlow,'lenna-arched-porch-support');m.position.set(a[0],floor,a[1]);m.rotation.y=-Math.atan2(dz,dx);
    const cap=beam([a[0]+dx*.62/L,floor+high+.03,a[1]+dz*.62/L],[b[0],floor+low+.03,b[1]],.74,C.stone,'lenna-buttress-coping',false,.09);cap.material=stoneGlow;
    cap.quaternion.setFromRotationMatrix(new THREE.Matrix4().makeBasis(new THREE.Vector3(-dz/L,0,dx/L),new THREE.Vector3(dx,low-high,dz).normalize(),new THREE.Vector3().crossVectors(new THREE.Vector3(-dz/L,0,dx/L),new THREE.Vector3(dx,low-high,dz).normalize())));
  }
  // Festoon bulbs line the outer edge of the soffit.
  const bulbs=[];
  for(let i=0;i<N;i++){if(i===rear)continue;const f=frame(inset(outer,.6),i),n=Math.round(f.L/1.3);for(let k=0;k<n;k++){const [u,v]=f.at(f.L*(k+.5)/n);bulbs.push([u,eave-.34,v]);}}
  const lamps=new THREE.InstancedMesh(new THREE.SphereGeometry(.07,7,5),nightMat('#fff0cf','#ffd48a',6),bulbs.length),matrix=new THREE.Matrix4();
  bulbs.forEach((p,i)=>lamps.setMatrixAt(i,matrix.makeTranslation(...p)));lamps.instanceMatrix.needsUpdate=true;lamps.name='lenna-soffit-bulbs';lamps.userData.keep=true;root.add(lamps);

  // White-walled court for the ventilation plant behind the annex.
  if(spec.court) {
    for(let i=1;i<spec.court.length;i++) {
      const a=spec.court[i-1],b=spec.court[i],L=Math.hypot(b[0]-a[0],b[1]-a[1]),low=Math.min(yAt(...a),yAt(...b))-.2,top=Math.max(yAt(...a),yAt(...b))+1.7;
      const o=block(L+.2,top-low,.24,0xd9d6cc,(a[0]+b[0])/2,(top+low)/2,(a[1]+b[1])/2,'lenna-court-wall');o.rotation.y=-Math.atan2(b[1]-a[1],b[0]-a[0]);
    }
    for(const [u,v,w,d,h,yaw=0] of spec.units||[]) {
      const base=yAt(u,v),o=place(rbox(w,h,d,'#c9ccc8',.05,u,base+h/2,v),'lenna-court-unit',false);o.rotation.y=yaw;
      for(let k=0;k<Math.floor(w/1.1);k++){const fan=new THREE.Mesh(new THREE.CylinderGeometry(.4,.4,.08,14),mat('#7f8583')),x=(k+.5)*1.1-w/2+.05;fan.position.set(u+x*Math.cos(yaw),base+h+.03,v-x*Math.sin(yaw));fan.name='lenna-court-fan';root.add(fan);}
    }
  }

  // One broad entrance flight. Its solid risers reach below the ground at
  // both edges; rail feet follow the same height as their respective tread.
  const {a,b,t,n}=frame(deck,0),center=[(a[0]+b[0])/2,(a[1]+b[1])/2],width=stairs,run=2.2;
  const at=(across,o)=>[center[0]+t[0]*across+n[0]*o,center[1]+t[1]*across+n[1]*o];
  const toe=Math.max(...[-width/2,0,width/2].map(u=>yAt(...at(u,run)))),rise=Math.max(.18,floor-toe),steps=Math.max(1,Math.ceil(rise/.18));
  const report=[];
  for(let i=0;i<steps;i++){
    const o=run*(i+.5)/steps,top=floor-rise*(i+1)/steps+.025;
    const bottom=Math.min(...[-width/2,0,width/2].map(u=>yAt(...at(u,o+run/steps/2))))-.14;
    const p=at(0,o),m=block(width,Math.max(.08,top-bottom),run/steps+.025,C.deck,p[0],(top+bottom)/2,p[1],'lenna-entrance-step');m.rotation.y=-Math.atan2(t[1],t[0]);
    report.push({top,bottom,point:p});
  }
  for(const u of [-width/2+.12,0,width/2-.12]){
    const p=at(u,-.12),q=at(u,run-.12);
    beam([p[0],floor+.90,p[1]],[q[0],toe+.93,q[1]],.06,0x3a3029,'lenna-stair-handrail');
    for(const f of [0,.5,1]){const o=-.12+run*f,pt=at(u,o),y=floor-rise*f;beam([pt[0],y,pt[1]],[pt[0],y+.90,pt[1]],.055,0x3a3029,'lenna-stair-rail-post');}
  }
  root.userData.lennaHall={outline:outer,inner,porchDepth:porch,steps:report,toe,floor};
  return root;
}
