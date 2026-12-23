// The rebuilt (2017) amphitheater roof: one long standing-seam gable, the
// "nave", rising out of a shallower skirt, with braced columns, a shingled and
// louvred audience gable, and two free-standing entry canopies.
import * as THREE from 'three';
import {box,mat} from './kit.js';
import {surfaceMaterial} from './materials.js';

const metal=color=>surfaceMaterial('standing-seam',color);
function triangles(positions,material,name) {
  const geometry=new THREE.BufferGeometry();
  geometry.setAttribute('position',new THREE.Float32BufferAttribute(positions.flat(),3));geometry.computeVertexNormals();
  const o=new THREE.Mesh(geometry,material);o.name=name;return o;
}
const up=new THREE.Vector3(0,1,0);
function strut(a,b,w,d,color,name) {
  const p=new THREE.Vector3(...a),q=new THREE.Vector3(...b),v=q.clone().sub(p),length=v.length();
  const o=box(w,length,d,color,(a[0]+b[0])/2,(a[1]+b[1])/2,(a[2]+b[2])/2);
  o.quaternion.setFromUnitVectors(up,v.normalize());o.name=name;return o;
}

// Exterior skin as upward-wound triangles, so its reverse can be the soffit.
export function naveSkin(L,eave,rise,skirtRise) {
  const {roofOutline:ring,naveX,naveHalf:nh,start}=L,shoulder=eave+skirtRise,ridge=eave+rise,out=[];
  const top=ring.map(([x,z])=>[Math.min(naveX,Math.max(start,x)),shoulder,Math.sign(z)*nh]);
  const push=(...p)=>{
    const [a,b,c]=p,n=(b[2]-a[2])*(c[0]-a[0])-(b[0]-a[0])*(c[2]-a[2]);
    if(Math.abs(n)<1e-6)return;out.push(...(n>0?[a,b,c]:[a,c,b]));
  };
  for(let i=0;i<ring.length-1;i++) {
    const a=[ring[i][0],eave,ring[i][1]],b=[ring[i+1][0],eave,ring[i+1][1]],c=top[i+1],d=top[i];
    push(a,b,c);push(a,c,d);
  }
  const x0=start,x1=naveX+.45;
  for(const s of [-1,1]) {
    const a=[x0,shoulder,s*nh],b=[x1,shoulder,s*nh],c=[x1,ridge,0],d=[x0,ridge,0];
    push(a,b,c);push(a,c,d);
  }
  return out;
}

export function buildNave(L,{eave,rise,skirtRise,roofColor,trim,gableColor='#7d8480'}) {
  const g=new THREE.Group(),{naveX,naveHalf:nh,start,roofOutline:ring}=L,shoulder=eave+skirtRise,ridge=eave+rise;
  const add=(o,name)=>{if(name)o.name=name;g.add(o);return o;};
  add(triangles(naveSkin(L,eave,rise,skirtRise),metal(roofColor),'amphitheater-roof'));
  const shingle=surfaceMaterial('shingles',gableColor).clone();shingle.side=THREE.DoubleSide;
  // Audience gable and the short rear one above the stage-house roof.
  for(const [x,s] of [[naveX,1],[start+.02,-1]])
    add(triangles(s>0?[[x,shoulder-.3,nh],[x,shoulder-.3,-nh],[x,ridge-.05,0]]:[[x,shoulder-.3,-nh],[x,shoulder-.3,nh],[x,ridge-.05,0]],shingle,'amphitheater-gable'));
  const pale='#d9ddd8';
  for(const s of [-1,1]) {
    // Raking edge, gutter line at the change of pitch, and snow rails.
    add(strut([naveX+.42,shoulder-.02,s*nh],[naveX+.42,ridge+.02,0],.1,.26,pale,'amphitheater-nave-rake'));
    for(const t of [.14,.5]) {
      const z=s*nh*(1-t),y=shoulder+(ridge-shoulder)*t+.12;
      add(box(naveX-start-.6,.045,.045,'#cfd5d3',(naveX+start)/2,y,z),'amphitheater-snow-rail');
    }
  }
  // A cream wall closes the skirt where it returns to the stage house.
  const reach=L.half-L.rearWingChamferSpan,x=start+.01,low=eave-.25,end=mat(trim).clone();end.side=THREE.DoubleSide;
  add(triangles([[x,low,-reach],[x,low,reach],[x,shoulder,nh],[x,low,-reach],[x,shoulder,nh],[x,shoulder,-nh]],end,'amphitheater-skirt-end'));
  add(strut([start,ridge+.05,0],[naveX+.45,ridge+.05,0],.16,.3,pale,'amphitheater-ridge-cap'));
  // A pair of narrow cream louvres sits just below the middle of the gable.
  for(const z of [-.42,.42]) {
    const y=shoulder+(ridge-shoulder)*.36,w=.68,h=1.55;
    add(box(.14,h,w,trim,naveX+.06,y,z),'amphitheater-gable-louver');
    for(let i=0;i<8;i++)add(box(.1,.055,w-.16,'#b9b196',naveX+.13,y-h/2+.17+i*(h-.3)/7,z),'amphitheater-gable-louver-slat');
  }
  const flat=[];for(const [x,z] of ring)flat.push([x,z]);
  // Metal drip edge above the cream fascia.
  for(let i=0;i<flat.length-1;i++)
    add(strut([flat[i][0],eave+.05,flat[i][1]],[flat[i+1][0],eave+.05,flat[i+1][1]],.14,.12,'#aab3b2','amphitheater-gutter'));
  return g;
}

