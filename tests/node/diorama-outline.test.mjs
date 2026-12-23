import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createDioramaOutline,rootedOnDiorama} from '../../src/diorama-outline.js';

test('things rooted off the display outline are left out',()=>{
  const outline=createDioramaOutline({pts:[[0,0],[10,0],[10,10],[5,4],[0,10]]});
  const extras=[{x:2,z:2},{x:5,z:8},{x:-1,z:5},{x:20,z:20},{x:9,z:7}];
  assert.deepEqual(rootedOnDiorama(extras,outline),[extras[0],extras[4]]);
  assert.equal(rootedOnDiorama(extras,null),extras);
  assert.deepEqual(rootedOnDiorama(undefined,outline),[]);
});

test('the surveyed trees beyond the Chautauqua outline never reach the model',()=>{
  const site=JSON.parse(readFileSync(new URL('../../data/chautauqua/site.json',import.meta.url)));
  const outline=createDioramaOutline(site.outline),kept=rootedOnDiorama(site.extras,outline);
  assert.ok(kept.length>1000);
  assert.ok(kept.every(e=>outline.contains(e.x,e.z)));
  assert.ok(!kept.some(e=>e.x<-400 && e.z>290));
});
