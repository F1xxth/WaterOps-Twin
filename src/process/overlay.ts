import * as T from 'three'
import type {Manifest,Pose,Sensor,V3} from '../schema'
import type {SimulationSnapshot} from '../simulation/types'
import {colorByKind,presentSimulation,pathsFor,speedFor,colorFor,emphasisFor,TOUR_FLOW,facilityAnchors,clamp01,ROUTES} from './state'
import type {ProcessMode,ProcessPresentation,VisualLabel,RouteSpec,FocusKey} from './state'

type Anchor={position:V3;assetId:string}
type VisualPath={spec:RouteSpec;pts:Float32Array;length:number;steps:number;clock:number;speed:number;color:T.Color;arrowCount:number;emphasis:number}
type LabelDOM={spec:VisualLabel;root:HTMLDivElement;title:HTMLElement;value:HTMLElement;hint:HTMLElement;bar:HTMLSpanElement;anchor:Anchor;ring:T.Mesh;scan:T.Mesh;ringMat:T.MeshBasicMaterial;scanMat:T.MeshBasicMaterial}
const MAX_ARROWS=120, MAX_RAIN=220
const opacityColor={warning:'#f3b66a',active:'#9de0e9',quiet:'#bed4de',ok:'#91e1d4'}
const v=(p:V3)=>new T.Vector3(...p)
const alpha=(c:string,opacity:number)=>new T.MeshBasicMaterial({color:c,transparent:true,opacity,depthTest:false,depthWrite:false,toneMapped:false,side:T.DoubleSide})
const q=new T.Quaternion(),up=new T.Vector3(0,1,0),dir=new T.Vector3(),pos=new T.Vector3(),scale=new T.Vector3(),mat=new T.Matrix4()

function path(spec:RouteSpec,from:V3,to:V3):VisualPath{
  // Elevated diagram lines only, not buried pipe geometry. Exact endpoints are source facility anchors.
  const a=v(from),b=v(to);a.y=5.4;b.y=5.4
  const d=b.clone().sub(a),len=d.length(),normal=new T.Vector3(-d.z,0,d.x).normalize()
  const mid=a.clone().lerp(b,.5).addScaledVector(normal,spec.bend??0)
  const curve=new T.QuadraticBezierCurve3(a,mid,b)
  const count=Math.max(4,Math.ceil(curve.getLength()/.92)),pts=new Float32Array((count+1)*3)
  for(let i=0;i<=count;i++){const p=curve.getPointAt(i/count);p.y=5.4;pts.set(p.toArray(),i*3)}
  return {spec,pts,length:curve.getLength(),steps:count,clock:0,speed:1,emphasis:1,color:new T.Color(colorByKind[spec.kind]),arrowCount:Math.min(4,Math.max(1,Math.ceil(len/19)))}
}
function ribbonGeometry(paths:VisualPath[],width:number){
 const vertices:number[]=[],colors:number[]=[]
 for(const p of paths){
   for(let i=0;i<p.steps;i++){
     if(p.spec.kind!=='water'&&i%3===2)continue
     const a=i*3,b=(i+1)*3,dx=p.pts[b]-p.pts[a],dz=p.pts[b+2]-p.pts[a+2],l=Math.hypot(dx,dz)||1,ox=-dz/l*width,oz=dx/l*width
     const ay=p.pts[a+1],by=p.pts[b+1],ax=p.pts[a],az=p.pts[a+2],bx=p.pts[b],bz=p.pts[b+2]
     vertices.push(ax+ox,ay,az+oz,ax-ox,ay,az-oz,bx+ox,by,bz+oz,bx+ox,by,bz+oz,ax-ox,ay,az-oz,bx-ox,by,bz-oz)
     for(let t=0;t<6;t++)colors.push(p.color.r,p.color.g,p.color.b,p.emphasis)
   }
 }
 const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(vertices,3));g.setAttribute('color',new T.Float32BufferAttribute(colors,4));return g
}
const routeMat=(opacity:number)=>new T.MeshBasicMaterial({vertexColors:true,transparent:true,opacity,depthTest:false,depthWrite:false,side:T.DoubleSide,toneMapped:false})
const idx=(i:number,n:number)=>i-Math.floor(i/n)*n