// Square columns a little inside the drip line, each with four curved-looking
// diagonal braces under the ceiling.
export function buildColumns(L,{eave,trim,groundAt}) {
  const g=new THREE.Group(),{roofOutline:ring,start,naveX,naveHalf}=L,inset=1.5;
  const add=(o,name)=>{if(name)o.name=name;g.add(o);return o;};
  const column=(x,z,w,bottom,top,reach)=>{
    add(box(w,top-bottom,w,trim,x,(top+bottom)/2,z),'amphitheater-post');
    add(box(w+.16,.22,w+.16,trim,x,top-reach*1.18,z),'amphitheater-post-collar');
    for(const [dx,dz] of [[1,0],[-1,0],[0,1],[0,-1]])
      add(strut([x+dx*w*.4,top-reach*1.12,z+dz*w*.4],[x+dx*reach,top-.02,z+dz*reach],.17,.17,trim,'amphitheater-post-brace'));
  };
  const placed=[];
  for(let i=0;i<ring.length-1;i++) {
    const a=ring[i],b=ring[i+1],dx=b[0]-a[0],dz=b[1]-a[1],length=Math.hypot(dx,dz);
    const n=Math.max(1,Math.round(length/7.6)),nx=-dz/length*inset,nz=dx/length*inset;
    for(let j=0;j<=n;j++) {
      const x=a[0]+dx*j/n+nx,z=a[1]+dz*j/n+nz;
      if(x<start+.6||placed.some(p=>Math.hypot(p[0]-x,p[1]-z)<3.4))continue;
      placed.push([x,z]);column(x,z,.42,groundAt(x,z),eave-.16,1.25);
    }
  }
  // Tall steel columns carry the nave through the seating bowl.
  const inner=[];
  for(const s of [-1,1])for(let i=0;i<4;i++) {
    const x=start+7+(naveX-start-9)*i/3,z=s*naveHalf*.94;inner.push([x,z]);
  }
  return {group:g,inner};
}

export function buildInnerColumns(inner,{top,bottomAt,trim}) {
  const g=new THREE.Group();
  for(const [x,z] of inner) {
    const bottom=bottomAt(x,z),o=new THREE.Mesh(new THREE.CylinderGeometry(.26,.26,top-bottom,12),mat(trim));
    o.position.set(x,(top+bottom)/2,z);o.name='amphitheater-bowl-column';g.add(o);
  }
  return g;
}

