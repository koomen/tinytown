// The sound toggle: silent and unfetched until asked for, then positioned
// sound that turns with the camera and changes at night. Every visit starts off.
import assert from 'node:assert/strict';
import {withBrowser,waitFor} from '../../tinytown/browser.mjs';

const root=new URL('../../',import.meta.url).pathname,fetched=[];
await withBrowser(root,async page=>{
  const errors=[];page.events.add(m=>{if(m.method==='Runtime.exceptionThrown')errors.push(m.params.exceptionDetails);});
  const lifted=()=>waitFor(()=>page.evaluate('!!window.__town?.soundscape && !document.getElementById("loading")'),'first scene');
  const state=()=>page.evaluate(`(()=>{const b=document.getElementById('sound-toggle'),r=b.getBoundingClientRect(),t=document.getElementById('time-toggle').getBoundingClientRect(),s=__town.soundscape;
    return {hidden:b.hidden,pressed:b.getAttribute('aria-pressed'),title:b.title,x:r.x+r.width/2,y:r.y+r.height/2,width:r.width,height:r.height,gap:t.x-r.right,level:Math.abs(t.y-r.y),
      on:s.on,context:s.context?.state,playing:s.playing.map(v=>v.name)};})()`);
  const press=async()=>{const {x,y}=await state();for(const type of ['mousePressed','mouseReleased'])await page.send('Input.dispatchMouseEvent',{type,x,y,button:'left',clickCount:1});};
  // Level at each ear over about a second, in dBFS.
  const ears=()=>page.evaluate(`(async()=>{const s=__town.soundscape,c=s.context,split=c.createChannelSplitter(2),meters=[0,1].map(i=>{const a=c.createAnalyser();a.fftSize=8192;split.connect(a,i);return a;});
    s.output.connect(split);const sum=[0,0],data=new Float32Array(8192);let n=0;
    for(let k=0;k<8;k++){await new Promise(r=>setTimeout(r,150));meters.forEach((m,i)=>{m.getFloatTimeDomainData(data);sum[i]+=data.reduce((t,v)=>t+v*v,0)/data.length;});n++;}
    s.output.disconnect(split);return sum.map(v=>10*Math.log10(v/n+1e-12));})()`);
  const view=(x,z,theta,distance)=>page.evaluate(`(()=>{const w=__town,target=w.controls.target.clone().set(${x},w.street.surfaces.grade(${x},${z})+2,${z});w.controls.set({target,theta:${theta},distance:${distance}});w.renderLoop.wake();})()`);
  const pause=ms=>new Promise(resolve=>setTimeout(resolve,ms));

  await page.go('/?site=chautauqua&time=day');await lifted();
  let s=await state();
  assert.ok(!s.hidden&&s.pressed==='false'&&!s.on&&!s.context,JSON.stringify(s));
  assert.ok(s.width>=44&&s.height>=44&&s.gap>0&&s.gap<16&&s.level<1,'a full-size button beside the day and night toggle');
  assert.deepEqual(fetched,[],'nothing is downloaded for a silent visit');
  console.log('PASS sound starts off, beside the time toggle');

  await view(4.5,3.2,.4,30);await press();
  await waitFor(async()=>{s=await state();return s.context==='running'&&s.playing.includes('Bestor Plaza fountain')&&s.playing.length>4;},'the plaza is heard');
  assert.equal(s.pressed,'true');assert.equal(s.title,'Turn sound off');
  assert.ok(!s.playing.includes('crickets'),'crickets wait for night');
  await pause(1200);const plaza=await ears();
  assert.ok(Math.max(...plaza)>-50&&Math.max(...plaza)<-6,`plaza level ${plaza}`);
  console.log('PASS one click brings the plaza to life',JSON.stringify({plaza,playing:s.playing}));

  // The fountain stands to one side; turning the view about moves it to the other ear.
  const side=async theta=>{await view(4.5+Math.cos(theta)*16,3.2-Math.sin(theta)*16,theta,14);await pause(1200);
    return page.evaluate(`(async()=>{const s=__town.soundscape,c=s.context,f=s.voices.find(v=>v.name==='Bestor Plaza fountain'),l=c.listener;
      const right=[l.forwardY.value*l.upZ.value-l.forwardZ.value*l.upY.value,l.forwardZ.value*l.upX.value-l.forwardX.value*l.upZ.value,l.forwardX.value*l.upY.value-l.forwardY.value*l.upX.value];
      const d=[f.x-l.positionX.value,f.y-l.positionY.value,f.z-l.positionZ.value];return right.reduce((t,v,i)=>t+v*d[i],0)/Math.hypot(...d);})()`);};
  const left=await side(0);const levels=await ears();
  await view(4.5+16,3.2,Math.PI,14);await pause(1200);const turned=await ears();
  assert.ok(left<-.5,`the fountain is on the left: ${left}`);
  assert.ok(levels[0]-levels[1]>1.5&&turned[1]-turned[0]>1.5,`the loud ear swaps: ${levels} then ${turned}`);
  console.log('PASS sound stays put as the view turns',JSON.stringify({levels,turned}));

  await page.evaluate("document.getElementById('time-toggle').click()");
  await waitFor(async()=>{s=await state();return s.playing.includes('crickets')&&!s.playing.includes('robins')&&!s.playing.includes('cicadas');},'night falls');
  await view(132,115,1,40);await waitFor(async()=>(await state()).playing.some(n=>n.startsWith('orchestra')),'the orchestra warms up');
  console.log('PASS crickets and the orchestra replace the birds at night');

  await press();await waitFor(async()=>{s=await state();return s.context==='suspended';},'silence');
  assert.equal(s.pressed,'false');await press();await waitFor(async()=>(await state()).context==='running','sound again');
  // A phone can cut the sound itself; the button must say so, and bring it back.
  await page.evaluate('__town.soundscape.context.suspend().then(()=>1)');
  await waitFor(async()=>(await state()).pressed==='false','the button shows a held sound as off');
  await press();await waitFor(async()=>{s=await state();return s.context==='running'&&s.pressed==='true';},'one press brings it back');
  console.log('PASS the button shows what is heard');

  await page.evaluate("localStorage.setItem('town-sound','on')");   // left by an earlier version
  await page.go('/?site=chautauqua&time=day');await lifted();s=await state();
  assert.ok(!s.on&&s.pressed==='false'&&!s.context,'a new visit starts off');
  for(const type of ['mousePressed','mouseReleased'])await page.send('Input.dispatchMouseEvent',{type,x:400,y:400,button:'left',clickCount:1});
  await pause(500);s=await state();
  assert.ok(!s.on&&s.pressed==='false'&&!s.context,'and touching the map leaves it off');
  console.log('PASS every visit starts off');

  await page.go('/?site=avon-extended&stream=0');await waitFor(()=>page.evaluate('!!window.__town'),'a town without recordings');
  assert.ok(await page.evaluate("document.getElementById('sound-toggle').hidden && !__town.soundscape"));
  assert.deepEqual(errors,[]);
  console.log('PASS a town without recordings has no toggle');
},{route:async req=>{if(/\/sounds\//.test(req.url))fetched.push(req.url);return false;}});
