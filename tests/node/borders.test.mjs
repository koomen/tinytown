import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import '../../tinytown/web/node-dom.mjs';
import {borderLayout,borderPlants,SHRUBS,CLUMPS} from '../../src/borders.js';

const square=[[0,0],[10,0],[10,6],[0,6]];
const feature={id:'test',kind:'border',pts:square,mix:{shrubs:['rose','yew'],clumps:['fern','daisy']},density:.3,fill:.8,size:[.5,.9]};

test('a border fills its bed without crossing its edge or crowding its shrubs',()=>{
  const plants=borderLayout(feature),shrubs=plants.filter(p=>SHRUBS[p.name]);
  assert.ok(shrubs.length>=10&&plants.length-shrubs.length>=25,`${plants.length} plants`);
  for(const p of plants)assert.ok(p.x>0&&p.x<10&&p.z>0&&p.z<6);
  for(const [i,a] of shrubs.entries())for(const b of shrubs.slice(i+1))assert.ok(Math.hypot(a.x-b.x,a.z-b.z)>=(a.r+b.r)*.78-1e-9);
});

test('the same bed always grows the same plants, on the ground, from shared models',()=>{
  assert.deepEqual(borderLayout(feature),borderLayout(feature));
  const plants=borderPlants(feature,(x)=>x*.1),geometries=new Set();
  for(const p of plants){assert.ok(Math.abs(p.position.y-p.position.x*.1)<.12);p.traverse(o=>o.geometry&&geometries.add(o.geometry));}
  assert.ok(geometries.size<40,`${geometries.size} geometries for ${plants.length} plants`);
});

test('every published border names plants that exist',()=>{
  const site=JSON.parse(readFileSync(new URL('../../data/chautauqua/site.json',import.meta.url)));
  const borders=site.landmarks.filter(f=>f.kind==='border');assert.ok(borders.length>50);
  for(const f of borders) {
    for(const n of f.mix.shrubs)assert.ok(SHRUBS[n],`${f.id}: ${n}`);
    for(const n of f.mix.clumps)assert.ok(CLUMPS[n],`${f.id}: ${n}`);
  }
});
