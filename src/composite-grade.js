import {polygonDistanceField} from './polygon-distance.js';

// Composite halls may sink their seating below the surrounding floor. Lower
// the ground inside the mapped pit only; the 1.2 m margin keeps the town's 1 m
// terrain triangles out of the cut and off the floor around it.
export function compositeFloor(b,sample) {
  const spec=b.blueprint?.composite;if(!spec?.terrace)return null;
  return Math.max(...b.pts.map(([x,z])=>sample(x,z)));
}
export function compositeGrade(buildings,sample) {
  const pits=buildings.filter(b=>b.blueprint?.composite?.pit).map(b=>{
    const {pit}=b.blueprint.composite,o=b.obb,c=Math.cos(o.angle),s=Math.sin(o.angle),[u0,v0]=pit.centre,sweep=pit.sweep??1.12;
    const local=[[u0-2.6*Math.sin(sweep),v0-(pit.stageDepth??0)],...Array.from({length:25},(_,i)=>{const a=-sweep+2*sweep*i/24;return [u0+Math.sin(a)*pit.outer,v0+Math.cos(a)*pit.outer];}),[u0+2.6*Math.sin(sweep),v0-(pit.stageDepth??0)]];
    const pts=local.map(([u,v])=>[o.cx+c*u-s*v,o.cz+s*u+c*v]);
    return {floor:compositeFloor(b,sample)??Math.max(...b.pts.map(p=>sample(...p))),depth:pit.depth,distance:polygonDistanceField([pts],2.5),
      x0:Math.min(...pts.map(p=>p[0])),x1:Math.max(...pts.map(p=>p[0])),z0:Math.min(...pts.map(p=>p[1])),z1:Math.max(...pts.map(p=>p[1]))};
  });
  if(!pits.length)return sample;
  return (x,z)=>{
    let y=sample(x,z);
    for(const p of pits) {
      if(x<p.x0||x>p.x1||z<p.z0||z>p.z1)continue;
      const t=Math.max(0,Math.min(1,-p.distance(x,z)/1));
      y+=(Math.min(y,p.floor-p.depth-.5)-y)*t*t*(3-2*t);
    }
    return y;
  };
}
