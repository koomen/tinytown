import {polygonDistanceField} from './polygon-distance.js';

// Composite halls may sink their seating below the surrounding floor. Lower
// the ground inside the mapped pit only; the 1.2 m margin keeps the town's 1 m
// terrain triangles out of the cut and off the floor around it.
export function compositeFloor(b,sample) {
  const spec=b.blueprint?.composite;if(spec?.forecourt)return forecourtLevels(b,sample).landing;
  if(!spec?.terrace)return null;
  return Math.max(...b.pts.map(([x,z])=>sample(x,z)));
}
// A hall may stand above its street on a forecourt: a landing at the foot of
// the porch steps, a paved terrace, then steps down to the street. The coarse
// elevation model runs at a slant through all of it, so the level street is the
// datum and everything up to the walls is set from there.
const ease=t=>{t=Math.max(0,Math.min(1,t));return t*t*(3-2*t);};
const toWorld=(o,u,v)=>{const c=Math.cos(o.angle),s=Math.sin(o.angle);return [o.cx+c*u-s*v,o.cz+s*u+c*v];};
export function forecourtLevels(b,sample) {
  const {street,half,lower,upper}=b.blueprint.composite.forecourt,at=[-half,0,half].map(v=>sample(...toWorld(b.obb,street,v)));
  const base=at.reduce((a,y)=>a+y,0)/3;
  return {street:base,terrace:base+lower.drop,landing:base+lower.drop+upper.drop};
}
// `upper` and `lower` are the two flights: [u at the head, u at the foot].
export function forecourtGrade(b,sample) {
  const f=b.blueprint.composite.forecourt,o=b.obb,y=forecourtLevels(b,sample),c=Math.cos(o.angle),s=Math.sin(o.angle);
  const {upper,lower,half,yard,rise=0,fade=14}=f,[u0,u1,v1]=yard;
  const reach=Math.hypot(Math.max(-u0,u1),v1)+fade;
  // Between the paved edges the ground stays under every tread. Outside them
  // the lawn takes the same drop as an easy bank.
  const step=(u,[a,b],drop,early)=>drop*ease((u-a+early)/(b-a+early));
  return (x,z,natural)=>{
    const dx=x-o.cx,dz=z-o.cz;if(Math.hypot(dx,dz)>reach)return natural;
    const u=c*dx+s*dz,v=Math.abs(-s*dx+c*dz);
    const w=1-ease(Math.hypot(Math.max(0,u0-u,u-u1),Math.max(0,v-v1))/fade);if(w<=0)return natural;
    const under=u>upper.u[0]-1.4&&u<lower.u[1]+3?1-ease((v-half+1.1)/.9):0;
    const early=1.1*under,bank=1-under;
    let target=y.landing-step(u-bank*.6,upper.u,upper.drop,early+bank*.9)-step(u-bank*.6,lower.u,lower.drop,early+bank*.9)-.1*under*(1-ease((u-lower.u[1])/1.5));
    target+=rise*ease((12-u)/32);
    return natural+(target-natural)*w;
  };
}
export function compositeGrade(buildings,natural) {
  const courts=buildings.filter(b=>b.blueprint?.composite?.forecourt).map(b=>forecourtGrade(b,natural));
  const sample=courts.length?(x,z)=>courts.reduce((y,f)=>f(x,z,y),natural(x,z)):natural;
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
