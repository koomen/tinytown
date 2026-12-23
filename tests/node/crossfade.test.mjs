import test from 'node:test';
import assert from 'node:assert/strict';
import {createCrossfade,createMotionSense} from '../../src/crossfade.js';

const view=(x=0,y=100,z=0,turn=0)=>({position:{x,y,z},quaternion:{x:0,y:Math.sin(turn/2),z:0,w:Math.cos(turn/2)},fov:26});

test('a view rests only after a pause without visible movement',()=>{
  let now=0;const sense=createMotionSense({settleMs:250,now:()=>now});
  assert.equal(sense.frame(view(),200),false);
  assert.equal(sense.settled,true,'the first picture has nothing to move from');
  now=16;assert.equal(sense.frame(view(1),200),true);
  now=100;assert.equal(sense.frame(view(1),200),false);
  assert.equal(sense.settled,false,'a pause inside a drag is still a drag');
  now=270;assert.equal(sense.frame(view(1.001),200),false,'the invisible tail of easing is rest');
  assert.equal(sense.settled,true);
  now=300;assert.equal(sense.frame(view(1.001,100,0,.002),200),true,'turning counts');
});

function stage() {
  const context={drawImage(){}};
  const overlay={style:{},dataset:{},width:300,height:150,setAttribute(){},getContext:()=>context,getBoundingClientRect(){}};
  globalThis.document={createElement:()=>overlay};
  globalThis.getComputedStyle=()=>({opacity:'.5'});
  return {overlay,fade:createCrossfade({width:640,height:480,after(){}},{duration:5})};
}

test('movement removes the old picture at once; rest lets it dissolve',()=>{
  const {overlay,fade}=stage();
  fade.capture();assert.equal(fade.state,'held');
  fade.rendered(true);assert.equal(fade.state,'idle');assert.equal(overlay.style.display,'none');assert.equal(overlay.width,0);
  fade.capture();fade.rendered(false);assert.equal(fade.state,'fading');assert.equal(overlay.style.opacity,'0');
  fade.rendered(true);assert.equal(fade.state,'idle','movement interrupts a dissolve');
});