/** Only supplied, finite model anchors are usable. An unknown label is omitted instead of invented. */
export class ProcessOverlay{
 readonly group=new T.Group()
 private anno:HTMLDivElement
 private anchors=new Map<string,Anchor>()
 private allPaths:VisualPath[]=[]
 private paths:VisualPath[]=[]
 private mode:ProcessMode='hidden'
 private enabled=true
 private chapter=0
 private snapshotData:SimulationSnapshot|null=null
 private current:ProcessPresentation=presentSimulation(null)
 private routeKey=''
 private stateKey=''
 private eventAge=30
 private filmPaused=false
 private cut=false
 private glow=new T.Mesh(new T.BufferGeometry(),routeMat(.20))
 private ribbon=new T.Mesh(new T.BufferGeometry(),routeMat(.82))
 private arrowMat=new T.MeshBasicMaterial({vertexColors:false,transparent:true,opacity:.92,depthTest:false,depthWrite:false,toneMapped:false})
 private arrows=new T.InstancedMesh(new T.ConeGeometry(.49,1.55,4),this.arrowMat,MAX_ARROWS)
 private labels=new Map<string,LabelDOM>()
 private ringGeometry=new T.RingGeometry(.90,1,48).rotateX(-Math.PI/2)
 private outlines=new Map<string,{mesh:T.Mesh;mat:T.MeshBasicMaterial}>()
 private structures=new Map<string,Sensor>()
 private rainGeo=new T.BufferGeometry()
 private rainArray=new Float32Array(MAX_RAIN*6)
 private rainPositions=new Float32Array(MAX_RAIN*3)
 private rain=new T.LineSegments(this.rainGeo,new T.LineBasicMaterial({color:'#cee7f5',transparent:true,opacity:.42,depthTest:false,depthWrite:false,toneMapped:false}))
 private rainCount=0
 private projected=new T.Vector3()
 private width=0
 private height=0
 private visibleLabels:string[]=[]
 constructor(private scene:T.Scene,private host:HTMLElement,manifest:Manifest,sensors:readonly Sensor[],equipment:readonly {id:string;[key:string]:unknown}[]){
   this.group.name='process-visual-overlay';this.group.visible=false
   for(const s of manifest.labels??[]){this.structures.set(s.id,s);this.anchors.set(s.id,{position:s.position,assetId:s.assetId??s.id})}
   for(const s of sensors)this.anchors.set(s.id,{position:s.position,assetId:s.assetId??''})
   for(const e of equipment){const p=e.position;if(Array.isArray(p)&&p.length===3&&p.every(Number.isFinite))this.anchors.set(e.id,{position:[...p] as V3,assetId:String(e.assetId??'')})}
   const a=facilityAnchors(manifest.labels??[])
   for(const r of ROUTES){const from=a.get(r.from),to=a.get(r.to);if(from&&to)this.allPaths.push(path(r,from,to))}
   this.annotateSetup()
   this.glow.frustumCulled=this.ribbon.frustumCulled=this.arrows.frustumCulled=false
   this.glow.renderOrder=20;this.ribbon.renderOrder=21;this.arrows.renderOrder=22;this.arrows.count=0;this.arrows.instanceMatrix.setUsage(T.DynamicDrawUsage)
   this.group.add(this.glow,this.ribbon,this.arrows)
   // Small bounded field above the real inlet/equalization area only (a visual rain cue, not hydrology).
   const rnd=(i:number)=>{const n=Math.sin((i+1)*127.1)*43758.5453;return n-Math.floor(n)}
   for(let i=0;i<MAX_RAIN;i++){const j=i*3;this.rainPositions[j]=7+rnd(j)*77;this.rainPositions[j+1]=4+rnd(j+1)*42;this.rainPositions[j+2]=-136+rnd(j+2)*78}
   this.rainGeo.setAttribute('position',new T.BufferAttribute(this.rainArray,3).setUsage(T.DynamicDrawUsage));this.rainGeo.setDrawRange(0,0)
   this.rain.frustumCulled=false;this.rain.visible=false;this.rain.renderOrder=19;this.group.add(this.rain)
   this.scene.add(this.group)
   this.anno=document.createElement('div');this.anno.className='process-world-annotations';this.anno.setAttribute('aria-hidden','true');this.anno.hidden=true;this.host.append(this.anno)
 }
 private annotateSetup(){
  // Exact source dimensions, drawn above the real basin as schematic outline, not added structure.
  for(const id of ['05A','05B','03A','03B']){
   const s=this.structures.get(id),d=s?.dimensions;if(!s||!Array.isArray(d)||d.length<2||!d.every(Number.isFinite))continue
   const w=Number(d[0]),h=Number(d[1]),x=s.position[0],z=s.position[2],y=id.startsWith('05')?3.05:1.05
   const shape:number[]=[]
   if(id.startsWith('05')){
    const radius=h/2+.12,dx=w/2-radius
    for(let j=0;j<=24;j++){const a=-Math.PI/2+j*Math.PI/24;shape.push(x+dx+Math.cos(a)*radius,y,z+Math.sin(a)*radius)}
    for(let j=0;j<=24;j++){const a=Math.PI/2+j*Math.PI/24;shape.push(x-dx+Math.cos(a)*radius,y,z+Math.sin(a)*radius)}
   }else shape.push(x-w/2,y,z-h/2,x+w/2,y,z-h/2,x+w/2,y,z+h/2,x-w/2,y,z+h/2)
   const pts=new Float32Array(shape),p:VisualPath={spec:{id,from:id,to:id,kind:'water',sample:'aux',chapters:[]},pts:new Float32Array([...pts,...pts.slice(0,3)]),length:0,steps:pts.length/3,clock:0,speed:0,emphasis:1,color:new T.Color('#ffffff'),arrowCount:0}
   const geom=ribbonGeometry([p],.17),m=alpha('#91e1d4',.65),mesh=new T.Mesh(geom,m);mesh.visible=false;mesh.renderOrder=24;mesh.frustumCulled=false;this.group.add(mesh);this.outlines.set(id,{mesh,mat:m})
  }
 }
 setMode(mode:ProcessMode,enabled=true){if(this.mode===mode&&this.enabled===enabled)return;this.mode=mode;this.enabled=enabled;this.routeKey='';this.stateKey='';this.eventAge=10;this.refresh()}
 setSimulation(s:SimulationSnapshot){const p=presentSimulation(s),key=[p.scenario,p.context,p.phase,p.eventAt].join('|')
  if(key!==this.stateKey){this.eventAge=0;this.stateKey=key}
  this.snapshotData=s;this.current=p;if(this.mode==='operate')this.refresh()
 }
 setCut(cut:boolean){if(this.cut===cut)return;this.cut=cut;this.refresh()}
 setFilm(chapter:number,paused:boolean){this.filmPaused=paused;if(this.chapter===chapter)return;this.chapter=chapter;this.routeKey='';if(this.mode==='tour'){this.eventAge=0;this.refresh()}}
 private buildLabel(spec:VisualLabel,anchor:Anchor):LabelDOM{
   const root=document.createElement('div');root.className='process-anchor';root.dataset.processLabel=spec.id
   const title=document.createElement('strong'),value=document.createElement('b'),hint=document.createElement('small'),meter=document.createElement('i'),bar=document.createElement('span')
   title.className='process-anchor-title';value.className='process-anchor-value';hint.className='process-anchor-hint';meter.className='process-anchor-meter';meter.append(bar);root.append(title,value,hint,meter);this.anno.append(root)
   const ringMat=alpha('#fff',.72),scanMat=alpha('#fff',.7),ring=new T.Mesh(this.ringGeometry,ringMat),scan=new T.Mesh(this.ringGeometry,scanMat)
   ring.position.copy(v(anchor.position));ring.position.y+=.12;scan.position.copy(ring.position);scan.position.y+=.05
   ring.renderOrder=25;scan.renderOrder=26;ring.scale.setScalar(2.1);scan.scale.setScalar(2.5);this.group.add(ring,scan)
   return {spec,root,title,value,hint,bar,anchor,ring,scan,ringMat,scanMat}
 }
 private refresh(){
  const on=this.mode!=='hidden'&&this.enabled&&!this.cut
  this.group.visible=on;this.anno.hidden=!on
  if(!on){for(const l of this.labels.values())l.root.hidden=true;return}
  const wanted=pathsFor(this.mode,this.current,this.chapter),wantedSet=new Set(wanted.map(r=>r.id))
  this.paths=this.allPaths.filter(p=>wantedSet.has(p.spec.id))
  // Update only when path topology or discrete color changes. Speeds use latest modeled flows separately.
  const parts=this.paths.map(p=>{const c=colorFor(p.spec,this.snapshotData,this.mode,this.current);p.color.set(c);p.speed=speedFor(p.spec,this.snapshotData,this.mode);p.emphasis=emphasisFor(p.spec,this.current,this.mode,this.snapshotData);return p.spec.id+':'+c+':'+p.emphasis})
  const key=this.mode+'|'+parts.join('|')
  if(this.routeKey!==key){this.routeKey=key;this.glow.geometry.dispose();this.ribbon.geometry.dispose();this.glow.geometry=ribbonGeometry(this.paths,this.mode==='tour'?.24:.30);this.ribbon.geometry=ribbonGeometry(this.paths,this.mode==='tour'?.09:.12)}
  const tour=TOUR_FLOW[this.chapter]
  const specs:VisualLabel[]=this.mode==='tour'?(tour?.anchors??[]).map(id=>({id:'tour-'+id,anchorId:id,title:(this.structures.get(id)?.name??id)+' · '+id,value:'',hint:'工艺节点 · 路径示意',level:'quiet' as const,ring:true})):this.current.labels
  const ids=new Set(specs.map(x=>x.id))
  for(const [id,l] of this.labels)if(!ids.has(id)){l.root.remove();this.group.remove(l.ring,l.scan);l.ringMat.dispose();l.scanMat.dispose();this.labels.delete(id)}
  for(const s of specs){
   const anchor=this.anchors.get(s.anchorId);if(!anchor)continue
   let label=this.labels.get(s.id);if(!label){label=this.buildLabel(s,anchor);this.labels.set(s.id,label)}
   label.spec=s;label.title.textContent=s.title;label.value.textContent=s.value;label.hint.textContent=s.hint;label.root.dataset.level=s.level;label.root.dataset.anchorId=s.anchorId;label.root.dataset.value=s.value;label.root.dataset.gauge=s.gauge==null?'':s.gauge.toFixed(4)
   label.bar.parentElement!.hidden=s.gauge==null;if(s.gauge!=null)label.bar.style.width=(clamp01(s.gauge)*100).toFixed(1)+'%'
   label.ringMat.color.set(opacityColor[s.level]);label.scanMat.color.set(opacityColor[s.level]);label.ring.visible=!!s.ring;label.scan.visible=!!s.ring&&(s.level==='warning'||s.level==='active')
  }
  for(const [id,o] of this.outlines){
   const aeration=this.mode==='operate'&&this.current.context==='aeration-fault'&&id.startsWith('05')
   const storm=this.mode==='operate'&&this.current.context==='storm'&&id.startsWith('03')
   o.mesh.visible=aeration||storm
   if(aeration){const s=this.snapshotData?.summary,air=id==='05A'?s?.aerationA:s?.aerationB,DO=id==='05A'?s?.doA:s?.doB;o.mat.color.set((air??1)<.05||(DO??2)<1.5?'#f3b66a':'#91e1d4')}
   else if(storm)o.mat.color.set((this.snapshotData?.summary.eqLevel??95.5)>=101.1?'#f3b66a':'#8ddbf0')
  }
  this.rain.visible=this.mode==='operate'&&this.snapshotData?.scenario==='storm'
 }
 private sample(p:VisualPath,u:number){const t=clamp01(u)*p.steps,i=Math.min(p.steps-1,Math.floor(t)),k=t-i,a=i*3,b=a+3
  pos.set(T.MathUtils.lerp(p.pts[a],p.pts[b],k),p.pts[a+1]+.20,T.MathUtils.lerp(p.pts[a+2],p.pts[b+2],k));dir.set(p.pts[b]-p.pts[a],0,p.pts[b+2]-p.pts[a+2]).normalize()
 }
 update(dt:number,camera:T.PerspectiveCamera){
  if(!this.group.visible)return
  const running=this.mode==='tour'?!this.filmPaused:!this.snapshotData?.paused
  const visualDT=running?Math.max(0,Math.min(.1,dt)):0
  this.eventAge+=Math.max(0,Math.min(.1,dt))
  let count=0
  for(const p of this.paths){
   p.clock=(p.clock+visualDT*.062*p.speed*(28/Math.max(10,p.length)))%1
   if(p.speed<.035)continue
   const arrows=p.emphasis<.5?Math.max(1,Math.floor(p.arrowCount/2)):p.arrowCount;
   for(let j=0;j<arrows&&count<MAX_ARROWS;j++){const f=idx(p.clock+j/arrows,1);this.sample(p,f);q.setFromUnitVectors(up,dir);scale.setScalar((p.spec.kind==='water'?1.02:.82)*T.MathUtils.clamp(pos.distanceTo(camera.position)/58,.47,1)*(.55+.45*p.emphasis));mat.compose(pos,q,scale);this.arrows.setMatrixAt(count,mat);this.arrows.setColorAt(count,p.color);count++}
  }
  this.arrows.count=count;this.arrows.instanceMatrix.needsUpdate=true;if(this.arrows.instanceColor)this.arrows.instanceColor.needsUpdate=true
  // Local, calm concentric scan around true anchors. Warning persists as a fixed ring, not flashing whole plant.
  for(const l of this.labels.values()){
    const active=l.spec.level==='warning'||(this.mode==='operate'&&this.eventAge<3&&l.spec.ring)
    const age=this.eventAge<3?this.eventAge/3:(this.eventAge%4.8)/4.8
    l.scan.visible=!!l.spec.ring&&!!active
    l.scan.scale.setScalar(2.4+age*7)
    l.scanMat.opacity=(1-age)*.62;l.ringMat.opacity=l.spec.level==='warning'?.9:.55
  }
  if(this.rain.visible){
    const q=this.snapshotData?.summary.inflow??416;this.rainCount=Math.round(80+clamp01((q-416)/417)*140)
    for(let i=0;i<this.rainCount;i++){const j=i*3,k=i*6,py=this.rainPositions[j+1]=4+idx(this.rainPositions[j+1]-4-visualDT*(24+q/70),42);const x=this.rainPositions[j],z=this.rainPositions[j+2]
      this.rainArray.set([x,py,z,x-.15,py+2.0,z+.26],k)
    }this.rainGeo.setDrawRange(0,this.rainCount*2);this.rainGeo.attributes.position.needsUpdate=true
  }else this.rainCount=0
  this.projectLabels(camera)
 }
 private projectLabels(camera:T.PerspectiveCamera){
   this.width=this.host.clientWidth;this.height=this.host.clientHeight;if(!this.width||!this.height)return
   camera.updateMatrixWorld();const small=this.width<620,w=small?108:150,h=small?53:63
   const placed:Array<{x:number;y:number}>=[]
   const order=[...this.labels.values()].sort((a,b)=>Number(b.spec.level==='warning')-Number(a.spec.level==='warning'))
   this.visibleLabels=[]
   for(const l of order){
    const a=l.anchor.position;this.projected.set(a[0],a[1]+1.6,a[2]).project(camera)
    const ok=this.projected.z>-1&&this.projected.z<1&&Math.abs(this.projected.x)<1.06&&Math.abs(this.projected.y)<1.06
    if(!ok){l.root.hidden=true;continue}
    const px=(this.projected.x*.5+.5)*this.width,py=(-this.projected.y*.5+.5)*this.height
    const x0=Math.max(7,Math.min(this.width-w-7,px-w/2))
    let y0=Math.max(85,Math.min(this.height-h-99,py-h-13))
    for(const n of placed)if(Math.abs(x0-n.x)<w*.92&&Math.abs(y0-n.y)<h+5)y0=n.y+h+7
    if(y0+h>this.height-85){l.root.hidden=true;continue}
    placed.push({x:x0,y:y0});l.root.hidden=false;l.root.style.transform='translate('+Math.round(x0)+'px,'+Math.round(y0)+'px)';this.visibleLabels.push(l.spec.id)
   }
 }
 needsFrame(){return this.group.visible&&(this.mode==='tour'?!this.filmPaused:!this.snapshotData?.paused||this.eventAge<3)}
 snapshot(){return {enabled:this.enabled,visible:this.group.visible,mode:this.mode,chapter:this.chapter,scenario:this.current.scenario,context:this.current.context,phase:this.current.phase,recovery:this.current.recovery,routeIds:this.group.visible?this.paths.map(p=>p.spec.id):[],routes:this.group.visible?this.paths.map(p=>({id:p.spec.id,from:p.spec.from,to:p.spec.to,kind:p.spec.kind,sample:p.spec.sample,speed:p.speed,emphasis:p.emphasis,color:'#'+p.color.getHexString()})):[],activeLabels:this.group.visible?[...this.labels.values()].map(l=>({...l.spec,position:[...l.anchor.position],assetId:l.anchor.assetId})):[],visibleLabels:this.visibleLabels.slice(),arrowCount:this.group.visible?this.arrows.count:0,rainCount:this.group.visible?this.rainCount:0,eventAge:this.eventAge,schematic:true}}
 dispose(){this.anno.remove();this.scene.remove(this.group);this.glow.geometry.dispose();this.ribbon.geometry.dispose();this.glow.material.dispose();this.ribbon.material.dispose();this.arrows.geometry.dispose();this.arrowMat.dispose();this.rainGeo.dispose();this.rain.material.dispose();this.ringGeometry.dispose();for(const l of this.labels.values()){l.ringMat.dispose();l.scanMat.dispose()}this.labels.clear();for(const o of this.outlines.values()){o.mesh.geometry.dispose();o.mat.dispose()}this.outlines.clear()}
}
// Safe, short oblique shots based on the actual CAD layout; no movement below roof elevation.
export const EVENT_VIEWS:Record<FocusKey,{wide:Pose;close:Pose}>={
 storm:{wide:{position:[100,76,-32],target:[34,3,-108],fov:39},close:{position:[70,54,-55],target:[37,2,-103],fov:42}},
 'aeration-fault':{wide:{position:[188,76,-38],target:[115,3,-111],fov:42},close:{position:[166,61,-62],target:[115,2.5,-111],fov:43}},
 'cod-shock':{wide:{position:[165,83,-1],target:[96,3,-82],fov:42},close:{position:[77,53,-59],target:[36,2,-104],fov:41}},
 inlet:{wide:{position:[82,63,-47],target:[25,2,-106],fov:45},close:{position:[48,27,-81],target:[25,2,-105],fov:43}},
 eq:{wide:{position:[86,56,-54],target:[40,1.5,-108],fov:43},close:{position:[62,31,-80],target:[41,1.3,-108],fov:40}},
 biology:{wide:{position:[183,68,-42],target:[105,2.5,-109],fov:42},close:{position:[155,41,-76],target:[115.5,2.5,-111],fov:42}},
 outlet:{wide:{position:[188,52,22],target:[155,2,-29],fov:42},close:{position:[166,23,0],target:[150,1,-20],fov:40}},
 sludge:{wide:{position:[98,58,12],target:[45,2,-38],fov:42},close:{position:[65,32,-4],target:[47,2,-35],fov:40}},
}

