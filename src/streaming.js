import * as THREE from 'three';
import { STREAM_VERSION } from './stream-format.js';
import { decodeStream, StreamObjectLoader } from './stream-loader.js';
import { selectDetailTiles, detailVisible, groundSampler, revealDue, FIRST_WAVE, LONGEST_WAVE } from './stream-policy.js';
import { surfaceMaterial } from './materials.js';
import { grainy } from './kit.js';
import { restoreCornSpriteMaterial } from './corn-sprites.js';
import { applyLook } from './look.js';

const MiB = 1024*1024;
// How long the loading panel stays for the opening view's detail once its
// landscape is complete.
const OPENING_DETAIL_MS = 6000;
// Tiles own their instance buffers, materials, textures and ordinary geometry.
// The base owns shared tree geometry, which survives individual tile eviction.
export function disposeStreamScene(root,sharedGeometries=new Set()) {
  const geometries=new Set(),materials=new Set(),textures=new Set();
  root.traverse(o=>{
    if(o.geometry) geometries.add(o.geometry);
    if(o.isInstancedMesh) o.dispose(); // frees renderer-owned instance buffers
    for(const m of o.material ? (Array.isArray(o.material)?o.material:[o.material]) : []) materials.add(m);
  });
  for(const m of materials) for(const t of Object.values(m)) if(t?.isTexture) textures.add(t);
  for(const g of geometries) if(!sharedGeometries.has(g))g.dispose();
  for(const m of materials) m.dispose();
  for(const t of textures) { t.dispose(); t.image?.close?.(); }
  root.removeFromParent(); root.clear();
}

async function decode(bytes,rawBytes,options,sharedGeometries={}) {
  const json=await decodeStream(bytes,rawBytes,options);
  const group=await new StreamObjectLoader(sharedGeometries).parseAsync(json);
  const seen=new Set();
  group.traverse(o=>{
    for(const m of o.material ? (Array.isArray(o.material)?o.material:[o.material]) : []) {
      if(seen.has(m)) continue; seen.add(m);
      if(m.userData.cornSprite) restoreCornSpriteMaterial(m);
      else if(m.userData.surface) {
        const template=surfaceMaterial(m.userData.surface,m.color.getHex(),m.vertexColors,{nightWindows:m.userData.nightWindows});
        m.onBeforeCompile=template.onBeforeCompile; m.customProgramCacheKey=template.customProgramCacheKey;
      } else if(m.vertexColors || o.isInstancedMesh) grainy(m);
    }
  });
  applyLook(group);
  const byId=new Map();group.traverse(o=>byId.set(o.uuid,o));
  const smokes=(json.smokes||[]).map(e=>({...e,puffs:e.puffs.map(p=>({...p,mesh:byId.get(p.uuid)}))}));
  return {group,info:json.info,smokes};
}

async function download(directory,record,{signal,onProgress=()=>{}}={}) {
  if(record.parts) {
    if(!Array.isArray(record.parts) || !record.parts.length || record.parts.length>64
      || !Number.isSafeInteger(record.bytes) || record.bytes<1 || record.bytes>256*MiB
      || record.parts.some(p=>p.parts) || record.parts.reduce((n,p)=>n+p.bytes,0)!==record.bytes) throw new Error('Invalid stream asset parts');
    const parts=[];let received=0;
    for(const part of record.parts) {
      const bytes=await download(directory,part,{signal,onProgress:p=>onProgress((received+p*part.bytes)/record.bytes)});
      parts.push(bytes);received+=bytes.length;
    }
    return parts;
  }
  if(!/^[\w-]+\.bin\.gz$/.test(record.file)) throw new Error('Invalid stream asset name');
  if(!Number.isSafeInteger(record.bytes)||record.bytes<1||record.bytes>256*MiB)throw new Error('Invalid stream download size');
  signal?.throwIfAborted();
  const controller=new AbortController(),abort=()=>controller.abort(signal.reason);
  let timer,reader;
  const watch=()=>{clearTimeout(timer);timer=setTimeout(()=>controller.abort(new DOMException('Scenery download stalled. Please retry.','TimeoutError')),30000);};
  signal?.addEventListener('abort',abort,{once:true});watch();
  try {
    const response=await fetch(`${directory}/${record.file}`,{signal:controller.signal});
    if(!response.ok) throw new Error(`Could not load ${record.file}: ${response.status}`);
    const bytes=new Uint8Array(record.bytes);let received=0;
    reader=response.body.getReader();
    for(;;) {
      const {done,value}=await reader.read();if(done)break;
      if(received+value.length>bytes.length)throw new Error(`Oversized stream asset ${record.file}`);
      bytes.set(value,received);received+=value.length;watch();onProgress(received/bytes.length);
    }
    clearTimeout(timer);
    if(received!==bytes.length) throw new Error(`Incomplete stream asset ${record.file}`);
    const hash=await crypto.subtle.digest('SHA-256',bytes);
    const sha=[...new Uint8Array(hash)].map(v=>v.toString(16).padStart(2,'0')).join('');
    if(sha!==record.sha256) throw new Error(`Damaged stream asset ${record.file}`);
    return bytes;
  } catch(error) {
    // A body reader can replace the signal's TimeoutError with a generic
    // AbortError. Preserve the reason so timeouts are reported and retried;
    // only an intentional stale-tile cancellation should be ignored.
    throw controller.signal.aborted ? controller.signal.reason : error;
  } finally {
    clearTimeout(timer);signal?.removeEventListener('abort',abort);
    await reader?.cancel().catch(()=>{});
  }
}

