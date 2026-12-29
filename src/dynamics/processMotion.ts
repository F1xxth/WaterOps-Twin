import * as T from 'three'

type V3=[number,number,number]
type Area={assetId:string;min:V3;max:V3;center:V3}
type FoamKind=0|1|2
type FoamBinding={mesh:T.Mesh;geometry:T.BufferGeometry;base:T.Material;materials:[T.Material,T.Material];originalGroups:{start:number;count:number;materialIndex?:number}[];ranges:{start:number;count:number;materialIndex:number}[];split:boolean;numberA:number;numberB:number}
/**
 * Only the original source model's aeration decoration, not actual water geometry.
 * Source LIVE_FoamCream has exact 05A/05B triangle ranges; JING Microfoam has no IDs,
 * so classify only triangles inside the confirmed source ditch surface footprints.
 * Original index order is retained (asset picking still valid), and the old material/groups
 * restored as soon as both aeration lines recover.
 */
export class AerationSourceFoam {
 private bindings:FoamBinding[]=[];private amounts=[1,1]
 constructor(water:T.Object3D|undefined,areas:Area[]){
  if(!water)return
  const a=areas.find(q=>q.assetId==='05A'),b=areas.find(q=>q.assetId==='05B');if(!a||!b)return
  water.updateMatrixWorld(true)
  water.traverse(obj=>{
   const mesh=obj as T.Mesh;if(!mesh.isMesh||Array.isArray(mesh.material)||!mesh.geometry.index)return
   const base=mesh.material;if(!/^(?:LIVE_FoamCream|JING Microfoam)$/.test(base.name))return
   const g=mesh.geometry,idx=g.index!,pos=g.getAttribute('position');if(!pos||idx.count%3)return
   const types=new Uint8Array(idx.count/3),data=mesh.userData.faceRanges??mesh.parent?.userData.faceRanges
   if(base.name==='LIVE_FoamCream'){
    if(!Array.isArray(data))return
    for(const r of data){if(r[2]!=='05A'&&r[2]!=='05B')continue;const f=Math.max(0,Math.round(r[0])),z=Math.min(types.length,Math.round(r[0]+r[1]));types.fill(r[2]==='05A'?1:2,f,z)}
   }else {
    // The derived JING microfoam is drawn only on authored water plane bounds.
    // It is not plant geometry and should disappear with its respective visual plume.
    const v=new T.Vector3(),point=new T.Vector3();
    function inside(d:Area,p:T.Vector3){return Math.abs(p.y-d.center[1])<.09&&p.x>=d.min[0]-.001&&p.x<=d.max[0]+.001&&p.z>=d.min[2]-.001&&p.z<=d.max[2]+.001}
    for(let i=0;i<types.length;i++){point.set(0,0,0);for(let k=0;k<3;k++){v.fromBufferAttribute(pos,idx.getX(3*i+k)).applyMatrix4(mesh.matrixWorld);point.add(v)}point.multiplyScalar(1/3);types[i]=inside(a,point)?1:inside(b,point)?2:0}
   }
   const countA=types.reduce((n,x)=>n+(x===1?1:0),0),countB=types.reduce((n,x)=>n+(x===2?1:0),0);if(!countA||!countB)return
   const ranges:FoamBinding['ranges']=[];let start=0,c=types[0]
   for(let i=1;i<=types.length;i++){if(i!==types.length&&types[i]===c)continue;ranges.push({start:3*start,count:3*(i-start),materialIndex:c});start=i;c=types[i]}
   // Never introduce an unbounded number of draw calls, even with a changed future source.
   if(ranges.length>12)return
   const make=(suffix:string)=>{const q=base.clone();q.name=base.name+' '+suffix;q.transparent=true;q.depthWrite=false;return q}
   this.bindings.push({mesh,geometry:g,base,materials:[make('A-aeration'),make('B-aeration')],originalGroups:g.groups.map(x=>({...x})),ranges,split:false,numberA:countA,numberB:countB})
  })
 }
 private restore(r:FoamBinding){
  if(!r.split)return
  r.mesh.material=r.base;r.geometry.clearGroups();for(const g of r.originalGroups)r.geometry.addGroup(g.start,g.count,g.materialIndex);r.split=false
 }
 set(a:number,b:number){
  this.amounts[0]=a;this.amounts[1]=b
  for(const r of this.bindings){
   if(a>=.997&&b>=.997){this.restore(r);continue}
   if(!r.split){r.mesh.material=[r.base,...r.materials];r.geometry.clearGroups();for(const g of r.ranges)r.geometry.addGroup(g.start,g.count,g.materialIndex);r.split=true}
   for(let i=0;i<2;i++){const m=r.materials[i],v=this.amounts[i];m.opacity=r.base.opacity*v;m.visible=v>.002}
  }
 }
 snapshot(){return {display:this.amounts.slice(),sources:this.bindings.map(r=>({name:r.base.name,facesA:r.numberA,facesB:r.numberB,split:r.split,visibleA:!r.split||r.materials[0].visible,visibleB:!r.split||r.materials[1].visible,opacityA:r.split?r.materials[0].opacity:r.base.opacity,opacityB:r.split?r.materials[1].opacity:r.base.opacity}))}}
 dispose(){for(const r of this.bindings){this.restore(r);r.materials.forEach(m=>m.dispose())}this.bindings=[]}
}
const sedimentVertex=`
attribute float phase;attribute float radiusStart;attribute float radiusEnd;attribute float floorStart;attribute float floorEnd;attribute float angleOffset;attribute float grain;
uniform vec3 center;uniform float clock;uniform float rotorAngle;uniform float factor;
varying float vAlpha;varying float shade;varying float vProgress;
void main(){
  float f=fract(phase+clock*(.095+.037*grain));
  float radius=mix(radiusStart,radiusEnd,f);
  float angle=angleOffset+rotorAngle;
  vec3 p=vec3(center.x+cos(angle)*radius,mix(floorStart,floorEnd,f)+.055+.03*grain,center.z-sin(angle)*radius);
  // Small discontinuous flocs along the two REAL scraper-arm sectors, not a swirling water surface.
  p.x+=sin(phase*49.0+f*5.0)*.12;p.z+=cos(phase*29.0+f*6.0)*.12;
  vAlpha=smoothstep(.01,.09,f)*(1.-smoothstep(.82,.99,f))*(.66+.34*grain);
  vProgress=f;shade=grain;
  vec4 mv=modelViewMatrix*vec4(p,1.0);gl_Position=projectionMatrix*mv;
  gl_PointSize=clamp((235.+88.*grain)/max(8.,-mv.z),1.7,7.4);
}
`
const sedimentFragment=`
varying float vAlpha;varying float shade;varying float vProgress;
void main(){vec2 uv=gl_PointCoord-.5;float d=length(uv)*2.;if(d>1.)discard;
 float edge=1.-smoothstep(.58,1.,d);
 // Warm, earthen suspended solid particles; not luminescent bubbles.
 vec3 c=mix(vec3(.40,.24,.07),vec3(.86,.60,.25),shade);
 gl_FragColor=vec4(c,edge*vAlpha*.91);
}
`
const PI=Math.PI,BASE_ANGLE=16.043*PI/180
export class ClarifierSediment {
 readonly points:T.Points<T.BufferGeometry,T.ShaderMaterial>; readonly arrows:T.LineSegments<T.BufferGeometry,T.LineBasicMaterial>; readonly bedOverlay?:T.Mesh<T.BufferGeometry,T.ShaderMaterial>;
 private clock=0;private rotation=0;private factor=1;private floorR:number[]=[];private floorY:number[]=[];private floorSamples:number[]=[];readonly count=96;readonly radiusRange=[1.50,11.10];readonly center:T.Vector3
 /**
  * Query the actual loaded source static pool-floor geometry below a low observation plane.
  * Radius/shaft use real source CL01A/B rotor, 26m pool and 1.4–11.3m scraper arms.
  * No interpolation from world elevation or invented pit.
  */
 constructor(root:T.Group,pivot:T.Group,pivotWorld:V3,assetId:string){
  this.center=new T.Vector3().fromArray(pivotWorld);root.updateMatrixWorld(true)
  const fixed=root.getObjectByName('static-'+assetId)
  const ray=new T.Raycaster(),down=new T.Vector3(0,-1,0),origin=new T.Vector3()
  const floorFallback=-.48
  for(let i=0;i<=12;i++){
   const r=1.5+(11.1-1.5)*i/12,values:number[]=[]
   if(fixed)for(let j=0;j<6;j++){const a=BASE_ANGLE+j*PI/3+.13;origin.set(this.center.x+Math.cos(a)*r,.22,this.center.z-Math.sin(a)*r);ray.set(origin,down);ray.far=2.0;const hit=ray.intersectObject(fixed,true).find(h=>h.point.y<=.21&&h.point.y>=-1.5);if(hit)values.push(hit.point.y)}
   // Floor upper surface is sampled from the source on several azimuths; median rejects local baffles.
   values.sort((a,b)=>a-b);this.floorR.push(r);this.floorSamples.push(values.length);this.floorY.push(values.length?values[Math.floor(values.length/2)]:floorFallback)
  }
  const at=(r:number)=>{const u=Math.max(0,Math.min(12,(r-1.5)/9.6*12)),i=Math.floor(u),f=u-i;return this.floorY[i]+(this.floorY[Math.min(i+1,12)]-this.floorY[i])*f}
  // A transparent, thickness-free pigment diagram directly bonded to the 13 actual
  // radial floor samples. It is deliberately static: this is a presentation of
  // settled material, not a computed sediment layer or an artificial whirlpool.
  if(this.floorSamples.every(n=>n>0)){
   const segments=72,rings=24,lo=1.5,hi=11.1,offset=.019;
   const pos:number[]=[],opacity:number[]=[],pigment:number[]=[],ix:number[]=[];
   const smooth=(a:number,b:number,x:number)=>{const u=Math.max(0,Math.min(1,(x-a)/(b-a)));return u*u*(3-2*u)}
   const ad=(a:number,b:number)=>Math.abs(Math.atan2(Math.sin(a-b),Math.cos(a-b)))
   for(let i=0;i<=rings;i++){const r=lo+(hi-lo)*i/rings;
    const inner=smooth(lo,2.4,r),outer=1-smooth(9.7,hi,r),centerWash=1-smooth(3.1,10.6,r);
    for(let j=0;j<=segments;j++){const a=j*2*PI/segments;const ripple=.53+.22*Math.sin(5*a+r*.38)+.13*Math.cos(9*a-r*.57)+.06*Math.sin(15*a+r*.91);
     // Three short, interrupted sweep traces; no full concentric vortex or false flow simulation.
     const trace=(rc:number,ac:number,width:number)=>(1-smooth(width*.32,width,Math.abs(r-rc)))*(1-smooth(.34,.87,ad(a,ac)));
     const swept=trace(4.7,BASE_ANGLE+.75,.51)+trace(7.1,BASE_ANGLE+PI-.48,.53)+trace(9.1,BASE_ANGLE+.34,.43);
     const opacityHere=Math.min(.22,inner*outer*(.047+.123*centerWash+.048*ripple+.077*swept));
     pos.push(this.center.x+r*Math.cos(a),at(r)+offset,this.center.z-r*Math.sin(a));opacity.push(opacityHere);pigment.push(Math.min(1,Math.max(0,ripple+.2*swept)))
     if(i<rings&&j<segments){const k=i*(segments+1)+j,n=k+segments+1;ix.push(k,n,n+1,k,n+1,k+1)}
    }
   }
   const bg=new T.BufferGeometry();bg.setAttribute('position',new T.Float32BufferAttribute(pos,3));bg.setAttribute('opacityLocal',new T.Float32BufferAttribute(opacity,1));bg.setAttribute('pigment',new T.Float32BufferAttribute(pigment,1));bg.setIndex(ix);bg.computeBoundingSphere();
   const bm=new T.ShaderMaterial({transparent:true,depthWrite:false,depthTest:true,side:T.DoubleSide,toneMapped:false,polygonOffset:true,polygonOffsetFactor:-1,polygonOffsetUnits:-1,
    vertexShader:'attribute float opacityLocal;attribute float pigment;varying float a;varying float shade;void main(){a=opacityLocal;shade=pigment;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.0);}',
    fragmentShader:'varying float a;varying float shade;void main(){vec3 c=mix(vec3(.39,.27,.125),vec3(.69,.50,.28),shade);gl_FragColor=vec4(c,a);}'
   });
   const bed=new T.Mesh(bg,bm);bed.name='Pedagogical-floor-deposit-'+assetId;bed.renderOrder=6;this.bedOverlay=bed;root.add(bed)
  }
  const coords:number[]=[],phases:number[]=[],radiusStart:number[]=[],radiusEnd:number[]=[],floorStart:number[]=[],floorEnd:number[]=[],angleOffset:number[]=[],grain:number[]=[]
  const random=(i:number,k:number)=>(((((i+1)*137+k*311)*(i+7+k*13))%1009)+1)/1010
  for(let i=0;i<this.count;i++){
   const g=random(i,1),q=random(i,2),r=9.55+1.55*g,inner=1.5+.40*q
   coords.push(0,0,0);phases.push(random(i,4));radiusStart.push(r);radiusEnd.push(inner);floorStart.push(at(r));floorEnd.push(at(inner));grain.push(g);
   angleOffset.push(BASE_ANGLE+(i%2?PI:0)+(random(i,7)-.5)*.21)
  }
  const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(coords,3));
  for(const [name,arr] of Object.entries({phase:phases,radiusStart,radiusEnd,floorStart,floorEnd,angleOffset,grain}))g.setAttribute(name,new T.Float32BufferAttribute(arr,1))
  const mat=new T.ShaderMaterial({transparent:true,depthWrite:false,depthTest:true,toneMapped:false,uniforms:{center:{value:this.center},clock:{value:0},rotorAngle:{value:0},factor:{value:1}},vertexShader:sedimentVertex,fragmentShader:sedimentFragment})
  this.points=new T.Points(g,mat);this.points.name='Pedagogical-settled-flocs-'+assetId;this.points.frustumCulled=false;this.points.renderOrder=9;root.add(this.points)
  // Two subtle source-aligned arrow chains illustrate motion towards the CENTRAL collector.
  // These are graphics attached to the actual rotating group, not newly invented hardware.
  const linePos:number[]=[];for(let side=0;side<2;side++){
   const a=BASE_ANGLE+side*PI,radial=new T.Vector3(Math.cos(a),0,-Math.sin(a)),tan=new T.Vector3(Math.sin(a),0,Math.cos(a))
   for(const r of [3.0,5.5,8.0,10.3]){
    const tip=radial.clone().multiplyScalar(r-.50);tip.y=at(r-.50)-this.center.y+.095
    for(const sg of [-1,1]){const tail=radial.clone().multiplyScalar(r+.50).addScaledVector(tan,sg*.48);tail.y=at(r+.50)-this.center.y+.095;linePos.push(tail.x,tail.y,tail.z,tip.x,tip.y,tip.z)}
   }
  }
  const ag=new T.BufferGeometry();ag.setAttribute('position',new T.Float32BufferAttribute(linePos,3))
  this.arrows=new T.LineSegments(ag,new T.LineBasicMaterial({color:0xd7a35b,transparent:true,opacity:.86,depthWrite:false,toneMapped:false}));this.arrows.name='Pedagogical-inward-collector-arrows-'+assetId;this.arrows.renderOrder=8;pivot.add(this.arrows)
 }
 update(dt:number,factor:number,rotation:number){
  this.factor=Math.max(0,Math.min(1.8,factor));this.rotation=rotation;this.clock+=dt*this.factor;
  this.points.material.uniforms.clock.value=this.clock;this.points.material.uniforms.rotorAngle.value=rotation;this.points.material.uniforms.factor.value=this.factor
  this.arrows.material.opacity=this.factor>0?.86:.36
 }
 snapshot(){return {source:'源二沉池刮泥轴/臂+实际池底观测；贴底集泥示意，非CFD与实测',count:this.count,direction:'towards-source-central-collector',center:this.center.toArray(),radii:this.radiusRange.slice(),floorY:this.floorY.slice(),floorSampleCounts:this.floorSamples.slice(),bedOverlay:this.bedOverlay?{visible:this.bedOverlay.visible,kind:'thin pedagogical floor pigment only',offsetM:.019,thicknessM:null,triangles:this.bedOverlay.geometry.index!.count/3,radialRange:[1.5,11.1],opacityMax:.22}:null,clock:this.clock,rotorAngle:this.rotation,factor:this.factor,visible:this.points.visible}}
}

