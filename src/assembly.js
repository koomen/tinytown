// Small helpers shared by the landmark renderers: named meshes, struts, walls
// with arched openings, glazed sashes and stairs, all in a local x/y/z frame
// whose +z side faces outward.
import * as THREE from 'three';
import {box,rbox,mat} from './kit.js';
import {surfaceMaterial,paneUV} from './materials.js';

const UP=new THREE.Vector3(0,1,0);
export const outline=(x0,y0,x1,y1)=>{const s=new THREE.Shape();s.moveTo(x0,y0);s.lineTo(x1,y0);s.lineTo(x1,y1);s.lineTo(x0,y1);s.closePath();return s;};
// A round-headed opening: `h` is the full height to the crown.
export function archPath(x,y,w,h,Type=THREE.Path) {
  const p=new Type(),r=w/2;p.moveTo(x-r,y);p.lineTo(x+r,y);p.lineTo(x+r,y+h-r);p.absarc(x,y+h-r,r,0,Math.PI,false);p.closePath();return p;
}
export const rectPath=(x,y,w,h)=>{const p=new THREE.Path();p.moveTo(x-w/2,y);p.lineTo(x+w/2,y);p.lineTo(x+w/2,y+h);p.lineTo(x-w/2,y+h);p.closePath();return p;};
export const glassOf=(color=0x6f7f80,options)=>surfaceMaterial('glass',color,false,options);

export function assembler(root,prefix) {
  const settle=(m,name,coarse)=>{m.name=`${prefix}-${name}`;m.castShadow=m.receiveShadow=true;if(coarse)m.userData.streamCoarse=true;return m;};
  const make=(parent)=>{
    const add=(geo,m,name,coarse=false)=>{const o=settle(new THREE.Mesh(geo,m?.isMaterial?m:mat(m)),name,coarse);parent.add(o);return o;};
    const block=(w,h,d,c,x,y,z,name,coarse=false)=>{const o=settle(box(w,h,d,c?.isMaterial?'#ffffff':c,x,y,z),name,coarse);if(c?.isMaterial)o.material=c;parent.add(o);return o;};
    const soft=(w,h,d,c,x,y,z,name,coarse=false,r=.03)=>{const o=settle(rbox(w,h,d,c?.isMaterial?'#ffffff':c,r,x,y,z),name,coarse);if(c?.isMaterial)o.material=c;parent.add(o);return o;};
    const beam=(a,b,w,c,name,coarse=false,d=w)=>{
      const p=new THREE.Vector3(...a),q=new THREE.Vector3(...b),v=q.clone().sub(p),o=block(w,v.length(),d,c,0,0,0,name,coarse);
      o.position.copy(p.add(q).multiplyScalar(.5));o.quaternion.setFromUnitVectors(UP,v.normalize());return o;
    };
    const rod=(a,b,r,c,name,sides=6,coarse=false)=>{
      const p=new THREE.Vector3(...a),q=new THREE.Vector3(...b),v=q.clone().sub(p),o=add(new THREE.CylinderGeometry(r,r,v.length(),sides),c,name,coarse);
      o.position.copy(p.add(q).multiplyScalar(.5));o.quaternion.setFromUnitVectors(UP,v.normalize());return o;
    };
    // Extrudes a shape drawn in x/y from z - depth to z.
    const plate=(shape,depth,z,c,name,coarse=false,segments=10)=>{
      const g=new THREE.ExtrudeGeometry(shape,{depth,bevelEnabled:false,curveSegments:segments});g.translate(0,0,z-depth);return add(g,c,name,coarse);
    };
    // A group whose +z looks along the outward normal (nx, nz).
    const facing=(x,y,z,nx,nz)=>{const g=new THREE.Group();g.position.set(x,y,z);g.rotation.y=Math.atan2(nx,nz);parent.add(g);return make(g);};
    const ring=(x,y,w,h,band,z,depth,c0,name,segments=12)=>{ // trim around an arch, feet at y
const r=w/2,R=r+band,c=y+h-r,s=new THREE.Shape();
      s.moveTo(x+R,y);if(c>y)s.lineTo(x+R,c);s.absarc(x,c,R,0,Math.PI,false);if(c>y)s.lineTo(x-R,y);
      s.lineTo(x-r,y);if(c>y)s.lineTo(x-r,c);s.absarc(x,c,r,Math.PI,0,true);if(c>y)s.lineTo(x+r,y);s.closePath();return plate(s,depth,z,c0,name,false,segments);
    };
    // A sash with glazing bars, set against the wall face at z.
    const sash=(x,y,w,h,{cols=2,rows=2,frame='#eeeae0',glass=glassOf(),z=0,bar=.05,band=.1,arch=false,sill=true,fan=0}={})=>{
      if(arch) {
        const g=new THREE.ShapeGeometry(archPath(x,y,w,h,THREE.Shape),10);paneUV(g);g.translate(0,0,z+.02);add(g,glass,'glass');
        ring(x,y,w,h,band,z+.09,.12,frame,'window-frame');
      } else {
        block(w,h,.05,glass,x,y+h/2,z,'glass');
        for(const s of [-1,1])block(band,h+band*2,.12,frame,x+s*(w+band)/2,y+h/2,z+.03,'window-frame');
        for(const yy of [y-band/2,y+h+band/2])block(w,band,.12,frame,x,yy,z+.03,'window-frame');
      }
      const spring=arch?y+h-w/2:y+h;
      for(let i=1;i<cols;i++)block(bar,spring-y,.04,frame,x-w/2+w*i/cols,(y+spring)/2,z+.05,'window-bar');
      for(let i=1;i<rows+(arch?1:0);i++)block(w,bar,.04,frame,x,y+(spring-y)*i/rows,z+.05,'window-bar');
      if(arch&&fan){const r=w/2;for(let i=1;i<fan;i++){const a=Math.PI*i/fan;beam([x+Math.cos(a)*r*.3,spring+Math.sin(a)*r*.3,z+.05],[x+Math.cos(a)*r,spring+Math.sin(a)*r,z+.05],bar,frame,'window-bar',false,.04);}
        for(const k of [.3,.66])for(let i=0;i<8;i++){const a=Math.PI*i/8,b=Math.PI*(i+1)/8;beam([x+Math.cos(a)*r*k,spring+Math.sin(a)*r*k,z+.05],[x+Math.cos(b)*r*k,spring+Math.sin(b)*r*k,z+.05],bar,frame,'window-bar',false,.04);}}
      if(sill)block(w+band*2+.16,.09,.22,frame,x,y-band-.04,z+.08,'window-sill');
    };
    // Steps descending outward (+z) from `top` at z0 to `bottom` at z1. `onto`
    // leaves the last tread to the paving the flight lands on: drawn as well, the
    // two lie in one plane and flicker.
    const steps=(x,w,z0,z1,top,bottom,c,name,{base=bottom-.6,coarse=true,onto=false}={})=>{
      const n=Math.max(1,Math.round((top-bottom)/.165)),run=(z1-z0)/n;
      for(let i=0;i<n-(onto?1:0);i++){const y=top-(top-bottom)*(i+1)/n;block(w,y-base,run+.02,c,x,(y+base)/2,z0+run*(i+.5),name,coarse);}
    };
    return {parent,add,block,soft,beam,rod,plate,facing,ring,sash,steps};
  };
  return make(root);
}
// Mirrored values for symmetrical elevations.
export const both=x=>x?[-x,x]:[0];
