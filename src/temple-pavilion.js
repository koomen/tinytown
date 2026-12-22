// Open-air "temple" pavilion: fluted white columns under a dark timber roof
// with a latticed box truss, on a white terrace with pierced balustrades and a
// broad flight of steps flanked by pedestals and iron braziers.
import * as THREE from 'three';
import {box,rbox,mat} from './kit.js';
import {doricColumn} from './classical.js';
import {surfaceMaterial} from './materials.js';

const up=new THREE.Vector3(0,1,0);
function strut(a,b,w,d,color,name) {
  const p=new THREE.Vector3(...a),q=new THREE.Vector3(...b),v=q.clone().sub(p),l=v.length();
  const o=box(w,l,d,color);o.position.copy(p.add(q).multiplyScalar(.5));
  o.quaternion.setFromUnitVectors(up,v.normalize());o.name=name;return o;
}

// White panel, .95 m high, with a square star cut into every bay. `a` and `b`
// may stand at different heights, for the stair walls.
export function piercedBalustrade(g,a,b,color,{pitch=1.45,height=.95}={}) {
  const L=Math.hypot(b[0]-a[0],b[2]-a[2]);if(L<.4)return;
  const n=Math.max(1,Math.round(L/pitch)),yaw=-Math.atan2(b[2]-a[2],b[0]-a[0]),slope=(b[1]-a[1])/L;
  const at=(t,y)=>[a[0]+(b[0]-a[0])*t,a[1]+(b[1]-a[1])*t+y,a[2]+(b[2]-a[2])*t],shade='#8f9088';
  const shear=new THREE.Matrix4().makeShear(slope,0,0,0,0,0),turn=new THREE.Matrix4().makeRotationY(yaw);
  // Shearing keeps posts plumb while every horizontal member follows the rake.
  const put=(t,y,w,h,d,c,name,twist=0)=>{
    const o=box(w,h,d,c),p=at(t,y),geometry=o.geometry.clone();
    if(twist)geometry.applyMatrix4(new THREE.Matrix4().makeRotationZ(twist));
    geometry.applyMatrix4(shear);geometry.applyMatrix4(turn);o.geometry=geometry;
    geometry.computeVertexNormals();o.position.set(...p);o.name=name;g.add(o);return o;
  };
  put(.5,.13,L,.26,.3,color,'temple-balustrade-base');
  put(.5,height-.06,L,.14,.36,color,'temple-balustrade-cap');
  put(.5,height/2,L,height-.2,.1,shade,'temple-balustrade-panel');
  for(let i=0;i<=n;i++)put(i/n,height/2,.3,height-.12,.24,color,'temple-balustrade-post');
  const w=L/n-.3,h=height-.39,y=.26+h/2;
  for(let i=0;i<n;i++) {
    const t=(i+.5)/n,s=Math.min(w,h);
    for(const side of [-1,1])put(t+side*(w/2+s*.62)/2/L*1.0,y,Math.max(.02,(w-s*1.22)/2),h,.2,color,'temple-balustrade-star');
    put(t,y,s*1.3,.085,.2,color,'temple-balustrade-star');put(t,y,.085,h,.2,color,'temple-balustrade-star');
    for(const twist of [-1,1])put(t,y,s*1.34,.075,.2,color,'temple-balustrade-star',twist*Math.PI/4);
    put(t,y,.2,.2,.23,color,'temple-balustrade-star',Math.PI/4);
  }
}