export async function loadStreamedSite(manifest,directory,{mobile=false,changed,onProgress=()=>{}}) {
  // Version 2 includes compact Avon's unchanged original baked scenery.
  if(![2,3,STREAM_VERSION].includes(manifest.version)) throw new Error('Unsupported streaming map version');
  onProgress(0,'downloading the landscape');
  const bytes=await download(directory,manifest.base,{onProgress:p=>onProgress(p*0.7,`downloading the landscape · ${Math.round(p*100)}%`)});
  onProgress(0.7,'unpacking the landscape');
  const base=await decode(bytes,manifest.base.rawBytes,{onProgress:p=>onProgress(0.7+p*0.2,'unpacking the landscape')});
  onProgress(1,'setting the diorama');
  const info=base.info;
  const sharedGeometries={};
  base.group.getObjectByName('stream-tree-library')?.traverse(o=>{
    if(o.geometry)sharedGeometries[o.geometry.uuid]=o.geometry;
  });
  const sharedGeometrySet=new Set(Object.values(sharedGeometries));
  // Navigation metadata can outlive a scene (for example while rebuilding).
  // Keep it independent of the shared geometry buffer.
  info.ground.heights=info.ground.heights.slice();
  if(info.ground.xs) info.ground.xs=info.ground.xs.slice();
  if(info.ground.zs) info.ground.zs=info.ground.zs.slice();
  info.lampPoolHeights=info.lampPoolHeights.slice();
  const street={...info,group:base.group,lamps:info.lamps.map(p=>new THREE.Vector3().fromArray(p)),
    surfaces:{grade:groundSampler(info)},smokes:[],prof:[]};
  const coarse=base.group.getObjectByName('stream-coarse');
  const coarseById=new Map(coarse.children.map(group=>[group.name,group]));
  const tiles=manifest.tiles.map(t=>{
    const box=new THREE.Box3(new THREE.Vector3().fromArray(t.bounds[0]),new THREE.Vector3().fromArray(t.bounds[1]));
    // Include nearby offscreen shadow casters in every frustum test.
    return {...t,box,cullBox:box.clone().expandByScalar(40),center:box.getCenter(new THREE.Vector3()),
      extent:box.getSize(new THREE.Vector3()).multiplyScalar(.5),weight:t.area?(t.area[2]/100)**2:1};
  });
  const byId=new Map(tiles.map(t=>[t.id,t]));
  const regions=manifest.regions||[],regionBySector=new Map(),loadedRegions=new Set();
  for(const region of regions)for(const id of region.sectors)regionBySector.set(id,region);
  const resident=new Map(),cache=new Map(),failures=new Map();
  const budgetBytes=(mobile?40:200)*MiB,cacheBudgetBytes=(mobile?4:8)*MiB,maxTiles=mobile?6:24,reach=mobile?1:1.6;
  // Fetches overlap to hide network latency; their inflated size is capped so
  // staging memory cannot accumulate while the user pans.
  const maxRequests=mobile?2:5,stagingBudgetBytes=(mobile?16:48)*MiB;
  const inflight=new Map(),staged=new Map();
  let desired=[],visibleSectors=[],disposed=false,detailEnabled=true,cacheBytes=0,loads=0,evictions=0,downloadBytes=manifest.base.bytes,cacheHits=0;
  let desiredRegions=[],preparing=false,selectionDirty=true;
  let retryTimer,revealTimer,waitingSince=0,wave=FIRST_WAVE;
  const stagingBytes=()=>[...inflight.values()].reduce((n,r)=>n+r.record.rawBytes,0);
  const residentBytes=()=>[...resident.keys()].reduce((n,id)=>n+byId.get(id).memoryBytes,0);
  function refreshed() {
    selectionDirty=true; // residency affects detail thresholds and priority
    street.smokes=[...resident.values()].flatMap(t=>t.smokes);
    changed();
  }
  function evict(id) {
    const tile=resident.get(id); if(!tile)return;
    resident.delete(id);disposeStreamScene(tile.group,sharedGeometrySet);
    const fallback=coarseById.get(id);if(fallback)fallback.visible=visibleSectors.includes(id);
    evictions++;
  }
  function remember(id,bytes) {
    if(bytes.length>cacheBudgetBytes)return;
    if(cache.has(id)){cacheBytes-=cache.get(id).length;cache.delete(id);}
    cache.set(id,bytes);cacheBytes+=bytes.length;
    while(cacheBytes>cacheBudgetBytes){const oldest=cache.keys().next().value;cacheBytes-=cache.get(oldest).length;cache.delete(oldest);}
  }
  const attemptsLeft=id=>(failures.get(id)?.attempts||0)<3;
  const retryable=id=>!failures.has(id)||(attemptsLeft(id) && failures.get(id).retryAt<=Date.now());
  const missing=()=>desired.filter(id=>!resident.has(id)&&!staged.has(id));
  // Sectors still on their way; ones waiting to retry do not hold up the rest.
  const outstanding=()=>detailEnabled?missing().filter(id=>!failures.has(id)).length:0;
  function next() {
    const region=desiredRegions.find(r=>!loadedRegions.has(r.id)&&!inflight.has(`region:${r.id}`)&&retryable(`region:${r.id}`));
    if(region)return {id:`region:${region.id}`,record:region,region:true};
    const id=missing().find(id=>!inflight.has(id)&&retryable(id));
    return id&&{id,record:byId.get(id),region:false};
  }
  function pump() {
    while(!disposed && !document.hidden && inflight.size<maxRequests) {
      const request=next();
      if(!request || inflight.size&&stagingBytes()+request.record.rawBytes>stagingBudgetBytes)return;
      request.controller=new AbortController();
      inflight.set(request.id,request);
      fetchScenery(request);
    }
  }
  async function fetchScenery(request) {
    const {id,record,region}=request,{signal}=request.controller;
    let tile;
    try {
      let bytes=region?null:cache.get(id);
      if(bytes){cacheHits++;remember(id,bytes);}
      else {bytes=await download(directory,record,{signal});downloadBytes+=bytes.length;if(!region)remember(id,bytes);}
      signal.throwIfAborted();
      // The worker takes ownership. Only retain an additional compressed
      // copy when this tile fits the small revisit cache.
      tile=await decode(cache.has(id)?bytes.slice():bytes,record.rawBytes,{signal},sharedGeometries);
      signal.throwIfAborted();
      if(disposed)return;
      failures.delete(id);
      if(region) {
        if(!desiredRegions.includes(record))return;
        for(const sector of tile.group.children) {
          coarseById.set(sector.name,sector);
          sector.visible=visibleSectors.includes(sector.name)&&!resident.has(sector.name);
        }
        coarse.add(tile.group);loadedRegions.add(record.id);tile=null;
        refreshed();
      } else {
        if(!desired.includes(id))return;
        if(!staged.size)waitingSince=performance.now();
        staged.set(id,tile);tile=null;
      }
    } catch(error) {
      if(error.name!=='AbortError'&&!disposed){
        const attempts=(failures.get(id)?.attempts||0)+1;
        const message=error.message||'Could not decode scene textures';
        failures.set(id,{attempts,retryAt:Date.now()+attempts*3000,message});
        console.warn(`Streaming ${id}: ${message}; retrying scenery.`);
        clearTimeout(retryTimer);retryTimer=setTimeout(()=>{changed();pump();},attempts*3000+50);
      }
    } finally {
      if(tile)disposeStreamScene(tile.group,sharedGeometrySet);
      inflight.delete(id);
      if(!disposed){scheduleReveal();pump();}
    }
  }
  const due=()=>revealDue({staged:staged.size,outstanding:outstanding(),waited:performance.now()-waitingSince,wave});
  // The view may be asleep when a sector completes; wake it for the frame that
  // shows it.
  function scheduleReveal() {
    clearTimeout(revealTimer);
    if(!staged.size||preparing)return; // the loading panel shows its sectors itself
    if(due())changed();
    else revealTimer=setTimeout(()=>{if(!disposed)changed();},Math.max(0,waitingSince+wave-performance.now())+5);
  }
  function show(id) {
    const tile=staged.get(id);staged.delete(id);
    street.group.add(tile.group);resident.set(id,tile);loads++;
    const fallback=coarseById.get(id);if(fallback)fallback.visible=false;
  }
  function reveal() {
    if(!staged.size)return;
    wave=outstanding()?Math.min(LONGEST_WAVE,wave*2):FIRST_WAVE;
    for(const id of [...staged.keys()])show(id);
    clearTimeout(revealTimer);
    refreshed();
  }
  // A moving view takes one finished sector per frame.
  function revealNext() {
    if(preparing||!staged.size)return;
    show(staged.keys().next().value);
    refreshed();
  }
  function discard(id) {
    disposeStreamScene(staged.get(id).group,sharedGeometrySet);staged.delete(id);
  }
  const frustum=new THREE.Frustum(),projection=new THREE.Matrix4(),point=new THREE.Vector3();
  const lastView=new THREE.Matrix4(),lastProjection=new THREE.Matrix4(),lastFocus=new THREE.Vector3();
  const streaming={
    // Wait for the opening camera's landscape and, for a few seconds, its
    // detail: the panel should lift on a finished picture. Regions stay resident once
    // visited, so revisiting or zooming out cannot evict a landmark's silhouette.
    // Their combined memory is bounded by the former always-resident base.
    async prepare(camera,focus,onProgress=()=>{}) {
      preparing=true; // the panel hides arrivals: show them together at the end
      try {
        streaming.update(camera,focus);
        const total=desiredRegions.reduce((n,r)=>n+r.bytes,0);
        while(desiredRegions.some(r=>!loadedRegions.has(r.id))) {
          if(disposed)throw new DOMException('Scene disposed','AbortError');
          const failed=desiredRegions.map(r=>failures.get(`region:${r.id}`)).find(Boolean);
          if(failed)throw new Error(failed.message);
          onProgress(total?desiredRegions.reduce((n,r)=>n+(loadedRegions.has(r.id)?r.bytes:0),0)/total*.5:.5);
          pump(); // resume a background-tab startup when it becomes visible
          await new Promise(resolve=>setTimeout(resolve,25));
        }
        const landscape=performance.now();
        while(!disposed&&outstanding()&&performance.now()-landscape<OPENING_DETAIL_MS) {
          onProgress(.5+.5*(1-outstanding()/Math.max(1,desired.length)));
          pump();
          await new Promise(resolve=>setTimeout(resolve,25));
        }
        if(disposed)throw new DOMException('Scene disposed','AbortError');
        reveal();
        onProgress(1);
      } finally {preparing=false;}
    },
    // True when loaded sectors should join the scene. The viewer then keeps its
    // current picture, calls reveal() and dissolves to the next one.
    get revealReady() {return !preparing && due();},
    reveal,revealNext,
    setDetailEnabled(enabled) { detailEnabled=!!enabled; selectionDirty=true; changed(); },
    update(camera,focus) {
      if(disposed)return;
      camera.updateMatrixWorld();
      // Smoke, grain and lighting keep rendering while the view is stationary.
      // Still resume pending downloads after preparation or a hidden tab.
      if(!selectionDirty && lastView.equals(camera.matrixWorldInverse)
        && lastProjection.equals(camera.projectionMatrix) && lastFocus.equals(focus)) {
        pump();
        return;
      }
      selectionDirty=false;
      lastView.copy(camera.matrixWorldInverse);
      lastProjection.copy(camera.projectionMatrix);
      lastFocus.copy(focus);
      const distance=camera.position.distanceTo(focus);
      const focusTileId=`${Math.floor(focus.x/100)}_${Math.floor(focus.z/100)}`;
      // Split tiles name their nominal square; older manifests only have 100 m ids.
      const focused=t=>t.area ? focus.x>=t.area[0] && focus.x<t.area[0]+t.area[2] && focus.z>=t.area[1] && focus.z<t.area[1]+t.area[2] : t.id===focusTileId;
      frustum.setFromProjectionMatrix(projection.multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse));
      visibleSectors=[];
      let visibilityChanged=false;
      const candidates=[];
      const view=camera.matrixWorldInverse.elements;
      for(const t of tiles) {
        const inView=frustum.intersectsBox(t.cullBox);
        const fallback=coarseById.get(t.id);
        if(fallback) {
          const visible=inView && !resident.has(t.id);
          if(fallback.visible!==visible)visibilityChanged=true;
          fallback.visible=visible;
        }
        if(!inView)continue;
        visibleSectors.push(t.id);
        t.box.clampPoint(focus,point);
        const near=Math.hypot(point.x-focus.x,point.z-focus.z);
        const {center,extent}=t;
        const centerDistance=Math.hypot(center.x-focus.x,center.z-focus.z);
        point.copy(center).applyMatrix4(camera.matrixWorldInverse);
        const depthRadius=Math.abs(view[2])*extent.x+Math.abs(view[6])*extent.y+Math.abs(view[10])*extent.z;
        const visible=detailEnabled && detailVisible({
          cameraDepth:-point.z,depthRadius,projectionScale:camera.projectionMatrix.elements[5],
          focusDistance:near,viewDistance:distance,resident:resident.has(t.id),reach,
        });
        candidates.push({id:t.id,memoryBytes:t.memoryBytes,weight:t.weight,visible,distance:near,
          centerDistance,focused:focused(t),resident:resident.has(t.id)});
      }
      desired=selectDetailTiles(candidates,{budgetBytes,maxTiles});
      desiredRegions=[...new Set(candidates.sort((a,b)=>a.distance-b.distance)
        .map(t=>regionBySector.get(t.id)).filter(Boolean))];
      for(const request of inflight.values())
        if(!(request.region?desiredRegions.includes(request.record):desired.includes(request.id)))request.controller.abort();
      for(const id of staged.keys())if(!desired.includes(id))discard(id);
      let removed=false;
      for(const id of resident.keys())if(!desired.includes(id)){evict(id);removed=true;}
      if(removed)refreshed();else if(visibilityChanged)changed();
      scheduleReveal();pump();
    },
    get stats() {return {
      detailEnabled,totalTiles:tiles.length,visibleSectors:[...visibleSectors],resident:[...resident.keys()],desired:[...desired],loading:inflight.keys().next().value??null,staged:[...staged.keys()],
      baseBytes:manifest.base.memoryBytes+regions.filter(r=>loadedRegions.has(r.id)).reduce((n,r)=>n+r.memoryBytes,0),residentBytes:residentBytes(),residentWeight:[...resident.keys()].reduce((n,id)=>{const area=byId.get(id).area;return n+(area?(area[2]/100)**2:1);},0),maxTiles,budgetBytes,cacheBytes,cacheBudgetBytes,
      loadedRegions:[...loadedRegions],desiredRegions:desiredRegions.map(r=>r.id),totalRegions:regions.length,
      sharedTreeGeometries:sharedGeometrySet.size,
      stagingRawBytes:stagingBytes(),stagingBudgetBytes,maxRequests,downloadBytes,loads,evictions,cacheHits,
      failures:[...failures].map(([id,f])=>({id,...f})),
    };},
    dispose() {
      disposed=true;for(const r of inflight.values())r.controller.abort();clearTimeout(retryTimer);clearTimeout(revealTimer);
      for(const id of [...staged.keys()])discard(id);
      for(const id of resident.keys())evict(id);
      cache.clear();cacheBytes=0;street.smokes=[];
      disposeStreamScene(street.group);
    },
  };
  return {street,streaming};
}
