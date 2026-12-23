// Detail must not pop in piece by piece: the loading panel lifts on a finished
// view, and later arrivals join in a few dissolves. A moving view never carries
// a dissolve: the old picture over the new one is a ghost.
import assert from 'node:assert/strict';
import {withBrowser,waitFor} from '../../tinytown/browser.mjs';

const root=new URL('../../',import.meta.url).pathname;
let slow=0;
await withBrowser(root,async page=>{
  const errors=[];page.events.add(m=>{if(m.method==='Runtime.exceptionThrown')errors.push(m.params.exceptionDetails);});
  // Record each change in the number of detailed sectors, and the dissolve
  // over it, from the first frame after the panel starts to lift.
  await page.send('Page.addScriptToEvaluateOnNewDocument',{source:`window.__steps=[];(function watch(){
    const s=window.__town?.streaming,lifted=!document.getElementById('loading')||document.getElementById('loading').classList.contains('done');
    if(s&&lifted){const {resident,desired}=s.stats,last=__steps.at(-1);
      if(last?.resident!==resident.length)__steps.push({resident:resident.length,desired:desired.length,resting:__town.motion.settled,
        veiled:!!document.querySelector('canvas[data-crossfade]')?.width});}
    requestAnimationFrame(watch);})()`});
  const lifted=()=>waitFor(()=>page.evaluate('!!window.__town && !document.getElementById("loading")'),'first scene');
  const settled=()=>waitFor(()=>page.evaluate('__town.streaming.stats.desired.every(id=>__town.streaming.stats.resident.includes(id))'),'complete detail');
  const move=(x,z)=>page.evaluate(`(()=>{const w=__town,target=w.controls.target.clone().set(${x},w.street.surfaces.grade(${x},${z})+6,${z});
    __steps.length=0;w.controls.set({target,theta:-2.2,distance:200});w.streaming.update(w.camera,target);w.renderLoop.wake();})()`);

  await page.go('/?site=chautauqua');await lifted();
  const first=await page.evaluate('__steps[0]');
  assert.ok(first.desired>20,'the opening view wants plenty of detail');
  assert.equal(first.resident,first.desired,'the panel lifts on the finished view');
  console.log('PASS opening view is complete when the panel lifts',JSON.stringify(first));

  await move(-300,-300);await waitFor(()=>page.evaluate("__steps.length>0"),"the pan is noticed");await settled();
  let steps=await page.evaluate('__steps');
  const resting=steps.filter(s=>s.resting);
  assert.ok(resting.length>0&&resting.length<=5,`a view at rest fills in a few steps, not one per sector: ${JSON.stringify(steps)}`);
  assert.ok(resting.at(-1).veiled,'new detail appears under a dissolve');
  await waitFor(()=>page.evaluate('getComputedStyle(document.querySelector("canvas[data-crossfade]")).display==="none"'),'the dissolve ends');
  assert.equal(await page.evaluate('document.querySelector("canvas[data-crossfade]").width'),0,'and frees its copy');
  console.log('PASS panned detail dissolves in together',JSON.stringify(steps));

  // Fly across the grounds with the arrow keys while detail streams in.
  const flight=await page.evaluate(`new Promise(done=>{const t=__town,veil=document.querySelector('canvas[data-crossfade]'),start=t.streaming.stats.loads,t0=performance.now();
    let frames=0,ghosts=0,key='ArrowUp';const press=(type,k)=>dispatchEvent(new KeyboardEvent(type,{key:k}));press('keydown',key);
    (function look(){const s=performance.now()-t0;if(s>300){frames++;if(veil.width)ghosts++;}
      if(s>3000&&key==='ArrowUp'){press('keyup',key);press('keydown',key='ArrowRight');}
      if(s<6000)requestAnimationFrame(look);else{press('keyup',key);done({frames,ghosts,arrived:t.streaming.stats.loads-start});}})();})`);
  assert.ok(flight.arrived>5,`detail keeps arriving on the move: ${JSON.stringify(flight)}`);
  assert.equal(flight.ghosts,0,`no frame of a moving view carries the last one: ${JSON.stringify(flight)}`);
  console.log('PASS a moving view is never veiled',JSON.stringify(flight));

  // Too slow for the panel to wait: it lifts anyway and detail comes in waves.
  slow=900;await page.go('/?site=chautauqua&slow');await lifted();await settled();
  steps=await page.evaluate('__steps');
  assert.ok(steps[0].resident<steps[0].desired,'a slow connection is not kept behind the panel');
  assert.ok(steps.length<=6,`a slow view fills in by waves: ${JSON.stringify(steps)}`);
  assert.deepEqual(errors,[]);
  console.log('PASS slow detail arrives in waves',JSON.stringify(steps));
},{route:async req=>{
  if(slow&&/\/stream\/detail-/.test(req.url))await new Promise(resolve=>setTimeout(resolve,slow));
  return false;
}});
