// The rebuilt hall's stage as photographed from the seats: a honey-oak
// platform with a bowed front, a faceted cream choir loft wrapped round its
// back, and the Massey Memorial Organ in three tall bays of dark pipes.
// Canonical auditorium coordinates: audience at +x, stage house at -x.
import * as THREE from 'three';
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js';

export const STAGE={height:.95,half:13.6,loft:3.85,row:.86,rise:.47,rows:6,wing:15.1,centre:5.4,aisle:6.9};

// Edge of the bowed platform: nearest the audience on the centre line.
export function stageFront(start,z) {
  const t=Math.min(1,Math.abs(z)/STAGE.half);
  return start+10.9+6.2*Math.sqrt(1-Math.min(.999,t*t*.94));
}
// Front row of the choir loft: straight behind the platform, curling forward
// along its sides.
export function loftLine(start,z) {
  const t=Math.max(0,Math.abs(z)-2);
  return start+6+.032*t*t;
}

export function buildStage({start,floor,roofAt,trim,seat,material}) {
  const g=new THREE.Group(),parts=new Map(),back=start+.3;
  const cream='#dccb98',pale='#e6d8ab',steel='#a9aaa4',dark='#33332f';
  // Every piece joins one mesh for its name and colour.
  const put=(geometry,color,name,night=.24,options)=>{
    const key=`${name}|${color}`;
    if(!parts.has(key))parts.set(key,{geometries:[],color,name,night,options});
    const flat=geometry.index?geometry.toNonIndexed():geometry;
    flat.deleteAttribute('uv');parts.get(key).geometries.push(flat);
  };
  const block=(sx,sy,sz,x,y,z,color,name,night,options,turn=0)=>{
    const geo=new THREE.BoxGeometry(sx,sy,sz);if(turn)geo.rotateY(turn);
    geo.translate(x,y,z);put(geo,color,name,night,options);
  };
  const quads=(list,color,name,night)=>{
    const p=[];for(const [a,b,c,d] of list)p.push(...a,...b,...c,...a,...c,...d);
    const geo=new THREE.BufferGeometry();geo.setAttribute('position',new THREE.Float32BufferAttribute(p,3));
    geo.computeVertexNormals();put(geo,color,name,night);
  };
  // An upright board from a to b, standing on y0.
  const board=(a,b,y0,y1,thick,color,name,night)=>{
    const dx=b[0]-a[0],dz=b[1]-a[1];
    block(Math.hypot(dx,dz)+.01,y1-y0,thick,(a[0]+b[0])/2,(y0+y1)/2,(a[1]+b[1])/2,color,name,night,undefined,-Math.atan2(dz,dx));
  };
  const rail=(a,b,r,color=steel,name='amphitheater-stage-rail')=>{
    const p=new THREE.Vector3(...a),v=new THREE.Vector3(...b).sub(p),geo=new THREE.CylinderGeometry(r,r,v.length(),6,1,true);
    geo.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0,1,0),v.clone().normalize()));
    geo.translate(p.x+v.x/2,p.y+v.y/2,p.z+v.z/2);put(geo,color,name,.16);
  };
  const span=(z0,z1,step)=>{const n=Math.max(1,Math.round((z1-z0)/step));return Array.from({length:n+1},(_,i)=>z0+(z1-z0)*i/n);};

  // Platform: boards run across the stage, each a slightly different oak.
  const deck=floor+STAGE.height,oak=['#b98350','#c08a56','#b07a48','#c4915f'];
  const edge=span(-STAGE.half,STAGE.half,.85).map(z=>[stageFront(start,z),z]);
  const shape=new THREE.Shape([[back,-STAGE.half],...edge,[back,STAGE.half]].map(([x,z])=>new THREE.Vector2(x,-z)));
  const body=new THREE.ExtrudeGeometry(shape,{depth:STAGE.height-.03,bevelEnabled:false});
  body.rotateX(-Math.PI/2);body.translate(0,floor,0);put(body,'#b98350','amphitheater-stage',.35);
  const halfAt=x=>{ // half-width of the platform at depth x
    const u=(x-start-10.9)/6.2;return u<=0?STAGE.half:STAGE.half*Math.min(1,Math.sqrt(Math.max(0,(1-u*u)/.94)));
  };
  let seed=17;const next=()=>(seed=(seed*16807)%2147483647)/2147483647;
  const tip=stageFront(start,0);
  for(let x=back+1.6;x<tip-.05;x+=.3) {
    const x1=Math.min(tip,x+.292),reach=Math.min(halfAt(x),halfAt(x1));
    for(let z=-reach;z<reach-.05;) {
      const end=Math.min(reach,z+2.2+next()*3.6),color=oak[Math.floor(next()*4)];
      quads([[[x,deck,z],[x,deck,end-.012],[x1,deck,end-.012],[x1,deck,z]]],color,'amphitheater-stage-board',.35);z=end;
    }
  }
  // Cream nosing above steel pickets on a dark void.
  for(let i=1;i<edge.length;i++) {
    const a=edge[i-1],b=edge[i],out=p=>[p[0]+.05,p[1]*1.004];
    board(out(a),out(b),floor,deck-.2,.05,dark,'amphitheater-stage-void',0);
    board(out(a),out(b),deck-.34,deck+.025,.2,pale,'amphitheater-stage-nosing',.3);
    board(out(a),out(b),floor,floor+.12,.16,pale,'amphitheater-stage-nosing',.3);
    const n=Math.max(1,Math.round(Math.hypot(b[0]-a[0],b[1]-a[1])/.2));
    for(let k=0;k<n;k++){const t=(k+.5)/n;block(.03,STAGE.height-.4,.03,a[0]+(b[0]-a[0])*t+.11,floor+(STAGE.height-.4)/2+.06,(a[1]+(b[1]-a[1])*t)*1.006,steel,'amphitheater-stage-picket',.16);}
  }
  // Steel guard rails down each side of the platform.
  for(const s of [-1,1]) {
    const x0=start+4.4,x1=start+11.4,z=s*(STAGE.half-.12);
    rail([x0,deck+1.05,z],[x1,deck+1.05,z],.035);rail([x0,deck+.12,z],[x1,deck+.12,z],.025);
    for(let i=0;i<=5;i++)rail([x0+(x1-x0)*i/5,deck,z],[x0+(x1-x0)*i/5,deck+1.05,z],.032);
    for(let x=x0+.14;x<x1;x+=.14)block(.018,.92,.018,x,deck+.58,z,steel,'amphitheater-stage-picket',.16);
  }

  // Choir loft. Its beadboard front is faceted, stepping at every joint.
  const loft=floor+STAGE.loft,soffit=loft-.42,cap=loft+1.02;
  const facets=[[0,6.75,1.95,6.75],[1.95,7.15,5.5,7.35],[5.5,7,6.8,7.2],[6.8,7.65,11,9.1],[11,9.65,STAGE.wing,12.25]];
  for(const s of [-1,1])facets.forEach(([z0,x0,z1,x1],i)=>{
    const a=[start+x0,s*z0],b=[start+x1,s*z1],length=Math.hypot(b[0]-a[0],b[1]-a[1]);
    board(a,b,soffit,cap,.16,cream,'amphitheater-choir-front',.3);
    board(a,b,cap,cap+.07,.27,pale,'amphitheater-choir-cap',.34);
    board(a,b,soffit-.02,soffit+.12,.2,pale,'amphitheater-choir-cap',.34);
    for(let t=.12;t<length;t+=.24) {
      const u=t/length;block(.012,cap-soffit-.16,.016,a[0]+(b[0]-a[0])*u+.082,(cap+soffit)/2+.04,a[1]+(b[1]-a[1])*u,'#bba972','amphitheater-choir-bead',.2);
    }
    const p=facets[i+1];
    if(p)board([start+Math.min(x1,p[1]),s*z1],[start+Math.max(x1,p[1]),s*z1],soffit,cap+.07,.16,cream,'amphitheater-choir-front',.3);
    const ra=[a[0]-.02,cap+.36,a[1]],rb=[b[0]-.02,cap+.36,b[1]];
    rail(ra,rb,.03);rail([ra[0],cap+.2,ra[2]],[rb[0],cap+.2,rb[2]],.02);
    const posts=Math.max(1,Math.round(length/1.5));
    for(let k=0;k<=posts;k++){const u=k/posts;rail([a[0]+(b[0]-a[0])*u-.02,cap,a[1]+(b[1]-a[1])*u],[a[0]+(b[0]-a[0])*u-.02,cap+.36,a[1]+(b[1]-a[1])*u],.022);}
    // Underside, and the walkway in front of the first row.
    for(const [y,name] of [[soffit,'amphitheater-choir-soffit'],[loft,'amphitheater-choir-balcony']]) {
      const q=[[back,y,s*z0],[back,y,s*z1],[b[0],y,b[1]],[a[0],y,a[1]]];
      quads([(y===soffit)===(s>0)?q:[q[3],q[2],q[1],q[0]]],y===soffit?cream:'#9b988b',name,.22);
    }
  });
  // Six terraces of cream pews in three blocks, parted by grey stairs.
  const {row,rise,rows,wing,centre,aisle}=STAGE,front=(r,z)=>loftLine(start,z)-r*row;
  const strip=(z0,z1,xa,xb,y,y0,color,name,night)=>{
    const zs=span(z0,z1,1.2),top=[],face=[];
    for(let i=1;i<zs.length;i++) {
      const p=zs[i-1],q=zs[i];
      top.push([[xb(p),y,p],[xb(q),y,q],[xa(q),y,q],[xa(p),y,p]]);
      face.push([[xa(p),y0,p],[xa(p),y,p],[xa(q),y,q],[xa(q),y0,q]]);
    }
    quads(top,color,name,night);quads(face.map(f=>[f[3],f[2],f[1],f[0]]),color,name,night);
  };
  const landing=loft+rows*rise;
  const blocks=[[-centre,centre],[aisle,wing],[-wing,-aisle]],aisles=[[centre,aisle],[-aisle,-centre]];
  for(let r=0;r<rows;r++) {
    const y=loft+(r+1)*rise-.12,xa=z=>front(r,z),xb=z=>front(r+1,z);
    for(const [z0,z1] of blocks) {
      strip(z0,z1,xa,xb,y,y-rise,'#c9bb8e','amphitheater-choir-tier',.2);
      const zs=span(z0+.08,z1-.08,1.32);
      for(let i=1;i<zs.length;i++) {
        const p=zs[i-1]+.02,q=zs[i]-.02,at=d=>[[front(r,p)-d,p],[front(r,q)-d,q]];
        board(...at(.5),y+.4,y+.45,.42,seat,'amphitheater-choir-bench',.5);
        board(...at(.74),y+.3,y+.86,.06,seat,'amphitheater-choir-back',.42);
        board(...at(.44),y,y+.4,.05,cream,'amphitheater-choir-tier',.2);
      }
    }
    for(const [z0,z1] of aisles)for(const h of [0,.5])
      strip(z0,z1,z=>front(r+h,z),z=>front(r+h+.5,z),loft+(r+h+.5)*rise-.06,loft+(r+h)*rise-.06,h?'#8d908c':'#979a96','amphitheater-choir-stair',.16);
  }
  for(const [z0,z1] of [[-wing,wing]])
    strip(z0,z1,z=>front(rows,z),()=>back,landing-.1,landing-rise,'#a5a190','amphitheater-choir-landing',.18);
  for(const s of [-1,1])for(const z of [centre+.07,aisle-.07]) {
    const p=[front(.2,z),loft+.95,s*z],q=[front(rows,z),landing+.85,s*z];rail(p,q,.028);
    for(let i=0;i<=4;i++){const t=i/4,x=p[0]+(q[0]-p[0])*t,y=p[1]+(q[1]-p[1])*t;rail([x,y-.95,s*z],[x,y,s*z],.022);}
  }
  // Outer cheek walls close the loft and carry down beside the platform.
  for(const s of [-1,1]) {
    const x1=start+12.25,xr=front(rows,wing),z=s*wing;
    const wall=new THREE.Shape([[back,floor],[x1-2.2,floor],[x1-2.2,soffit],[x1,soffit],[x1,cap+.07],[front(0,wing)-.4,cap+.07],[xr,landing+.85],[back,landing+.85]].map(p=>new THREE.Vector2(...p)));
    const geo=new THREE.ExtrudeGeometry(wall,{depth:.18,bevelEnabled:false});geo.translate(0,0,z-.09);put(geo,cream,'amphitheater-stage-wing',.24);
    for(let x=back+.3;x<x1-2.3;x+=.32)block(.03,soffit-floor,.22,x,(soffit+floor)/2,z,'#bba972','amphitheater-choir-bead',.2);
    for(const [z0,z1] of [[STAGE.half,wing]])block(9.4,STAGE.height-.05,z1-z0,back+4.7,floor+STAGE.height/2-.03,s*(z0+z1)/2,'#8d908c','amphitheater-choir-stair',.16);
  }

  // Beneath the loft: panelled double doors, dark louvres, cream siding.
  const recess=back+2.9,under=(z0,z1,color,name,night)=>block(.14,soffit-deck,z1-z0,recess,(soffit+deck)/2,(z0+z1)/2,color,name,night);
  under(-2.1,2.1,cream,'amphitheater-stage-panel',.26);
  for(const z of [-2,-1.05,0,1.05,2])block(.05,soffit-deck,.05,recess+.09,(soffit+deck)/2,z,'#b7a56f','amphitheater-stage-panel-joint',.16);
  for(const s of [-1,1]) {
    under(Math.min(s*2.1,s*8.4),Math.max(s*2.1,s*8.4),'#59605b','amphitheater-stage-louver',.06);
    for(let y=deck+.18;y<soffit-.05;y+=.2)block(.07,.05,6.2,recess+.09,y,s*5.25,'#7d857f','amphitheater-stage-louver-slat',.08);
    under(Math.min(s*8.4,s*wing),Math.max(s*8.4,s*wing),cream,'amphitheater-stage-panel',.24);
    for(let y=deck+.3;y<soffit;y+=.3)block(.03,.03,wing-8.4,recess+.08,y,s*(wing+8.4)/2,'#bba972','amphitheater-stage-panel-joint',.16);
    block(.08,.2,.42,recess+.13,soffit-.28,s*9.2,'#b3261b','amphitheater-stage-exit',1.6,{emissive:'#ff3a22'});
    block(.2,soffit-deck,.24,recess+3.2,(soffit+deck)/2,s*7,pale,'amphitheater-stage-post',.24);
  }
  // Organ console on the centre line: stepped manuals in a walnut case.
  const cx=recess+1.35,walnut='#70402a';
  block(.95,.95,2.3,cx,deck+.475,0,walnut,'amphitheater-organ-console',.2);
  for(const s of [-1,1])block(1.05,1.32,.36,cx,deck+.66,s*1.12,walnut,'amphitheater-organ-console',.2);
  block(.28,.55,2.3,cx-.4,deck+1.12,0,walnut,'amphitheater-organ-console',.2);
  for(let i=0;i<5;i++)block(.13,.05,1.7,cx+.3-i*.12,deck+.98+i*.075,0,'#ece3cd','amphitheater-organ-keys',.42);
  block(.03,.3,1,cx-.22,deck+1.5,0,'#efe9d8','amphitheater-organ-keys',.42);
  block(.36,.07,1.3,cx+1,deck+.55,0,walnut,'amphitheater-organ-console',.2);
  for(const s of [-1,1])block(.3,.52,.07,cx+1,deck+.26,s*.55,walnut,'amphitheater-organ-console',.2);

  // Painted block wall up to the roof, and the organ let into it.
  const reach=16.9,wall=new THREE.Shape([[-reach,landing-.4],[reach,landing-.4],[reach,roofAt(reach)-.1],[0,roofAt(0)-.1],[-reach,roofAt(reach)-.1]].map(p=>new THREE.Vector2(...p)));
  const sheet=new THREE.ShapeGeometry(wall);sheet.rotateY(Math.PI/2);sheet.scale(1,1,1);sheet.translate(back-.02,0,0);put(sheet,cream,'amphitheater-organ-wall',.27);
  for(let y=landing+.3;y<roofAt(reach)-.3;y+=.41)for(const s of [-1,1])block(.02,.02,reach-6.1,back,y,s*(reach+6.1)/2,'#c4b37d','amphitheater-organ-wall-joint',.2);
  const bay=3.2,pitch=3.62,base=landing+.5,top=Math.min(floor+15.6,roofAt(5.7)-.45);
  block(.1,top-base,bay*3+1,back+.03,(top+base)/2,0,'#231a14','amphitheater-organ-recess',.03);
  for(const z of [-pitch*1.5,-pitch/2,pitch/2,pitch*1.5]) {
    block(.62,top-landing+.25,.42,back+.3,(top+landing)/2,z,pale,'amphitheater-organ-case',.3);
    block(.7,.16,.54,back+.33,top+.06,z,pale,'amphitheater-organ-case',.3);
  }
  block(.6,.3,bay*3+1.6,back+.28,top+.15,0,pale,'amphitheater-organ-case',.3);
  block(.62,.55,bay*3+1.2,back+.3,landing+.2,0,pale,'amphitheater-organ-case',.3);
  const pipes=21,pipe={roughness:.42,metalness:.35};
  for(const b of [-1,0,1])for(let i=0;i<pipes;i++) {
    const u=(i-(pipes-1)/2)/((pipes-1)/2),z=b*pitch+u*bay*.475,r=bay*.95/(pipes-1)*.47;
    const mouth=base+.42+.42*(1-u*u),head=top-.12-(.35+.5*(1-u*u));
    const tube=new THREE.CylinderGeometry(r,r,head-mouth,8,1,true);tube.translate(back+.36,(head+mouth)/2,z);
    put(tube,i%2?'#7a5238':'#6b4630','amphitheater-organ',.22,pipe);
    const lid=new THREE.CylinderGeometry(r,r,.02,8);lid.translate(back+.36,head,z);put(lid,'#3a271c','amphitheater-organ-recess',.03);
    const foot=new THREE.CylinderGeometry(r,r*.35,mouth-base,7,1,true);foot.translate(back+.36,(mouth+base)/2,z);put(foot,'#5b3b28','amphitheater-organ',.18,pipe);
    // A blue and gilt band traces the arc of the pipe mouths.
    block(.05,.17,bay*.95/(pipes-1)+.012,back+.36+r,mouth+.02,z,'#2b4666','amphitheater-organ-band',.22);
    block(.055,.035,bay*.95/(pipes-1)+.012,back+.36+r,mouth+.12,z,'#c79c4d','amphitheater-organ-gilt',.4);
  }
  // Doors either side of the organ, rows of small flags, hung loudspeakers.
  const flags=['#b2262b','#f1ede2','#22448a','#e0b43a','#2f7a4a','#1d1d1f','#d9682d','#6aa6d6'];
  for(const s of [-1,1]) {
    block(.06,1.95,1.05,back+.02,landing+.88,s*11.6,'#6b4a33','amphitheater-stage-door',.14);
    const line=roofAt(14.6)-.75;
    rail([back+.5,line,s*6.6],[back+.5,line,s*14.6],.018,'#77776f');
    for(let i=0;i<16;i++) {
      const z=s*(6.8+i*.5),k=(i*5+(s>0?3:0))%8;
      for(let j=0;j<3;j++)block(.03,.74,.115,back+.5,line-.38,z+(j-1)*.115,flags[(k+j*(1+i%3))%8],'amphitheater-stage-flag',.26);
    }
    for(let i=0;i<9;i++) {
      const a=.05*i*(i/9),y=roofAt(9.8)-1.3-i*.34;
      const geo=new THREE.BoxGeometry(.62,.32,1.15);geo.rotateZ(-a);geo.translate(start+13.4-i*i*.012,y,s*9.8);put(geo,'#1b1c1d','amphitheater-stage-speaker',0);
    }
    for(const dz of [-.4,.4])rail([start+13.4,roofAt(9.8)-1.2,s*9.8+dz],[start+13.4,roofAt(10.2)-.05,s*9.8+dz],.02,'#2b2c2d');
  }
  for(const {geometries,color,name,night,options} of parts.values()) {
    const object=new THREE.Mesh(mergeGeometries(geometries),material(color,night,options));
    object.name=name;g.add(object);
  }
  return g;
}
