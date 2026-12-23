// The stage, choir loft and Massey organ fit inside the hall that holds them.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import * as THREE from 'three';
import { amphitheaterLayout } from '../../src/amphitheater-layout.js';
import { buildStage, loftLine, stageFront, STAGE } from '../../src/amphitheater-stage.js';

const site=JSON.parse(readFileSync(new URL('../../data/chautauqua/site.json',import.meta.url)));
const hall=site.buildings.find(b=>b.id===619932539),spec=hall.blueprint.amphitheater,L=amphitheaterLayout(hall.obb,spec);
const floor=-L.depth,shoulder=spec.height+spec.skirtRise,ridge=spec.height+spec.roofRise;
const roofAt=z=>shoulder+(ridge-shoulder)*Math.max(0,1-Math.abs(z)/L.naveHalf);
const stage=buildStage({start:L.start,floor,roofAt,trim:'#eadfbd',seat:'#ddd6b4',material:color=>new THREE.MeshStandardMaterial({color})});
stage.updateMatrixWorld(true);
const named=name=>stage.children.filter(o=>o.name===name);

test('nothing on the stage pokes through the roof, the floor or the back wall',()=>{
  const p=new THREE.Vector3();
  for(const o of stage.children){const at=o.geometry.attributes.position;
    for(let i=0;i<at.count;i++){p.fromBufferAttribute(at,i);
      assert.ok(Number.isFinite(p.x+p.y+p.z),o.name);
      assert.ok(p.y<=roofAt(p.z)+.05,`${o.name} rises ${p.y-roofAt(p.z)} through the roof`);
      assert.ok(p.y>=floor-.01&&p.x>=L.start,`${o.name} leaves the stage house`);}}
});
test('the bowed platform stops short of the front row and the loft clears it',()=>{
  const stageX=L.start+L.length*.07;
  assert.ok(stageFront(L.start,0)<stageX+14-1.5);
  assert.ok(stageFront(L.start,0)>stageFront(L.start,STAGE.half)+4,'the front edge is bowed');
  assert.ok(loftLine(L.start,STAGE.wing)<stageFront(L.start,STAGE.half),'the loft curls round behind the platform edge');
  assert.ok(STAGE.loft-STAGE.height>2.4,'players can sit under the loft');
});
test('three bays of pipes stand above the choir',()=>{
  const pipes=new THREE.Box3();for(const o of named('amphitheater-organ'))pipes.expandByObject(o);
  assert.ok(pipes.min.y>floor+STAGE.loft+STAGE.rise*STAGE.rows,'the organ starts above the top row');
  assert.ok(pipes.max.y-pipes.min.y>5&&pipes.max.z-pipes.min.z>9);
});