// Panelled pedestal, optionally carrying a black iron brazier on three legs.
export function pedestal(x,y,z,color,{width=1.25,height=1.75,brazier=false}={}) {
  const g=new THREE.Group();g.position.set(x,y,z);
  const add=(w,h,yy,name)=>{const o=h<.2?box(w,h,w,color,0,yy,0):rbox(w,h,w,color,.03,0,yy,0);o.name=name;g.add(o);};
  add(width+.22,.34,.17,'temple-pedestal-base');add(width+.1,.12,.4,'temple-pedestal-base');
  add(width,height-.66,.44+(height-.66)/2,'temple-pedestal');
  add(width+.14,.12,height-.16,'temple-pedestal-cap');add(width+.3,.14,height-.05,'temple-pedestal-cap');
  for(const [dx,dz] of [[1,0],[-1,0],[0,1],[0,-1]]) {
    const o=box(dx?.03:width*.64,height-1.0,dz?.03:width*.64,'#d9d7cc',dx*(width/2+.012),.46+(height-.66)/2,dz*(width/2+.012));
    o.name='temple-pedestal-panel';g.add(o);
  }
  if(brazier) {
    const iron='#23262a',top=height+.02;
    for(let i=0;i<3;i++) {
      const a=i*Math.PI*2/3+.5,c=Math.cos(a),s=Math.sin(a);
      g.add(strut([c*.34,top,s*.34],[c*.2,top+.85,s*.2],.05,.05,iron,'temple-brazier-leg'));
      g.add(strut([c*.2,top+.85,s*.2],[c*.3,top+1.02,s*.3],.045,.045,iron,'temple-brazier-leg'));
    }
    const bowl=new THREE.Mesh(new THREE.CylinderGeometry(.33,.17,.24,14),mat(iron));bowl.position.y=top+1.02;bowl.name='temple-brazier-bowl';g.add(bowl);
    const shelf=new THREE.Mesh(new THREE.CylinderGeometry(.2,.2,.03,12),mat(iron));shelf.position.y=top+.4;shelf.name='temple-brazier-shelf';g.add(shelf);
  }
  return g;
}

