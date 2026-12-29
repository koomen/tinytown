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
    return {boxes:q('#toggles > *').filter(e=>e.getBoundingClientRect().width).map(box),picked:q('#resolution [aria-pressed=true]').map(b=>b.textContent),buttons:q('#resolution button').map(box),
      time:document.getElementById('time-toggle').innerText.trim(),sound:document.getElementById('sound-toggle').getAttribute('aria-pressed'),live:!!window.__town,
      ratio:window.__town?.renderer.getPixelRatio(),target:window.__town&&__town.composer.renderTarget1.width/innerWidth,canvas:window.__town&&document.querySelector('#app canvas').width/innerWidth,
      scaling:window.__town&&document.querySelector('#app canvas').style.imageRendering,query:location.search,saved:localStorage.getItem('town-resolution')};})()`);
  const press=async selector=>{const {x,y}=await page.evaluate(`(()=>{const r=document.querySelector('${selector}').getBoundingClientRect();return {x:r.x+r.width/2,y:r.y+r.height/2};})()`);
    for(const type of ['mousePressed','mouseReleased'])await page.send('Input.dispatchMouseEvent',{type,x,y,button:'left',clickCount:1});};
  const shot=async name=>writeFile(shots+name+'.png',Buffer.from((await page.send('Page.captureScreenshot',{format:'png'})).data,'base64'));
  const screen=(width,height,deviceScaleFactor,mobile=false)=>page.send('Emulation.setDeviceMetricsOverride',{width,height,deviceScaleFactor,mobile});
  const lifted=()=>waitFor(()=>page.evaluate('!!window.__town?.soundscape && !document.getElementById("loading")'),'the town');
  const hold=()=>{let open;held=new Promise(r=>open=r);return ()=>{held=null;open();};};
  const early=async url=>{const release=hold();const going=page.go(url);await waitFor(()=>page.evaluate('!!document.querySelector("#toggles + script")&&!!document.getElementById("loading")'),'the document');return {going,release};};

  await screen(1200,800,2);
  let {going,release}=await early('/?site=chautauqua&time=day'),s=await state();
  assert.ok(!s.live);assert.deepEqual(s.boxes.map(b=>b.id),['resolution','sound-toggle','time-toggle'],'every control, resolution first');
  assert.ok(s.boxes.every((b,i)=>b.height>=44&&Math.abs(b.y-s.boxes[0].y)<1&&(!i||b.x-s.boxes[i-1].right===8)),JSON.stringify(s.boxes));
  assert.deepEqual([s.picked,s.time,s.sound],[['2x'],'Day','false']);
  await shot('early');const placed=s.boxes;
  await press('#resolution [value="1"]');await press('#time-toggle');s=await state();
  assert.ok(!s.live);assert.deepEqual([s.picked,s.time,s.saved],[['1x'],'Night','1']);
  assert.equal(new URLSearchParams(s.query).get('time'),'night');
  await press('#sound-toggle');
  release();await going;await lifted();
  await waitFor(async()=>(await state()).sound==='true','a sound asked for early is heard');
  s=await state();assert.deepEqual([s.picked,s.time,s.ratio,s.target,s.canvas],[['1x'],'Night',1,1,1]);
  assert.equal(await page.evaluate('__town.lighting.mode'),'night');
  assert.deepEqual(s.boxes.map(b=>[b.id,b.y,b.height]),placed.map(b=>[b.id,b.y,b.height]),'nothing appears or moves as the town arrives');
  await waitFor(()=>page.evaluate('__town.soundscape.playing.length>0'),'voices placed on the ground');
  assert.ok(await page.evaluate('__town.soundscape.voices.some(v=>v.y>5)'));
  await shot('night');
  console.log('PASS every control is present, true and usable before the viewer arrives');

  for(const [value,scaling] of [['0.5','pixelated'],['2',''],['1','']]){
    await press(`#resolution [value="${value}"]`);
    await waitFor(async()=>(await state()).ratio===+value,`${value}x`);s=await state();
    assert.deepEqual([s.picked,s.target,s.canvas,s.scaling,s.saved],[[value+'x'],+value,+value,scaling,value]);
    assert.ok(!new URLSearchParams(s.query).has('resolution'),'a shared link does not carry it');
    await shot(value+'x');
  }
  await waitFor(()=>page.evaluate('__town.renderLoop.sleeping'),'rest');
  await press('#resolution [value="0.5"]');await waitFor(async()=>(await state()).ratio===.5,'a sleeping view redraws');
  await page.go('/?site=chautauqua&time=day');await lifted();s=await state();
  assert.deepEqual([s.picked,s.ratio],[['0.5x'],.5],'the choice lasts');
  console.log('PASS a resolution applies at once, wakes a resting view and lasts');

  await page.go('/?site=chautauqua&time=day&resolution=1.5');await lifted();s=await state();
  assert.deepEqual([s.picked,s.ratio],[[],1.5],'a link may ask for something between');
  await press('#resolution [value="2"]');await waitFor(async()=>(await state()).ratio===2,'2x');
  assert.equal(new URLSearchParams((await state()).query).get('resolution'),'2');
  console.log('PASS a link overrides the saved choice, and a press corrects the link');

  for(const [width,density,picked] of [[320,3,'2x'],[390,3,'2x'],[1200,1,'1x']]){
    await page.evaluate('localStorage.removeItem("town-resolution")');await screen(width,800,density,width<500);
    ({going,release}=await early('/?site=chautauqua&time=day'));s=await state();const first=s.picked;
    assert.ok(s.boxes.length===3&&s.boxes[0].x>=12&&s.boxes[2].right<=width-12,JSON.stringify(s.boxes));
    assert.ok(s.buttons.every(b=>b.width>=36&&b.height>=40));
    await shot(`w${width}`);
    release();await going;await lifted();s=await state();
    assert.deepEqual([first,s.picked,s.ratio],[[picked],[picked],+picked[0]],'the first paint guesses what the viewer picks');
  }
  assert.deepEqual(errors,[]);
  console.log('PASS the controls fit a phone, and match the screen when nothing is chosen');
},{route:async req=>{if(held&&/\/src\/main\.js/.test(req.url))await held;return false;}});
