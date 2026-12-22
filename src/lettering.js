// A flat board carrying one or two lines of painted or incised lettering.
import * as THREE from 'three';

const cache=new Map();
function face(lines,{bg,fg,ratio,weight,spacing}) {
  const key=JSON.stringify([lines,bg,fg,ratio,weight,spacing]);if(cache.has(key))return cache.get(key);
  const c=document.createElement('canvas');c.width=1024;c.height=Math.max(32,Math.round(1024/ratio));
  const ctx=c.getContext('2d');ctx.fillStyle=bg;ctx.fillRect(0,0,c.width,c.height);
  ctx.fillStyle=fg;ctx.textAlign='center';ctx.textBaseline='middle';
  const pitch=c.height/lines.length;
  lines.forEach((line,i)=>{
    const text=spacing?[...line].join('\u200a'.repeat(spacing)):line;let size=pitch*.72;
    ctx.font=`${weight} ${size}px Georgia, serif`;const wide=ctx.measureText(text).width,room=c.width*.94;
    if(wide>room){size*=room/wide;ctx.font=`${weight} ${size}px Georgia, serif`;}
    ctx.fillText(text,c.width/2,pitch*(i+.53));
  });
  const texture=new THREE.CanvasTexture(c);texture.colorSpace=THREE.SRGBColorSpace;texture.anisotropy=8;
  const material=new THREE.MeshStandardMaterial({map:texture,roughness:.9});material.name='lettering-'+lines[0].toLowerCase().replace(/[^a-z0-9]+/g,'-');
  cache.set(key,material);return material;
}
// Faces +z, centred on its own origin.
export function lettering(lines,width,height,{bg='#e9e4d4',fg='#4b4a40',weight='bold',spacing=0}={}) {
  const list=[lines].flat(),mesh=new THREE.Mesh(new THREE.PlaneGeometry(width,height),face(list,{bg,fg,ratio:width/height,weight,spacing}));
  mesh.name='lettering';return mesh;
}