// Low gabled ticket shelter on four dark posts with raking braces; the ridge
// crosses the middle of its long side.
export function buildEntryCanopy({length=8,depth=3.6,height=3.1,roofColor='#aab0ad'}) {
  const g=new THREE.Group(),dark='#554a40',edge='#6b5f52';
  const top=height,rise=length*.065,half=length/2,d=depth/2;
  const add=(o,name)=>{o.name=name;g.add(o);return o;};
  const roof=[];
  for(const side of [-1,1]) {
    const a=[0,top+rise,-d-.35],b=[0,top+rise,d+.35],p=[side*(half+.4),top,-d-.35],q=[side*(half+.4),top,d+.35];
    roof.push(...(side>0?[a,b,q,a,q,p]:[b,a,p,b,p,q]));
  }
  const skin=triangles(roof,metal(roofColor).clone(),'amphitheater-entry-roof');skin.material.side=THREE.DoubleSide;add(skin,'amphitheater-entry-roof');
  for(const z of [-d-.35,d+.35])for(const side of [-1,1]) {
    add(strut([0,top+rise-.09,z],[side*(half+.4),top-.09,z],.1,.2,dark,'amphitheater-entry-edge'),'amphitheater-entry-edge');
    add(strut([side*half*.96,top-.2,z],[0,top-.2,z],.08,.12,edge,'amphitheater-entry-tie'),'amphitheater-entry-tie');
  }
  for(const x of [-half*.62,half*.62])for(const z of [-d*.75,d*.75]) {
    add(box(.17,top+1.4,.17,dark,x,(top-1.6)/2,z),'amphitheater-entry-post'); // reaches the paving on a slope
    for(const side of [-1,1])add(strut([x,top-1.05,z],[x+side*.95,top-.18,z],.09,.09,dark,'amphitheater-entry-brace'),'amphitheater-entry-brace');
  }
  g.traverse(o=>{if(o.isMesh&&/roof|post/.test(o.name))o.userData.streamCoarse=true;});
  return g;
}

// Pipe organ, choir loft and panelled stage walls beneath the rear of the nave.
export function buildChoir({x,floor,half,trim,seat}) {
  const g=new THREE.Group(),add=(o,name)=>{o.name=name;g.add(o);return o;};
  const wood='#8b6a47',pipe='#a98a63',screen='#d8cda9',deck=floor+3.3;
  add(box(.4,8.2,half*2,screen,x-2.3,floor+6.4,0),'amphitheater-organ-wall');
  for(let i=0;i<10;i++)add(box(.05,.05,half*2,'#c4b88f',x-2.07,floor+2.8+i*.8,0),'amphitheater-organ-wall-joint');
  add(box(3.9,.35,half*1.72,trim,x+.2,deck,0),'amphitheater-choir-balcony');
  add(box(.18,1.05,half*1.72,screen,x+2.1,deck+.55,0),'amphitheater-choir-front');
  add(box(.26,.1,half*1.72,wood,x+2.1,deck+1.1,0),'amphitheater-choir-rail');
  for(let r=0;r<4;r++)add(box(.62,.42+.34*r,half*1.62,seat,x+1.35-r*.85,deck+.3+.17*r,0),'amphitheater-choir-bench');
  for(let r=0;r<4;r++)add(box(.1,.5,half*1.62,'#6d4f38',x+1.1-r*.85,deck+.75+.34*r,0),'amphitheater-choir-back');
  // Three bays of brown pipes; the tops dip toward the middle of each bay.
  const bay=half*.42;
  for(const b of [-1,0,1]) {
    const cz=b*(bay+.35);
    add(box(.7,1.5,bay,wood,x-1.95,deck+2.2,cz),'amphitheater-organ-case');
    for(const s of [-1,1])add(box(.75,6.1,.2,wood,x-1.95,deck+4,cz+s*(bay/2+.1)),'amphitheater-organ-case');
    for(let i=0;i<13;i++) {
      const u=(i-6)/6,h=2.6+1.0*u*u,o=new THREE.Mesh(new THREE.CylinderGeometry(bay/30,bay/30,h,8),mat(pipe));
      o.position.set(x-1.72,deck+2.95+h/2,cz+u*bay*.46);add(o,'amphitheater-organ');
    }
  }
  // Angled returns either side of the stage opening.
  for(const s of [-1,1]) {
    const o=box(6.6,6.4,.3,screen,x+3.4,floor+4.6,s*(half*.98));o.rotation.y=s*.22;add(o,'amphitheater-stage-wing');
  }
  return g;
}

export {strut};
