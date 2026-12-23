import {polygonDistanceField} from './polygon-distance.js';
import {WALK_LEVEL} from './street-grade.js';

// The Athenaeum's street portico is level with the pavement at its door, so
// that pavement sets the height of the whole hotel. Uphill of the door the
// hotel is cut into the slope.
const frame=b=>{
  const o=b.obb,c=Math.cos(o.angle),s=Math.sin(o.angle);
  return {to:(u,v)=>[o.cx+c*u-s*v,o.cz+s*u+c*v],from:(x,z)=>[c*(x-o.cx)+s*(z-o.cz),-s*(x-o.cx)+c*(z-o.cz)]};
};
export const PAVING_LIFT=.04; // the hotel's own pavement lies over the mapped path
const LIP=PAVING_LIFT+.015; // the deck clears it, so no two share a plane

// Where the pavement meets the road, at a distance `v` along the portico.
export function porticoKerb({kerb},v) {
  let i=1;while(i<kerb.length-1&&kerb[i][1]<v)i++;
  const [a,b]=[kerb[i-1],kerb[i]];return a[0]+(b[0]-a[0])*(v-a[1])/(b[1]-a[1]);
}

export function athenaeumBase(b,sample) {
  const spec=b.blueprint?.athenaeumFront,portico=spec?.portico;if(!portico?.kerb)return null;
  return sample(...frame(b).to(porticoKerb(portico,portico.door),portico.door))+WALK_LEVEL+LIP-(spec.floorH??1.4);
}

// Clear the ground from inside the walls and out from under the portico. The
// cut runs on beneath the pavement, which covers its sloping edge.
export function athenaeumGrade(buildings,sample) {
  const cuts=buildings.flatMap(b=>{
    const base=athenaeumBase(b,sample);if(base===null)return[];
    const {wallV=18.4,portico,floorH=1.4}=b.blueprint.athenaeumFront,vols=b.blueprint.volumes.filter(v=>!v.bottom&&v.v[0]<wallV-1);
    const v0=Math.min(...vols.map(v=>v.v[0])),u0=Math.min(...vols.filter(v=>v.v[0]>v0).map(v=>v.u[0])),edge=portico.u+portico.depth;
    // Stay well inside the outer walls: the town's 1 m terrain triangles would
    // otherwise carry the cut out through them as a ragged edge.
    const back=portico.from-1.2,m=1.6;
    const ring=[[u0+m,v0+m],[edge-m,v0+m],[edge-m,back-1.2],[edge-.6,back-1.2],[edge-.6,back],[edge+2.3,back],[edge+2.3,portico.to],[portico.u,portico.to+.6],[portico.u,wallV],[u0+m,wallV]];
    return [{b,from:frame(b).from,level:base+floorH-.35,distance:polygonDistanceField([ring],2),reach:Math.hypot(b.obb.w,b.obb.d)}];
  });
  if(!cuts.length)return sample;
  return (x,z)=>{
    let y=sample(x,z);
    for(const p of cuts) {
      if(y<=p.level||Math.hypot(x-p.b.obb.cx,z-p.b.obb.cz)>p.reach)continue;
      const t=Math.max(0,Math.min(1,-p.distance(...p.from(x,z))/.8));
      y+=(p.level-y)*t*t*(3-2*t);
    }
    return y;
  };
}