export function buildTemple(length,span,spec,timber,roofColor) {
  const g=new THREE.Group(),white=spec.columnColor??'#f1efe6',stone=spec.floorColor??'#b5ac97';
  const add=(o,name)=>{o.name=name;g.add(o);return o;};
  const floor=spec.floorH??.12,H=spec.height??4.2,pitch=spec.pitch??.26,d=spec.postWidth??.82;
  const over=spec.overhang??1.75,cx=length/2-over,cz=span/2-over,deep=spec.wallDepth??3;
  const dark=timber,mid=`#${new THREE.Color(timber).multiplyScalar(1.28).getHexString()}`;
  const terrace={end:1.7,side:4.2,from:.24,...spec.terrace};
  // Floor and the white retaining wall below it.
  const x0=-length/2,x1=length/2+terrace.end,z0=-span/2,z1=span/2,xs=x0+length*(1-terrace.from),zs=z0-terrace.side;
  const plan=[[x0,z0],[xs,z0],[xs,zs],[x1,zs],[x1,z1],[x0,z1]];
  const plate=(points,bottom,top,material,name)=>{
    const shape=new THREE.Shape(points.map(([x,z])=>new THREE.Vector2(x,-z)));
    const geometry=new THREE.ExtrudeGeometry(shape,{depth:top-bottom,bevelEnabled:false});geometry.rotateX(-Math.PI/2);geometry.translate(0,bottom,0);
    return add(new THREE.Mesh(geometry,material),name);
  };
  // Its face stands proud of the generic stone foundation on the same footprint.
  const grown=d=>plan.map(([x,z])=>[x+Math.sign(x)*d,z+Math.sign(z)*d]);
  plate(grown(.07),floor-deep,floor-.12,surfaceMaterial('stucco',white),'temple-terrace-wall');
  plate(grown(.19),floor-.14,floor,mat(stone),'pavilion-floor');

  // Peristyle.
  const alongX=spec.bents??7,alongZ=(spec.endPosts??2)+2,spots=[];
  for(let i=0;i<alongX;i++)for(const s of [-1,1])spots.push([-cx+i*2*cx/(alongX-1),s*cz]);
  for(let i=1;i<alongZ-1;i++)for(const s of [-1,1])spots.push([s*cx,-cz+i*2*cz/(alongZ-1)]);
  for(const [x,z] of spots) {
    const column=doricColumn(H,d,white);column.position.set(x,floor,z);
    column.traverse(o=>{if(o.isMesh)o.name=o.name==='column-shaft'?'pavilion-column':'temple-'+o.name;});g.add(column);
  }
  // Box truss over the columns: two pairs of beams with blocks between them.
  const e=floor+H,band=1.05,shoulder=e+band;
  const truss=(a,b)=>{
    const L=Math.hypot(b[0]-a[0],b[1]-a[1]),ux=(b[0]-a[0])/L,uz=(b[1]-a[1])/L;
    for(const y of [e+.16,shoulder-.14])add(strut([a[0]-ux*.5,y,a[1]-uz*.5],[b[0]+ux*.5,y,b[1]+uz*.5],.5,.3,dark,'pavilion-eave-beam'),'pavilion-eave-beam');
    const n=Math.round(L/.86);
    for(let i=0;i<=n;i++)add(box(Math.abs(ux)*.3+Math.abs(uz)*.42,band-.5,Math.abs(uz)*.3+Math.abs(ux)*.42,mid,a[0]+(b[0]-a[0])*i/n,e+band/2+.01,a[1]+(b[1]-a[1])*i/n),'temple-truss-block');
  };
  for(const s of [-1,1]){truss([-cx,s*cz],[cx,s*cz]);truss([s*cx,-cz],[s*cx,cz]);}

  // Roof: exposed rafters and purlins, dark boarded soffit, green metal edge.
  const half=span/2,low=shoulder+.1-over*pitch*.35,ridge=low+half*pitch+.05,at=z=>ridge-(ridge-low)*Math.abs(z)/half;
  for(const s of [-1,1]) {
    const run=Math.hypot(half,ridge-low),tilt=s*Math.atan2(ridge-low,half);
    const deck=add(box(length,.12,run,dark,0,(ridge+low)/2+.1,s*half/2),'pavilion-roof-underside');deck.rotation.x=tilt;
    const skin=add(box(length+.16,.09,run+.08,roofColor,0,(ridge+low)/2+.21,s*half/2),'pavilion-roof-slope');skin.rotation.x=tilt;skin.material=surfaceMaterial('shingles',roofColor);
    add(box(length+.22,.17,.12,'#4e7d68',0,low+.16,s*(half+.03)),'temple-roof-edge');
    for(const x of [-1,1])add(strut([x*(length/2+.07),low+.2,s*half],[x*(length/2+.07),ridge+.2,0],.13,.17,'#4e7d68','temple-roof-edge'),'temple-roof-edge');
    const n=Math.round(length/.95);
    for(let i=0;i<=n;i++){const x=-length/2+.12+(length-.24)*i/n;add(strut([x,low-.03,s*(half-.05)],[x,ridge-.03,0],.13,.2,mid,'pavilion-rafter'),'pavilion-rafter');}
    for(const f of [.33,.66])add(box(length-.3,.2,.2,dark,0,at(half*f)-.2,s*half*f),'temple-purlin');
  }
  add(box(length+.2,.14,.3,roofColor,0,ridge+.28,0),'pavilion-ridge-cap');
  add(box(length-.3,.24,.22,dark,0,ridge-.26,0),'pavilion-ridge-beam');
  // Trussed bents repeat down the hall; the end ones show in the open gables.
  for(let i=0;i<alongX;i++) {
    const x=-cx+i*2*cx/(alongX-1);
    if(i%2===0||i===alongX-1)add(box(.3,.34,cz*2,dark,x,shoulder-.1,0),'pavilion-tie-beam');
    for(const s of [-1,1])for(const f of [.33,.66]) {
      const z=s*half*f;add(box(.2,Math.max(.1,at(z)-shoulder-.1),.24,dark,x,(at(z)-.2+shoulder)/2,z),'pavilion-king-post');
      add(strut([x,shoulder+.05,z-s*.95],[x,at(z)-.22,z],.13,.16,mid,'temple-gable-brace'),'temple-gable-brace');
    }
    add(box(.22,ridge-shoulder-.2,.26,dark,x,(ridge-.2+shoulder)/2,0),'pavilion-king-post');
  }
  // Out-riggers carry the wide gable overhang.
  for(const s of [-1,1])for(const f of [0,.33,.66,.97])for(const m of f?[-1,1]:[1]) {
    const z=m*half*f;add(strut([s*(cx-.1),at(z)-1.0,z],[s*(length/2-.25),at(z)-.2,z],.16,.18,dark,'temple-outrigger'),'temple-outrigger');
  }

  // Balustrades round the raised part of the terrace, open at the grade end.
  const stairs={length:9.2,width:5.2,bottomY:-2.3,...spec.entranceStairs},gap=stairs.width/2+.35,inset=.2,y=floor,open=x0+length*(spec.openFraction??.22);
  const X1=x1-inset,Z0=zs+inset,Z1=z1-inset,Zn=z0+inset;
  for(const [a,b] of [[[open,Z1],[X1,Z1]],[[open,Zn],[xs+inset,Zn]],[[xs+inset,Zn],[xs+inset,Z0]],[[xs+inset,Z0],[X1,Z0]],[[X1,Z0],[X1,-gap]],[[X1,gap],[X1,Z1]]])
    piercedBalustrade(g,[a[0],y,a[1]],[b[0],y,b[1]],white);
  for(const [x,z] of [[X1,Z0],[X1,Z1],[xs+inset,Z0],[open,Z1],[open,Zn]])g.add(pedestal(x,y-.06,z,white,{width:.62,height:1.3}));

  // The grand flight, with raking balustrades and tall terminal pedestals.
  const rise=floor-stairs.bottomY,count=Math.round(rise/.165),landing=1.5,tread=(stairs.length-landing)/count,foot=stairs.bottomY-.7;
  add(box(landing,floor-foot,stairs.width,stone,x1+landing/2-.02,(floor+foot)/2-.01,0),'pavilion-entrance-step');
  for(let i=0;i<count;i++) {
    const top=floor-rise*(i+1)/count;
    add(box(tread+.02,top-foot,stairs.width,i%2?stone:'#aca38e',x1+landing+tread*(i+.5),(top+foot)/2,0),'pavilion-entrance-step');
  }
  for(const s of [-1,1]) {
    const z=s*gap,a=[x1+landing,floor,z],b=[x1+stairs.length-.55,stairs.bottomY+.1,z];
    const wall=new THREE.Shape([[x1-.1,foot],[x1+stairs.length,foot],[x1+stairs.length,stairs.bottomY+.12],[x1+landing,floor],[x1-.1,floor]].map(p=>new THREE.Vector2(...p)));
    const geometry=new THREE.ExtrudeGeometry(wall,{depth:.5,bevelEnabled:false});geometry.translate(0,0,z-.25);
    add(new THREE.Mesh(geometry,mat(white)),'temple-stair-wall');
    piercedBalustrade(g,[x1,floor,z],a,white);piercedBalustrade(g,a,b,white);
    g.add(pedestal(X1,y-.06,z,white,{width:.95,height:1.75,brazier:true}));
    g.add(pedestal(x1+stairs.length,stairs.bottomY-.35,z,white,{width:1.35,height:2.45}));
  }
  // Dark slatted benches face the platform at the stair end.
  const rows=spec.seatingRows??10,bench='#4b3a2c';
  for(let r=0;r<rows;r++)for(const s of [-1,1]) {
    const x=-cx+1.3+r*(2*cx-7.5)/Math.max(1,rows-1),w=cz-2.1,z=s*(w/2+.8);
    const b=new THREE.Group();b.name='pavilion-audience-bench';b.position.set(x,floor,z);
    for(const dx of [-.14,.02,.18])b.add(box(.13,.05,w,bench,dx,.45,0));
    for(const yy of [.62,.8])b.add(box(.045,.13,w,bench,-.26-(yy-.6)*.2,yy,0));
    for(const dz of [-w*.45,0,w*.45])b.add(box(.42,.42,.07,'#2f2b27',.0,.22,dz),box(.06,.5,.07,'#2f2b27',-.24,.65,dz));
    g.add(b);
  }
  add(rbox(.6,1.15,.8,'#5b4330',.03,cx-3.1,floor+.58,0),'temple-lectern');
  g.traverse(o=>{if(o.isMesh&&/^(temple-(terrace-wall|stair-wall|pedestal|balustrade-(panel|cap))|pavilion-(floor|column|eave-beam|roof|entrance-step))/.test(o.name))o.userData.streamCoarse=true;});
  return g;
}
