// The corner controls: all there and true from the first paint, usable before
// the viewer arrives, and a resolution choice that shows, applies and lasts.
import assert from 'node:assert/strict';
import {mkdir,writeFile} from 'node:fs/promises';
import {withBrowser,waitFor} from '../../tinytown/browser.mjs';

const root=new URL('../../',import.meta.url).pathname,shots=root+'runs/controls/';
await mkdir(shots,{recursive:true});
let held=null;   // while set, the viewer's own module waits
await withBrowser(root,async page=>{
  const errors=[];page.events.add(m=>{if(m.method==='Runtime.exceptionThrown')errors.push(m.params.exceptionDetails);});
  const state=()=>page.evaluate(`(()=>{const q=s=>[...document.querySelectorAll(s)],box=e=>{const r=e.getBoundingClientRect();return {id:e.id,x:r.x,right:r.right,y:r.y,width:r.width,height:r.height};};
    return {boxes:q('#toggles > *').filter(e=>e.getBoundingClientRect().width).map(box),picked:q('#resolution [aria-pressed=true]').map(b=>b.textContent),buttons:q('#resolution button').map(box),shown:q('#resolution button').filter(b=>b.getBoundingClientRect().width>1).map(b=>b.textContent),
      time:document.getElementById('time-toggle').innerText.trim(),sound:document.getElementById('sound-toggle').getAttribute('aria-pressed'),live:!!window.__town,
      ratio:window.__town?.renderer.getPixelRatio(),target:window.__town&&__town.composer.renderTarget1.width/innerWidth,canvas:window.__town&&document.querySelector('#app canvas').width/innerWidth,
      scaling:window.__town&&document.querySelector('#app canvas').style.imageRendering,query:location.search,saved:localStorage.getItem('town-resolution')};})()`);
  const press=async selector=>{const {x,y}=await page.evaluate(`(()=>{const r=document.querySelector('${selector}').getBoundingClientRect();return {x:r.x+r.width/2,y:r.y+r.height/2};})()`);
    for(const type of ['mousePressed','mouseReleased'])await page.send('Input.dispatchMouseEvent',{type,x,y,button:'left',clickCount:1});};
  const point=(x,y)=>page.send('Input.dispatchMouseEvent',{type:'mouseMoved',x,y});
  const settled=async shown=>{await waitFor(async()=>(await state()).shown.join()===shown,`showing ${shown}`);await new Promise(r=>setTimeout(r,250));};
  // As a hand does it: over the control, which opens, then onto one option.
  const pick=async value=>{const r=(await state()).boxes[0];await point(r.x+r.width/2,r.y+r.height/2);await settled('0.5x,1x,2x');
    const b=(await state()).buttons[['0.5','1','2'].indexOf(value)];assert.ok(b.width>=36&&b.height>=40);await point(b.x+b.width/2,b.y+b.height/2);await press(`#resolution [value="${value}"]`);};
  const leave=()=>point(600,500);
  const tap=async selector=>{const {x,y}=await page.evaluate(`(()=>{const r=document.querySelector('${selector}').getBoundingClientRect();return {x:r.x+r.width/2,y:r.y+r.height/2};})()`);
    await page.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[{x,y}]});await page.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]});};
  const shot=async name=>writeFile(shots+name+'.png',Buffer.from((await page.send('Page.captureScreenshot',{format:'png'})).data,'base64'));
  const screen=(width,height,deviceScaleFactor,mobile=false)=>page.send('Emulation.setDeviceMetricsOverride',{width,height,deviceScaleFactor,mobile});
  const lifted=()=>waitFor(()=>page.evaluate('!!window.__town?.soundscape && !document.getElementById("loading")'),'the town');
  const hold=()=>{let open;held=new Promise(r=>open=r);return ()=>{held=null;open();};};
  const early=async url=>{const release=hold();const going=page.go(url);await waitFor(()=>page.evaluate('!!document.querySelector("#toggles + script")&&!!document.getElementById("loading")'),'the document');return {going,release};};

  await screen(1200,800,2);
  let {going,release}=await early('/?site=chautauqua&time=day'),s=await state();
  assert.ok(!s.live);assert.deepEqual(s.boxes.map(b=>b.id),['resolution','sound-toggle','time-toggle'],'every control, resolution first');
  assert.ok(s.boxes.every((b,i)=>b.height>=44&&Math.abs(b.y-s.boxes[0].y)<1&&(!i||b.x-s.boxes[i-1].right===8)),JSON.stringify(s.boxes));
  assert.deepEqual([s.picked,s.time,s.sound],[['1x'],'Day','false']);
  assert.deepEqual(s.shown,['1x'],'closed, it shows the choice alone');assert.ok(s.boxes[0].width<=46);
  assert.equal(await page.evaluate(`getComputedStyle(document.querySelector('#resolution [aria-pressed=true]')).opacity`),'1','and at full strength');
  await shot('early');const placed=s.boxes;
  await pick('2');await shot('open');await leave();await settled('2x');await press('#time-toggle');s=await state();
  assert.ok(!s.live);assert.deepEqual([s.picked,s.time,s.saved],[['2x'],'Night','2']);
  assert.equal(new URLSearchParams(s.query).get('time'),'night');
  await press('#sound-toggle');
  release();await going;await lifted();
  await waitFor(async()=>(await state()).sound==='true','a sound asked for early is heard');
  s=await state();assert.deepEqual([s.picked,s.time,s.ratio,s.target,s.canvas],[['2x'],'Night',2,2,2]);
  assert.equal(await page.evaluate('__town.lighting.mode'),'night');
  assert.deepEqual(s.boxes.map(b=>[b.id,b.y,b.height]),placed.map(b=>[b.id,b.y,b.height]),'nothing appears or moves as the town arrives');
  await waitFor(()=>page.evaluate('__town.soundscape.playing.length>0'),'voices placed on the ground');
  assert.ok(await page.evaluate('__town.soundscape.voices.some(v=>v.y>5)'));
  await shot('night');
  console.log('PASS every control is present, true and usable before the viewer arrives');

  for(const [value,scaling] of [['0.5','pixelated'],['2',''],['1','']]){
    await pick(value);
    await waitFor(async()=>(await state()).ratio===+value,`${value}x`);s=await state();
    assert.deepEqual([s.picked,s.target,s.canvas,s.scaling,s.saved],[[value+'x'],+value,+value,scaling,value]);
    assert.ok(!new URLSearchParams(s.query).has('resolution'),'a shared link does not carry it');
    await leave();await settled(value+'x');await shot(value+'x');
  }
  await waitFor(()=>page.evaluate('__town.renderLoop.sleeping'),'rest');
  await pick('0.5');await waitFor(async()=>(await state()).ratio===.5,'a sleeping view redraws');
  await page.go('/?site=chautauqua&time=day');await lifted();s=await state();
  assert.deepEqual([s.picked,s.ratio],[['0.5x'],.5],'the choice lasts');
  console.log('PASS a resolution applies at once, wakes a resting view and lasts');

  await page.go('/?site=chautauqua&time=day&resolution=1.5');await lifted();s=await state();
  assert.deepEqual([s.picked,s.ratio],[[],1.5],'a link may ask for something between');
  await leave();await settled('0.5x,1x,2x');   // nothing to show alone
  await pick('2');await waitFor(async()=>(await state()).ratio===2,'2x');await leave();await settled('2x');
  assert.equal(new URLSearchParams((await state()).query).get('resolution'),'2');
  console.log('PASS a link overrides the saved choice, and a press corrects the link');

  // The keyboard opens it too, and leaving closes it.
  await page.send('Emulation.setFocusEmulationEnabled',{enabled:true});
  const tab=async(modifiers=0)=>{for(const type of ['keyDown','keyUp'])await page.send('Input.dispatchKeyEvent',{type,key:'Tab',code:'Tab',windowsVirtualKeyCode:9,modifiers});};
  await page.evaluate("document.getElementById('sound-toggle').focus()");await tab(8);await settled('0.5x,1x,2x');
  await tab();await settled('2x');
  console.log('PASS the keyboard opens it');

  for(const [width,density] of [[320,3],[390,3],[1200,1]]){
    await page.evaluate('localStorage.removeItem("town-resolution")');await screen(width,800,density,width<500);
    ({going,release}=await early('/?site=chautauqua&time=day'));s=await state();assert.deepEqual(s.shown,['1x']);
    if(width<500){await page.send('Emulation.setTouchEmulationEnabled',{enabled:true});await tap('#resolution [value="1"]');await settled('0.5x,1x,2x');s=await state();assert.equal(s.saved,null,'the first tap only opens');}
    assert.ok(s.boxes.length===3&&s.boxes[0].x>=12&&s.boxes[2].right<=width-12,JSON.stringify(s.boxes));
    await shot(`w${width}`);
    release();await going;await lifted();s=await state();
    assert.deepEqual([s.picked,s.ratio],[['1x'],1],'1x on any screen until something is picked');
    if(width<500){await tap('#resolution [value="0.5"]');await settled('0.5x');s=await state();assert.deepEqual([s.picked,s.ratio,s.saved],[['0.5x'],.5,'0.5'],'the second tap picks and closes');
      await tap('#resolution [value="0.5"]');await settled('0.5x,1x,2x');await tap('#app');await settled('0.5x');assert.equal((await state()).ratio,.5,'a tap elsewhere just closes');}
  }
  assert.deepEqual(errors,[]);
  console.log('PASS the controls fit a phone, where one tap opens and the next picks');
},{route:async req=>{if(held&&/\/src\/main\.js/.test(req.url))await held;return false;}});
