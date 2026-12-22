// Open-air brick lecture hall on a faceted plan: square tan piers with stone
// caps, low walls and flower boxes between them, a white fluted frieze, and
// wooden theatre seats on concrete tiers that step down to a brick stage.
import * as THREE from 'three';
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js';
import {mat,nightMat} from './kit.js';
import {surfaceMaterial} from './materials.js';
import {assembler} from './assembly.js';

const C={stone:'#d3ccbb',white:'#f2f0e8',shade:'#d5d2c7',floor:'#b5b0a4',tier:'#aaa598',seat:'#6b3a26',iron:'#2b2c2c',green:'#0f5a41',dark:'#3a332c'};

export function buildSmithWilkes(spec,ground={}) {
  const root=new THREE.Group();root.name='smith-wilkes-hall';const k=assembler(root,'smith-wilkes');
  const {hall,stage,clear=3.55,wallH=.98,pit,openings=[]}=spec,brick=surfaceMaterial('brick',spec.brick??'#c9a768');
  const N=hall.length,top=clear,y=(u,v)=>ground.heightAt?.(u,v)??-.05,base=Math.min(...hall.concat(stage).map(p=>y(...p)))-.4;
  const roofPts=spec.roof??hall,flat=(pts,h0,h1,c,name,coarse=true,holes=[])=>{const s=new THREE.Shape(pts.map(([u,v])=>new THREE.Vector2(u,-v)));for(const h of holes)s.holes.push(new THREE.Path(h.map(([u,v])=>new THREE.Vector2(u,-v))));const g=new THREE.ExtrudeGeometry(s,{depth:h1-h0,bevelEnabled:false});g.rotateX(-Math.PI/2);g.translate(0,h0,0);return k.add(g,c,name,coarse);};
  // Tiers are arcs about a point on the stage, clipped to the seating pit.
  const [cu,cv]=pit.centre,rows=pit.rows,step=pit.depth/rows,r0=pit.inner,tread=(pit.outer-r0)/rows,sweep=pit.sweep??1.12;
  const arc=(r,a0=-sweep,a1=sweep,n=24)=>Array.from({length:n+1},(_,i)=>{const a=a0+(a1-a0)*i/n;return [cu+Math.sin(a)*r,cv+Math.cos(a)*r];});
  const bowl=[...arc(pit.outer),[cu+Math.sin(sweep)*2.6,cv+.15],[cu-Math.sin(sweep)*2.6,cv+.15]];
  const slab=hall.map((p,i)=>i===spec.stageEdge||i===(spec.stageEdge+1)%N?[p[0],cv-.2]:p);
  flat(slab,-.18,.02,C.floor,'floor',true,[bowl]);
  for(let i=0;i<N;i++){const a=hall[i],b=hall[(i+1)%N],L=Math.hypot(b[0]-a[0],b[1]-a[1]);const o=k.block(L,.0-base,.5,brick,(a[0]+b[0])/2,base/2,(a[1]+b[1])/2,'foundation',true);o.rotation.y=-Math.atan2(b[1]-a[1],b[0]-a[0]);}
  const seats=[];
  for(let i=0;i<rows;i++) {
    const ra=r0+tread*i,rb=ra+tread,h=-pit.depth+step*i,out=arc(rb),inn=arc(ra),ring=[...out,...inn.reverse()];
    flat(ring,h-.3,h,C.tier,'tier',false);
    const riser=[...arc(rb),...arc(rb+.12).reverse()];flat(riser,h-.1,h+step,C.floor,'tier-riser',false);
    const r=ra+tread*.62,len=2*sweep*r,n=Math.floor(len/.58);
    for(let j=0;j<n;j++) {
      const a=-sweep+.05+(2*sweep-.1)*(j+.5)/n,aisle=Math.abs(Math.abs(a)-.42)*r<.62;if(aisle)continue;
      const parts=[new THREE.BoxGeometry(.48,.05,.42).translate(0,.44,-.04),new THREE.BoxGeometry(.48,.36,.05).rotateX(.14).translate(0,.72,.2),new THREE.BoxGeometry(.05,.62,.4).translate(-.27,.31,.02)];
      for(const g of parts){g.rotateY(a);g.translate(cu+Math.sin(a)*r,h,cv+Math.cos(a)*r);seats.push(g);}
    }
    for(const s of [-1,1]){const a=s*.42;k.block(.9,.16,.3,C.floor,cu+Math.sin(a)*(rb-.18),h+step/2,cv+Math.cos(a)*(rb-.18),'aisle-step').rotation.y=a;}
  }
  k.add(mergeGeometries(seats),nightMat('#6b3a26','#ff9a50',.22),'seats');
  flat([...arc(r0+.05),[cu+Math.sin(sweep)*2.6,cv+.1],[cu-Math.sin(sweep)*2.6,cv+.1]],-pit.depth-.2,-pit.depth,C.tier,'orchestra',true);
  for(const s of [-1,1]) {
    const p=[cu+s*Math.sin(sweep)*2.6,cv+.15],q=[cu+s*Math.sin(sweep)*pit.outer,cv+Math.cos(sweep)*pit.outer];
    k.block(Math.hypot(q[0]-p[0],q[1]-p[1]),pit.depth+.1,.16,C.floor,(p[0]+q[0])/2,-pit.depth/2,(p[1]+q[1])/2,'pit-wall',true).rotation.y=-Math.atan2(q[1]-p[1],q[0]-p[0]);
  }
  // Pipe rail behind the top row.
  const rail=arc(pit.outer+.22,-sweep,sweep,16);for(let i=1;i<rail.length;i++){if(Math.abs(Math.abs(-sweep+2*sweep*(i-.5)/16)-.42)<.08)continue;for(const h of [.95,.5])k.rod([rail[i-1][0],h,rail[i-1][1]],[rail[i][0],h,rail[i][1]],.028,C.iron,'pipe-rail',5);k.rod([rail[i][0],0,rail[i][1]],[rail[i][0],.95,rail[i][1]],.028,C.iron,'pipe-rail',5);}

  // Perimeter piers and the low walls between them.
  const at=(a,b,t)=>[a[0]+(b[0]-a[0])*t,a[1]+(b[1]-a[1])*t],inset=.42;
  const pier=(p,yaw,w,d=.86)=>{const low=Math.min(y(...p),0)-.35,f=k.facing(p[0],0,p[1],Math.sin(yaw),Math.cos(yaw));
    f.block(w,top-.5-low,d,brick,0,(top-.5+low)/2,0,'pier',true);f.block(w+.06,.44,d+.06,C.stone,0,top-.29,0,'pier-capital',true);f.block(w+.16,.1,d+.16,C.stone,0,top-.1,0,'pier-abacus');f.block(w+.1,.06,d+.1,C.stone,0,top-.52,0,'pier-necking');};
  const normal=i=>{const a=hall[i],b=hall[(i+1)%N],L=Math.hypot(b[0]-a[0],b[1]-a[1]);return [(b[1]-a[1])/L,-(b[0]-a[0])/L];};
  const area=hall.reduce((s,p,i)=>{const q=hall[(i+1)%N];return s+p[0]*q[1]-q[0]*p[1];},0),out=area>0?1:-1;
  const flowers=['#d8509a','#f2edf4','#7f56b0','#e8788f'];let bloom=0;
  for(let i=0;i<N;i++) {
    const a=hall[i],b=hall[(i+1)%N],n=normal(i).map(v=>v*out),L=Math.hypot(b[0]-a[0],b[1]-a[1]),yaw=Math.atan2(n[0],n[1]);
    if(spec.stageEdge===i){continue;}
    const bays=Math.max(1,Math.round((L-1)/3.7));
    for(let j=1;j<bays;j++){const p=at(a,b,j/bays);pier([p[0]-n[0]*inset,p[1]-n[1]*inset],yaw,.78);}
    for(let j=0;j<bays;j++) {
      const p=at(a,b,(j+.5)/bays),g=k.facing(p[0]-n[0]*inset,0,p[1]-n[1]*inset,n[0],n[1]),w=L/bays-.78-(bays===1?.4:0);
      if(openings.some(([e,q])=>e===i&&q===j)) {
        // Entrance: a dark green awning hung between two piers.
        const geo=new THREE.BufferGeometry(),h=2.98,P=[[-w/2,h,.1],[w/2,h,.1],[w/2,h-1.05,1.55],[-w/2,h-1.05,1.55],[-w/2,h-1.27,1.55],[w/2,h-1.27,1.55]],T=[[0,3,1],[1,3,2],[3,4,2],[2,4,5]];
        geo.setAttribute('position',new THREE.Float32BufferAttribute(T.flatMap(t=>t.flatMap(q=>P[q])),3));geo.computeVertexNormals();const m=mat(C.green).clone();m.side=THREE.DoubleSide;g.add(geo,m,'awning',true);
        for(const e of [-1,1]){const tri=new THREE.BufferGeometry();tri.setAttribute('position',new THREE.Float32BufferAttribute([e*w/2,h,.1,e*w/2,h-1.05,1.55,e*w/2,h-1.27,1.55,e*w/2,h,.1,e*w/2,h-1.27,1.55,e*w/2,h-1.27,.1],3));tri.computeVertexNormals();g.add(tri,m,'awning');}
        for(let q=0;q<Math.round(w/.3);q++)g.add(new THREE.CircleGeometry(.15,6,Math.PI,Math.PI).translate(-w/2+.15+q*w/Math.round(w/.3),h-1.27,1.56),m,'awning-scallop');
        const u=p[0]+n[0]*1.1,v=p[1]+n[1]*1.1;g.steps(0,w,.45,1.6,.02,Math.min(0,y(u,v)),C.floor,'entrance-step',{base});
      } else {
        const low=Math.min(y(...p),0)-.35;g.block(w+.1,wallH-low,.34,brick,0,(wallH+low)/2,0,'low-wall',true);g.block(w+.1,.13,.52,C.stone,0,wallH+.06,0,'coping',true);
        if((i+j)%2===0){g.block(1.8,.24,.3,C.white,0,wallH-.02,.34,'flower-box');for(let q=0;q<22;q++){const tx=-.85+1.7*((q*.618)%1);g.add(new THREE.SphereGeometry(.105,5,4).translate(tx,wallH+.16+.08*(q%3)-(q%5===0?.3:0),.36+.09*((q%3)-1)+(q%5===0?.12:0)),q%3===0||q%5===0?'#6d9a45':flowers[(q+bloom)%4],'flower-box-bloom');}bloom++;}
      }
    }
  }
  for(let i=0;i<N;i++) { // corner piers turn with the bisector of their two walls
    const m=normal((i+N-1)%N),n=normal(i),d=[(m[0]+n[0])*out,(m[1]+n[1])*out],L=Math.hypot(...d),e=[d[0]/L,d[1]/L];pier([hall[i][0]-e[0]*inset*1.45,hall[i][1]-e[1]*inset*1.45],Math.atan2(e[0],e[1]),.98,.8);
  }
  // Entablature: architrave, fluted frieze with roundels and louvres, cornice.
  const RN=roofPts.length,rArea=roofPts.reduce((s,p,i)=>{const q=roofPts[(i+1)%RN];return s+p[0]*q[1]-q[0]*p[1];},0),ro=rArea>0?1:-1;
  // Mouldings run round the plan as mitred rings, so facets meet cleanly.
  const offset=d=>roofPts.map((p,i)=>{const side=(a,b)=>{const l=Math.hypot(b[0]-a[0],b[1]-a[1]);return [(b[1]-a[1])/l*ro,-(b[0]-a[0])/l*ro];},m=side(roofPts[(i+RN-1)%RN],p),n=side(p,roofPts[(i+1)%RN]),t=d/(1+m[0]*n[0]+m[1]*n[1]);return [p[0]+(m[0]+n[0])*t,p[1]+(m[1]+n[1])*t];}),inner=offset(-.47);
  for(const [out,y0,y1,color,name,coarse] of [[.03,0,1.22,C.white,'entablature',true],[.1,.125,.195,C.shade,'architrave-fillet'],[.11,.27,.37,C.white,'architrave-fillet'],[.27,1.12,1.24,C.white,'cornice-bed',true],[.39,1.24,1.39,C.white,'cornice',true],[.44,1.39,1.465,C.white,'cornice-crown']])flat(offset(out),top+y0,top+y1,color,name,coarse,[inner]);
  for(let i=0;i<RN;i++) {
    const a=roofPts[i],b=roofPts[(i+1)%RN],L=Math.hypot(b[0]-a[0],b[1]-a[1]),n=[(b[1]-a[1])/L*ro,-(b[0]-a[0])/L*ro],c=at(a,b,.5),g=k.facing(c[0],0,c[1],n[0],n[1]);
    const groups=Math.max(1,Math.round(L/2.7)),w=L/groups;
    for(let j=0;j<groups;j++) {
      const x=-L/2+w*(j+.5),vent=L>7&&j===groups>>1;
      if(vent){g.block(1.3,.48,.05,'#6f716c',x,top+.76,.04,'louvre');for(let q=0;q<6;q++)g.block(1.26,.03,.05,C.white,x,top+.56+q*.08,.07,'louvre-blade');for(let q=0;q<9;q++)g.block(.03,.46,.05,C.white,x-.6+q*.15,top+.76,.07,'louvre-blade');}
      else {const flutes=Math.round((w-.9)/.13);for(let q=0;q<flutes;q++)g.block(.055,.56,.045,C.shade,x-(w-.95)/2+(w-.95)*(q+.5)/flutes,top+.76,.035,'frieze-flute');}
      g.add(new THREE.CylinderGeometry(.24,.24,.06,18).rotateX(Math.PI/2).translate(x-w/2+(j?0:.23),top+.76,.05),C.white,'frieze-roundel');g.add(new THREE.TorusGeometry(.17,.025,5,18).translate(x-w/2+(j?0:.23),top+.76,.085),C.shade,'frieze-roundel');
    }
  }
  flat(roofPts,top+1.12,top+1.3,surfaceMaterial('membrane',0x56595c),'roof',true);
  flat(roofPts,top+.42,top+.48,nightMat('#ece8dc','#ffc27a',.42),'ceiling',true);
  const us=roofPts.map(p=>p[0]),vs=roofPts.map(p=>p[1]);
  for(let v=Math.ceil(Math.min(...vs))+2.5;v<Math.max(...vs)-1;v+=3.6){const xs=[];for(let i=0;i<RN;i++){const a=roofPts[i],b=roofPts[(i+1)%RN];if((a[1]>v)!==(b[1]>v))xs.push(a[0]+(b[0]-a[0])*(v-a[1])/(b[1]-a[1]));}xs.sort((a,b)=>a-b);if(xs.length>1){k.block(xs.at(-1)-xs[0]-.4,.36,.34,C.white,(xs[0]+xs.at(-1))/2,top+.28,v,'ceiling-beam');for(const t of [.2,.5,.8]){const u=xs[0]+(xs.at(-1)-xs[0])*t;k.rod([u,top-.35,v],[u,top+.1,v],.015,C.iron,'pendant-stem',4);k.add(new THREE.SphereGeometry(.17,10,7).translate(u,top-.45,v),nightMat('#fff3da','#ffc97d',6),'pendant');}}}

  // Brick stage house on the lower side, with a raised timber platform.
  const [[a0,b0],[a1,b1]]=[[Math.min(...stage.map(p=>p[0])),Math.min(...stage.map(p=>p[1]))],[Math.max(...stage.map(p=>p[0])),Math.max(...stage.map(p=>p[1]))]];
  const sw=a1-a0,sm=(a0+a1)/2;
  k.block(sw,top-base,.36,brick,sm,(top+base)/2,b0+.2,'stage-wall',true);for(const u of [a0+.2,a1-.2])k.block(.36,top-base,b1-b0,brick,u,(top+base)/2,(b0+b1)/2,'stage-wall',true);
  for(const u of [a0+.45,a1-.45])for(const v of [b0+.45,b1-.2])pier([u,v],0,.9,.9);
  k.block(sw-.5,.18,cv-b0-.3,'#8a6440',sm,-pit.depth+.95,(cv+b0)/2,'stage-floor',true);k.block(sw-.5,.95,.14,C.dark,sm,-pit.depth+.45,cv-.12,'stage-front',true);k.block(sw-.6,3.6,.05,nightMat('#c9b48a','#ffb765',.8),sm,1.2,b0+.42,'stage-back');
  k.block(.42,1.15,.4,C.seat,sm+1.9,-pit.depth+1.6,cv-1.1,'lectern');k.soft(1.5,1.05,.7,'#1d1b1a',sm-2.7,-pit.depth+1.55,cv-2.6,'piano');
  const r=k.facing(sm,0,b0+.02,0,-1);r.sash(-3.4,1.1,1.3,1.6,{cols:2,rows:2,frame:C.white,z:.02});r.sash(3.4,1.1,1.3,1.6,{cols:2,rows:2,frame:C.white,z:.02});r.block(1.3,2.4,.1,C.green,0,1.1,.03,'stage-door');r.block(1.6,.16,.2,C.stone,0,2.42,.05,'stage-door-lintel');
  return root;
}
