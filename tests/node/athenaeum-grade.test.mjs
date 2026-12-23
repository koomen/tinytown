import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {athenaeumBase,athenaeumGrade,porticoKerb} from '../../src/athenaeum-grade.js';
import {createStreetGrade,WALK_LEVEL} from '../../src/street-grade.js';
import {terrainGrid} from '../../src/terrain-grid.js';

const site=JSON.parse(readFileSync(new URL('../../data/chautauqua/site.json',import.meta.url)));
const mapped=site.buildings.find(b=>b.blueprint?.athenaeumFront);
// The hotel at the origin on its real slope: 14 cm up per metre away from the lake.
const hotel={...mapped,obb:{...mapped.obb,cx:0,cz:0}},{portico,floorH,wallV}=hotel.blueprint.athenaeumFront;
const c=Math.cos(hotel.obb.angle),s=Math.sin(hotel.obb.angle),world=(u,v)=>[c*u-s*v,s*u+c*v];
const hill=(x,z)=>-.14*(-s*x+c*z);
const grid=terrainGrid(160,160),before=createStreetGrade(hill,160,160,grid),after=createStreetGrade(athenaeumGrade([hotel],hill),160,160,grid);
const floor=athenaeumBase(hotel,after)+floorH,edge=portico.u+portico.depth;

test('the street porch is level with the pavement at the hotel door',()=>{
  const pavement=after(...world(porticoKerb(portico,portico.door),portico.door))+WALK_LEVEL;
  assert.ok(floor>=pavement&&floor-pavement<.07,`${floor-pavement} m step at the door`);
});

test('no ground shows through the porch, even on its uphill half',()=>{
  assert.ok(before(...world(edge,portico.from+1))>floor,'the street does rise above the porch');
  for(let u=portico.u;u<=edge;u+=.2)for(let v=portico.from;v<=portico.to;v+=.2)
    assert.ok(after(...world(u,v))<floor-.2,`ground clears the deck at ${u.toFixed(1)},${v.toFixed(1)}`);
});

test('the cut stays inside the walls and under the pavement',()=>{
  const vols=hotel.blueprint.volumes.filter(v=>!v.bottom&&v.v[0]<wallV-1);
  const u0=Math.min(...vols.map(v=>v.u[0])),v0=Math.min(...vols.map(v=>v.v[0]));
  for(let t=-45;t<=45;t+=.25) {
    for(const p of [[t,v0-.05],[u0-.05,t],[t,wallV+.5],...(t>-15&&t<wallV?[[-28.25,t]]:[])])if(p[0]<edge)assert.equal(after(...world(...p)),before(...world(...p)));
    if(t>portico.from-1.6&&t<portico.to+.4){const p=world(porticoKerb(portico,t)+.02,t);assert.ok(Math.abs(after(...p)-before(...p))<.03,'the street keeps its grade');}
  }
});

test('other buildings leave the terrain sampler alone',()=>{
  assert.equal(athenaeumGrade([{blueprint:{}},{}],hill),hill);
  assert.equal(athenaeumBase({blueprint:{}},hill),null);
});
