import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {forecourtLevels,forecourtGrade,compositeFloor} from '../../src/composite-grade.js';

const site=JSON.parse(readFileSync(new URL('../../data/chautauqua/site.json',import.meta.url)));
const mapped=site.buildings.find(b=>b.blueprint?.composite?.forecourt);
const hall={...mapped,obb:{...mapped.obb,cx:0,cz:0}},f=hall.blueprint.composite.forecourt;
const c=Math.cos(hall.obb.angle),s=Math.sin(hall.obb.angle),world=(u,v)=>[c*u-s*v,s*u+c*v];
// The street lies below ground that runs up at a slant behind it.
const hill=(x,z)=>.05*(f.street-(c*x+s*z)),grade=forecourtGrade(hall,hill),at=(u,v)=>grade(...world(u,v),hill(...world(u,v)));
const levels=forecourtLevels(hall,hill);

test('the hall stands two flights of steps above its street',()=>{
  assert.ok(Math.abs(levels.street-hill(...world(f.street,0)))<1e-9);
  assert.ok(Math.abs(levels.terrace-levels.street-f.lower.drop)<1e-9);
  assert.ok(Math.abs(levels.landing-levels.terrace-f.upper.drop)<1e-9);
  assert.equal(compositeFloor(hall,hill),levels.landing);
});

test('no lawn shows through the landing, terrace or steps',()=>{
  const tread=u=>u<f.upper.u[0]?levels.landing:u<f.upper.u[1]?levels.landing-f.upper.drop*(u-f.upper.u[0])/(f.upper.u[1]-f.upper.u[0]):u<f.lower.u[0]?levels.terrace:levels.terrace-f.lower.drop*(u-f.lower.u[0])/(f.lower.u[1]-f.lower.u[0]);
  for(let u=f.upper.u[0]-1;u<f.lower.u[1]-.1;u+=.2)for(let v=-f.half+1.2;v<=f.half-1.2;v+=1)
    assert.ok(at(u,v)<tread(u)+.02,`ground ${at(u,v)-tread(u)} m above the paving at ${u.toFixed(1)},${v.toFixed(1)}`);
});

test('the grading leaves the rest of the town alone',()=>{
  const [,u1,v1]=f.yard;
  for(const [u,v] of [[u1+15,0],[0,v1+15],[-60,0]])assert.equal(at(u,v),hill(...world(u,v)));
});
