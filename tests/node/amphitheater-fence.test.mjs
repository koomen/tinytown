// The Amphitheater is fenced all the way round: only its gates break the line.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { amphitheaterLayout, auditoriumPoint } from '../../src/amphitheater-layout.js';

const site=JSON.parse(readFileSync(new URL('../../data/chautauqua/site.json',import.meta.url)));
const mark=id=>site.landmarks.find(l=>l.id===id);
const hall=site.buildings.find(b=>b.id===619932539);
const layout=amphitheaterLayout(hall.obb,hall.blueprint.amphitheater);
const world=p=>auditoriumPoint(hall.obb,layout,...p);
const pointInPoly=(x,z,ring)=>ring.reduce((inside,[ax,az],i)=>{
  const [bx,bz]=ring[(i||ring.length)-1];
  return (az>z)!==(bz>z)&&x<(bx-ax)*(z-az)/(bz-az)+ax?!inside:inside;
},false);
const gap=(p,q)=>Math.hypot(p[0]-q[0],p[1]-q[1]);

const north=['north-rear','north'].flatMap(k=>[mark(`grounds-amphitheater-fence-${k}`).pts]);
const south=['south','south-rear'].map(k=>[...mark(`grounds-amphitheater-fence-${k}`).pts].reverse());
const runs=[...north,mark('grounds-amphitheater-rail').pts,...south];

test('the fence is broken only by two canopied gates and two side gates',()=>{
  const gaps=runs.slice(1).map((r,i)=>gap(runs[i].at(-1),r[0]));
  for(const i of [0,3])assert.ok(gaps[i]>1.8&&gaps[i]<2.8,`side gate ${gaps[i]}`);
  for(const i of [1,2])assert.ok(gaps[i]>7&&gaps[i]<12,`main gate ${gaps[i]}`);
});
test('the fence closes on the stage house and holds every seat inside',()=>{
  for(const [end,z] of [[runs[0][0],1],[runs.at(-1).at(-1),-1]])
    assert.ok(gap(end,world([layout.start,z*layout.houseHalf]))<.7);
  const ring=runs.flat();
  for(const p of layout.seatingOutline.slice(1,5))assert.ok(pointInPoly(...world(p),ring));
});
test('the ground inside the fence is concrete, not brick',()=>{
  assert.equal(mark('amphitheater-west-concrete').surface,'paving-concrete');
  assert.match(readFileSync(new URL('../../src/amphitheater.js',import.meta.url),'utf8'),/surfaceMaterial\('paving-concrete'/);
});
