// Landmark buildings whose architecture outgrows stacked volumes. A blueprint
// names one under `composite.form`; everything stays in the building's u/v/y
// frame, so it may stand alone or sit in front of ordinary volumes.
import {buildNortonHall} from './norton-hall.js';
import {buildBellTower} from './bell-tower.js';
import {buildPierBuilding} from './pier-building.js';
import {buildSmithWilkes} from './smith-wilkes-hall.js';
import {buildGateCanopy,buildGateBooths,buildWelcomeCenter} from './main-gate.js';

const FORMS={'deco-concert-hall':buildNortonHall,'bell-tower':buildBellTower,'lakeside-pavilion':buildPierBuilding,'brick-lecture-hall':buildSmithWilkes,
  'gate-canopy':buildGateCanopy,'gate-booths':buildGateBooths,'welcome-center':buildWelcomeCenter};
export const COMPOSITE_FORMS=Object.keys(FORMS);
export function buildComposite(spec,ground={}) {
  const make=FORMS[spec.form];if(!make)throw new Error(`Unknown composite form ${spec.form}`);
  return make(spec,ground);
}
// Public doors, for floor heights, paths and planting: each entrance gives the
// middle of its threshold, its outward normal and its width in metres.
export function compositeFrontages(spec,obb) {
  const c=Math.cos(obb.angle),s=Math.sin(obb.angle);
  return (spec.entrances||[]).map(({at,n,width=3,depth=1.2,doors=[.5]})=>({
    point:(f,out=0)=>{const a=(f-.5)*width,u=at[0]-n[1]*a+n[0]*out,v=at[1]+n[0]*a+n[1]*out;return [obb.cx+c*u-s*v,obb.cz+s*u+c*v];},
    n:[c*n[0]-s*n[1],s*n[0]+c*n[1]],length:width,storefront:false,doors,depth,pathAt:doors[doors.length>>1]}));
}
