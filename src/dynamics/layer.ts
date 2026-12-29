import * as T from 'three'
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js'
import { AerationSourceFoam, ClarifierSediment } from './processMotion'

export type CutawayId='oxidation'|'oxidation-b'|'clarifier'|'clarifier-b'|'mixing'|'uv'|'interior-sludge'|'interior-pumps'
type Vec3=[number,number,number]
type Pose={position:Vec3;target:Vec3;fov:number}
type CutawayInfo={id:CutawayId;title:string;description:string;camera:Pose}
export type DynamicState={
  flowFactor?:number;aerationA?:number;aerationB?:number;clarifierFactor?:number;pumpFactor?:number;waterLevelFactor?:number;
  alarmAssetIds?:readonly string[];scenario?:string;simulationActive?:boolean;
  summary?:{inflow?:number;processFlow?:number;eqLevel?:number;eqVolume?:number;aerationA?:number;aerationB?:number};eqLevel?:number;eqLow?:number;eqHigh?:number;sedimentVisual?:number;
  equipment?:Record<string,{state:string;factor?:number}>;running?:Record<string,boolean>;speeds?:Record<string,number>
}
export const CUTAWAYS:CutawayInfo[]=[
 {id:'oxidation',title:'氧化沟 A · 水下曝气',description:'720个微孔曝气盘、两台潜水推流器；透明示意气泡非实测。',camera:{position:[127,92,-70],target:[115.5,-.4,-99],fov:35}},
 {id:'oxidation-b',title:'氧化沟 B · 水下曝气',description:'B列720个微孔曝气盘与两台潜水推流器。',camera:{position:[127,92,-93],target:[115.5,-.4,-122],fov:35}},
 {id:'clarifier',title:'二沉池 A · 刮泥机构',description:'水面隐藏；固定工作桥不旋转，水下刮泥臂旋转，赭色颗粒与短箭头表示向中心集泥（加速示意）。',camera:{position:[187,29,-81],target:[169,.6,-101],fov:43}},
 {id:'clarifier-b',title:'二沉池 B · 刮泥机构',description:'B列中心刮泥轴与水下两侧刮臂；赭色颗粒为集泥方向示意，不代表实测泥量。',camera:{position:[187,29,-52],target:[169,.6,-72],fov:43}},
 {id:'mixing',title:'混合与絮凝 · 两列8组',description:'上部机壳固定，快速混合与絮凝水下搅拌轴、叶片旋转。',camera:{position:[163,22,-38],target:[156.4,.2,-46.3],fov:34}},
 {id:'uv',title:'UV消毒渠 · 灯管模块',description:'源模型12组96根灯管；为结构观察移除水面。',camera:{position:[162,13,-11],target:[153.5,-.2,-19.4],fov:38}},
 {id:'interior-sludge',title:'污泥脱水机房 · 设备剖视',description:'源模型真实布置与几何，省略屋顶及前壁以查看内部。',camera:{position:[53,24,-8],target:[33,1.25,-28.8],fov:42}},
 {id:'interior-pumps',title:'调节泵房 · 管泵剖视',description:'源模型设备、管道及机房结构。',camera:{position:[43,15,-78],target:[37,1.1,-87],fov:37}}
]
type RotorDef={id:string;assetId:string;componentId:string;node:string;pivot:Vec3;axis:Vec3;displayRadiansPerSecond:number;sourcePartCount:number}
type PartDef=CutawayInfo&{url:string;assetIds:string[];transparentSection?:boolean;rotors:RotorDef[];triangles:number;bytes:number;sourceObjects:number}
type Area={id:string;assetId:string;node:string;min:Vec3;max:Vec3;center:Vec3;sourceObject:string}
type Aeration={assetId:string;centerY:number;firstX:number;lastX:number;columns:number;offsets:number[];bedY:number;surfaceY:number;count:number}
type Manifest={version:number;units:string;axis:string;surface:{url:string;bytes:number;areas:Area[]};aeration:Aeration[];cutaways:PartDef[];sourceSHA256:string}
type Rotor={def:RotorDef;pivot:T.Group;axis:T.Vector3;angle:number;factor:number}
type Surface={area:Area;mat:T.ShaderMaterial;object:T.Object3D;bounds:T.Box3;center:T.Vector3;radius:number;lod:number;clock:number;factor:number}
type Hooks={onChange?:(id:CutawayId|null)=>void;onWarning?:(e:string)=>void}
const MAIN=['site','equipment','water','landscape']
const finite=(x:unknown,v=1)=>typeof x==='number'&&Number.isFinite(x)?x:v
const clamp=(x:number,a=0,b=1)=>Math.min(b,Math.max(a,x))
// One tiny periodic noise map; all 18 overlays share it. CPU generated once, no remote assets.
function makeRippleNoise(){
 const n=128,raw=new Uint8Array(n*n*4),seed=(x:number,y:number,k:number)=>{let v=((x+29)*73856093^(y+47)*19349663^(k+3)*83492791)>>>0;v=Math.imul(v^(v>>>15),0x45d9f3b)>>>0;return ((v^(v>>>15))>>>0)/4294967295}
 const octave=(x:number,y:number,cells:number,k:number)=>{const u=x*cells/n,v=y*cells/n,i=Math.floor(u),j=Math.floor(v),a=u-i,b=v-j,f=a*a*(3-2*a),g=b*b*(3-2*b);const v00=seed(i%cells,j%cells,k),v10=seed((i+1)%cells,j%cells,k),v01=seed(i%cells,(j+1)%cells,k),v11=seed((i+1)%cells,(j+1)%cells,k);return (v00+(v10-v00)*f)*(1-g)+(v01+(v11-v01)*f)*g}
 for(let y=0;y<n;y++)for(let x=0;x<n;x++){let p=4*(y*n+x);raw[p]=Math.round(255*(.7*octave(x,y,8,0)+.3*octave(x,y,16,1)));raw[p+1]=Math.round(255*(.6*octave(x,y,11,2)+.4*octave(x,y,23,3)));raw[p+2]=Math.round(255*(.68*octave(x,y,5,4)+.32*octave(x,y,13,5)));raw[p+3]=255}
 const tex=new T.DataTexture(raw,n,n,T.RGBAFormat,T.UnsignedByteType);tex.wrapS=tex.wrapT=T.RepeatWrapping;tex.minFilter=T.LinearMipmapLinearFilter;tex.magFilter=T.LinearFilter;tex.generateMipmaps=true;tex.colorSpace=T.NoColorSpace;tex.needsUpdate=true;return tex
}
const rippleV=`
  varying vec3 vWorld;
  void main(){vWorld=(modelMatrix*vec4(position,1.0)).xyz;gl_Position=projectionMatrix*viewMatrix*vec4(vWorld,1.0);}
`
const rippleF=`
  uniform float time;uniform float flow;uniform float air;uniform float kind;uniform float strength;uniform float lod;uniform float surge;uniform sampler2D noiseTex;uniform vec2 center;
  varying vec3 vWorld;
  // Filtered data textures replace 20+ per-pixel random hash sin operations. Two samples, four channels.
  void main(){
    vec2 xy=vWorld.xz;vec2 v=xy-center;float side=sign(v.y);float r=length(v);
    vec3 coarse=texture2D(noiseTex,xy*.027+vec2(time*.006,-time*.003)).rgb;vec3 fine=texture2D(noiseTex,xy*.062+vec2(-time*.009,time*.007)).rgb;float wind=sin(dot(xy,vec2(2.5,6.6))+coarse.r*1.7-time*.8)+.65*sin(dot(xy,vec2(-6.1,2.2))+coarse.g*2.3+time*1.5);
    // Long ditch surface has two opposite tangential legs, and arcs circulate at the ends.
    float leg=v.x*side;float radius=length(vec2(max(abs(v.x)-27.5,0.),v.y));
    float turn=atan(v.y,max(abs(v.x)-27.5,.001));
    float ra=kind<.5?mix(leg,abs(v.x)*side+turn*sign(v.x)*5.,smoothstep(25.,29.,abs(v.x))):kind<1.5?r:dot(v,vec2(.72,.30));
    float phase=kind<.5?ra*.95-time*1.55:kind<1.5?r*3.5-time*.38:kind<2.5?r*4.-time*1.35:kind<3.5?dot(v,vec2(1.8,1.3))-time*.65:dot(v,vec2(2.75,.27))-time*2.2;
    float wave=clamp(.5+.5*sin(phase+fine.r*2.3+coarse.b*3.1),0.,1.);wave*=wave;wave*=wave;wave*=wave;
    float quiet=kind>.5&&kind<1.5?(.16+.32*exp(-max(r-2.1,0.)*.36)+.17*smoothstep(10.,12.,r)):1.;float sheen=(smoothstep(.5,1.38,wind)*.028+wave*(.045+.042*flow)*mix(.55,1.,coarse.g))*quiet;
    // Verified forward-flow assets 09/10 only: bounded plant process-flow rise strengthens visible glints.
    if(kind>2.5) sheen+=surge*wave*(kind>3.5?.17:.08);
    if(kind<.5){
      // Authored micro-pore grid: x=90.45…140.55; transverse bands |y-centre|=4.16…5.84 m.
      // Active aeration is visibly broken white/aqua foam; when the source line stops, only its own band fades immediately.
      float bank=smoothstep(3.65,4.25,abs(v.y))*(1.-smoothstep(5.77,6.35,abs(v.y)));
      float ends=smoothstep(90.1,91.0,xy.x)*(1.-smoothstep(140.2,141.0,xy.x));
      float foamPatch=smoothstep(.34,.68,fine.g)*(.65+.35*coarse.r);
      sheen+=air*bank*ends*(.068+.18*foamPatch+.067*wave);
    }
    vec3 c=kind<.5?mix(vec3(.56,.76,.72),vec3(.94,.96,.94),air*.37):mix(vec3(.56,.76,.72),vec3(.72,.91,.95),surge*.6);
    gl_FragColor=vec4(c,sheen*min(1.,.28+.72*flow)*strength*lod);
  }
`
function makeRipple(a:Area,noiseTex:T.DataTexture):T.ShaderMaterial{
 const kind=a.assetId.startsWith('05')?0:a.assetId.startsWith('06')?1:a.assetId==='07'?2:a.assetId==='09'?3:4
 return new T.ShaderMaterial({transparent:true,depthWrite:false,depthTest:true,side:T.DoubleSide,polygonOffset:true,polygonOffsetFactor:-1,polygonOffsetUnits:-1,toneMapped:false,
 uniforms:{time:{value:0},flow:{value:1},air:{value:kind===0?1:0},strength:{value:1},lod:{value:1},surge:{value:0},noiseTex:{value:noiseTex},kind:{value:kind},center:{value:new T.Vector2(a.center[0],a.center[2])}},vertexShader:rippleV,fragmentShader:rippleF})
}
const bubbleV=`
  attribute float phase;attribute float line;attribute float heightM;attribute float level;
  uniform vec2 amount;uniform vec2 clock;uniform float zoomScale;uniform float verticalMode;uniform float strength;
  varying float vAlpha;varying float vVertical;
  void main(){
    float a=line<.5?amount.x:amount.y;
    float t=line<.5?clock.x:clock.y;
    vec3 p=position;
    float f=fract(phase+t*(.29+.13*phase));
    p.x+=sin(phase*51.+f*5.+t*.71)*(.035+f*.09);
    p.z+=cos(phase*37.+f*6.)*.065;
    p.y=mix(level+.025+f*.105,level-heightM+f*heightM,verticalMode);
    float transient=smoothstep(.03,.19,f)*(1.-smoothstep(.70,.98,f));
    vAlpha=transient*min(1.,a)*(verticalMode>.5?.84:.68*strength);vVertical=verticalMode;
    vec4 mv=modelViewMatrix*vec4(p,1.);gl_Position=projectionMatrix*mv;
    gl_PointSize=clamp(zoomScale*(.76+.53*phase)/max(8.,-mv.z),1.15,verticalMode>.5?6.0:5.5);
  }
`
const bubbleF=`
  varying float vAlpha;varying float vVertical;
  void main(){if(vAlpha<.002)discard;float d=length(gl_PointCoord-.5)*2.;if(d>1.)discard;
    float ring=pow(max(0.,1.-abs(d-.66)*2.7),2.);float haze=(1.-smoothstep(.12,.95,d))*.26;
    vec3 c=mix(vec3(.94,.99,.93),vec3(.24,.80,.92),vVertical);gl_FragColor=vec4(c,vAlpha*(ring*.80+haze));}
`
function makeBubble(defs:Aeration[],vertical:boolean,only?:string){
 const positions:number[]=[],phase:number[]=[],line:number[]=[],height:number[]=[],level:number[]=[]
 for(const d of defs){
  if(only&&only!==d.assetId)continue
  // Exact authored 72x10 layout. Use sparse particles (not 720 active bubble simulations).
  for(let col=0;col<d.columns;col+=2)for(let row=0;row<d.offsets.length;row++){
   if(!vertical&&row%2===1)continue;
   const rand=((col*59+row*123+(d.assetId==='05B'?313:0))%997)/997
   positions.push(d.firstX+(d.lastX-d.firstX)*col/(d.columns-1),d.surfaceY,d.centerY-d.offsets[row])
   phase.push(rand);line.push(d.assetId==='05A'?0:1);height.push(d.surfaceY-d.bedY);level.push(d.surfaceY)
  }
 }
 const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(positions,3));g.setAttribute('phase',new T.Float32BufferAttribute(phase,1));g.setAttribute('line',new T.Float32BufferAttribute(line,1));g.setAttribute('heightM',new T.Float32BufferAttribute(height,1));g.setAttribute('level',new T.Float32BufferAttribute(level,1));
 const m=new T.ShaderMaterial({transparent:true,depthWrite:false,depthTest:true,toneMapped:false,uniforms:{amount:{value:new T.Vector2(1,1)},clock:{value:new T.Vector2()},zoomScale:{value:vertical?340:265},verticalMode:{value:vertical?1:0},strength:{value:1}},vertexShader:bubbleV,fragmentShader:bubbleF})
 const result=new T.Points(g,m);result.name=vertical?'Cutaway-aeration-particles':'Surface-aeration-particles';result.frustumCulled=false;result.renderOrder=7;return result
}
function directFree(o:T.Object3D){const ms=new Set<T.Material>(),gs=new Set<T.BufferGeometry>(),ts=new Set<T.Texture>()
 o.traverse(n=>{const x=n as T.Mesh;if(!x.geometry||!x.material)return;gs.add(x.geometry);for(const m of Array.isArray(x.material)?x.material:[x.material]){ms.add(m);for(const y of Object.values(m))if(y instanceof T.Texture)ts.add(y)}})
 ts.forEach(x=>x.dispose());ms.forEach(x=>x.dispose());gs.forEach(x=>x.dispose());o.removeFromParent()
}
export class DynamicLayer{
 readonly group=new T.Group();readonly effects=new T.Group();private cache?:Manifest;private pending?:Promise<void>;private cut?:T.Group;private selected:CutawayId|null=null;private seq=0;private closed=false;private enabled=true;private waterVisible=true;private lookStrength=1;private surfaces:Surface[]=[];private rippleNoise=makeRippleNoise();private frustum=new T.Frustum();private frustumMatrix=new T.Matrix4();private lastViewWorld=new T.Matrix4();private lastViewProjection=new T.Matrix4();private lastViewQuality="";private viewSeen=false;private bubbleLOD=[1,1];private saved=new Map<T.Object3D,boolean>();private rotors:Rotor[]=[];private bubble?:T.Points<T.BufferGeometry,T.ShaderMaterial>;private cutBubble?:T.Points<T.BufferGeometry,T.ShaderMaterial>;private airClocks=[0,0];private air=[1,1];private displayedAir=[1,1];private sourceFoam?:AerationSourceFoam;private sediment?:ClarifierSediment;private lastFlow=1;private seconds=0;private loader=new GLTFLoader();private url:URL
 constructor(readonly scene:T.Scene,url:URL|string,private hooks:Hooks={}){
  this.url=new URL(String(url),typeof location!=='undefined'?location.href:'http://localhost/')
  this.group.name='WaterOpsDynamics';this.effects.name='ProcessSurfaceEffects';this.group.add(this.effects);scene.add(this.group)
 }
 get isLoaded(){return !!this.cache&&this.surfaces.length>0}
 get activeCutaway(){return this.selected}
 get active(){return this.enabled&&this.isLoaded}
 setLook(id:string){this.lookStrength=id==='night'?.50:id==='gold'?.75:.95;for(const x of this.surfaces)x.mat.uniforms.strength.value=this.lookStrength;if(this.bubble)this.bubble.material.uniforms.strength.value=this.lookStrength}
 setLayerVisible(id:string,on:boolean){if(id==='water'){this.waterVisible=on;this.effects.visible=on&&this.enabled&&!this.selected}}
 needsFrame(){return this.active&&(this.selected?this.rotors.length>0||!!this.cutBubble:this.waterVisible&&this.surfaces.some(s=>s.lod>.001))}
 // Camera LOD for transparent presentation only, never hide source physical water or machinery.
 setView(camera:T.Camera,quality:'economy'|'balanced'|'detail'='balanced'){
  if(this.closed||!this.cache||this.selected)return;
  camera.updateMatrixWorld();if(this.viewSeen&&quality===this.lastViewQuality&&this.lastViewWorld.equals(camera.matrixWorld)&&this.lastViewProjection.equals(camera.projectionMatrix))return;this.viewSeen=true;this.lastViewQuality=quality;this.lastViewWorld.copy(camera.matrixWorld);this.lastViewProjection.copy(camera.projectionMatrix);this.frustumMatrix.multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse);this.frustum.setFromProjectionMatrix(this.frustumMatrix)
  let a=0,b=0;
  for(const s of this.surfaces){
   const large=s.area.assetId.startsWith('05')||s.area.assetId.startsWith('06');
   const limit=quality==='economy'?(large?140:70):quality==='detail'?(large?560:260):(large?380:170);
   const near=Math.max(0,camera.position.distanceTo(s.center)-s.radius);
   const l=clamp((limit-near)/(limit*.30)),fade=l*l*(3-2*l);s.lod=this.frustum.intersectsBox(s.bounds)?fade:0;
   s.object.visible=s.lod>.001;s.mat.uniforms.lod.value=s.lod;
   if(s.area.assetId==='05A')a=Math.max(a,s.lod);
   if(s.area.assetId==='05B')b=Math.max(b,s.lod)
  }
  this.bubbleLOD[0]=a;this.bubbleLOD[1]=b;if(this.bubble){this.bubble.visible=a>.001||b>.001;this.bubble.material.uniforms.amount.value.set(this.displayedAir[0]*a,this.displayedAir[1]*b)}
 }
 setEnabled(v:boolean){this.enabled=v;this.effects.visible=v&&this.waterVisible&&!this.selected}
 async load():Promise<void>{
  if(this.pending)return this.pending
  this.pending=(async()=>{
   try{
    const response=await fetch(this.url.href);if(!response.ok)throw new Error('动态资源清单 '+response.status)
    const manifest=await response.json() as Manifest
    if(manifest.version!==1||manifest.units!=='m'||manifest.axis!=='Y-up'||manifest.cutaways.length!==CUTAWAYS.length)throw new Error('动态资源坐标或版本不一致')
    const glb=await this.loader.loadAsync(new URL(manifest.surface.url,this.url).href)
    if(this.closed){directFree(glb.scene);return}
    const materials=new Set<T.Material>()
    for(const a of manifest.surface.areas){
      const q=glb.scene.getObjectByName(a.node);if(!q)throw new Error('缺少水面几何 '+a.node)
      const mat=makeRipple(a,this.rippleNoise);q.traverse(o=>{const m=o as T.Mesh;if(!m.isMesh)return;for(const x of Array.isArray(m.material)?m.material:[m.material])materials.add(x);m.material=mat;m.castShadow=false;m.receiveShadow=false;m.renderOrder=5})
      const bounds=new T.Box3(new T.Vector3().fromArray(a.min),new T.Vector3().fromArray(a.max)).expandByScalar(.04);const center=bounds.getCenter(new T.Vector3()),radius=bounds.getSize(new T.Vector3()).length()*.5;this.surfaces.push({area:a,mat,object:q,bounds,center,radius,lod:1,clock:0,factor:1})
    }
    materials.forEach(x=>x.dispose());this.effects.add(glb.scene);this.bubble=makeBubble(manifest.aeration,false);this.effects.add(this.bubble);this.sourceFoam=new AerationSourceFoam(this.scene.getObjectByName('water'),manifest.surface.areas);this.cache=manifest;for(const x of this.surfaces)x.mat.uniforms.strength.value=this.lookStrength;this.bubble.material.uniforms.strength.value=this.lookStrength;this.effects.visible=this.enabled&&this.waterVisible&&!this.selected
   }catch(e){this.hooks.onWarning?.(String(e));throw e}
  })()
  return this.pending
 }
 async setCutaway(id:CutawayId|null):Promise<void>{
  const serial=++this.seq
  if(id===null){this.leave();return}
  if(id===this.selected)return
  await this.load();if(this.closed||serial!==this.seq)return;
  const def=this.cache?.cutaways.find(x=>x.id===id);if(!def)throw new Error('未知剖视 '+id)
  let root:T.Group|undefined
  try{
   root=(await this.loader.loadAsync(new URL(def.url,this.url).href)).scene;root.name='Cutaway-'+id
   if(this.closed||serial!==this.seq){directFree(root);return}
   const rotorList:Rotor[]=[]
   for(const r of def.rotors){
    // GLTF node position in the shared world frame; wrap in a physical pivot without moving at phase zero.
    const n=root.getObjectByName(r.node);if(!n)throw Error('缺少独立机械 '+r.node)
    const g=new T.Group();g.name='Pivot-'+r.id;g.position.fromArray(r.pivot);n.removeFromParent();n.position.sub(g.position);g.add(n);root.add(g);const axis=new T.Vector3().fromArray(r.axis).normalize();rotorList.push({def:r,pivot:g,axis,angle:0,factor:1})
   }
   root.traverse(n=>{const m=n as T.Mesh;if(m.isMesh){m.castShadow=false;m.receiveShadow=false}}) // no expensive animated shadow refresh
   // Neutral presentation stage, never represented as plant geometry or a construction surface.
   if(def.transparentSection){const section=root.getObjectByName('section-translucent');section?.traverse(n=>{const x=n as T.Mesh;if(!x.isMesh)return;const cv=(m:T.Material)=>{const t=m.clone();t.transparent=true;t.opacity=id==='mixing'?.20:.25;t.depthWrite=false;t.side=T.DoubleSide;return t};x.material=Array.isArray(x.material)?x.material.map(cv):cv(x.material);x.renderOrder=3})}
   root.updateMatrixWorld(true);const bb=new T.Box3().setFromObject(root),center=bb.getCenter(new T.Vector3()),size=bb.getSize(new T.Vector3());
   const stage=new T.Mesh(new T.PlaneGeometry(Math.max(110,size.x*6),Math.max(110,size.z*6)),new T.MeshBasicMaterial({color:0x344852,toneMapped:false}));stage.name='Illustrative-cutaway-stage';stage.rotation.x=-Math.PI/2;stage.position.set(center.x,bb.min.y-.14,center.z);root.add(stage);
   const fill=new T.HemisphereLight(0xc4e3ff,0x4d6970,.68);root.add(fill);
   const lamp=new T.DirectionalLight(0xdcedff,1.05);lamp.position.copy(center).add(new T.Vector3(11,28,15));lamp.target.position.copy(center);root.add(lamp,lamp.target);
   if(!this.selected)for(const key of MAIN){const o=this.scene.getObjectByName(key);if(o){this.saved.set(o,o.visible);o.visible=false}}
   if(this.cut)directFree(this.cut);this.cut=root;this.group.add(root);this.selected=id;this.rotors=rotorList;this.cutBubble=undefined;this.sediment=undefined
   if(id.startsWith('oxidation')){this.cutBubble=makeBubble(this.cache!.aeration,true,def.assetIds[0]);this.cutBubble.material.uniforms.amount.value.fromArray(this.displayedAir);root.add(this.cutBubble)}
   if(id.startsWith('clarifier')&&rotorList.length===1){const r=rotorList[0];this.sediment=new ClarifierSediment(root,r.pivot,r.def.pivot,r.def.assetId)}
   this.effects.visible=false;this.hooks.onChange?.(id)
  }catch(e){if(root&&root!==this.cut)directFree(root);this.hooks.onWarning?.(String(e));throw e}
 }
 private leave(){if(this.cut)directFree(this.cut);this.cut=undefined;this.cutBubble=undefined;this.sediment=undefined;this.rotors=[];this.selected=null;for(const [o,on] of this.saved)o.visible=on;this.saved.clear();this.effects.visible=this.enabled&&this.waterVisible;this.hooks.onChange?.(null)}
 private rate(state:DynamicState,r:RotorDef){
  let fallback=r.assetId.startsWith('06')?finite(state.clarifierFactor):r.assetId==='07'?1:finite(state.flowFactor)
  const v=state.equipment?.[r.componentId]??state.equipment?.[r.id]
  if(v){if(v.state==='standby'||v.state==='fault'||v.state==='static')fallback=0;else if(typeof v.factor==='number')fallback=v.factor}
  const s=state.speeds?.[r.componentId]??state.speeds?.[r.id];if(typeof s==='number')fallback=s
  if(state.running?.[r.componentId]===false||state.running?.[r.id]===false||state.running?.[r.assetId]===false)return 0
  return clamp(fallback,0,1.8)
 }
 private drive(state:DynamicState,id:string,fallback=1){
  const v=state.equipment?.[id];if(v&&/^(?:standby|fault|static)$/.test(v.state))return 0;
  if(state.running?.[id]===false)return 0;return clamp(finite(state.speeds?.[id]??v?.factor,fallback),0,1.8)
 }
 update(dtSeconds:number,state:DynamicState={}):void{
  if(this.closed||!this.cache)return;
  // flowFactor is the process flow (FIT02), not the incoming storm peak (FIT01).
  const flow=clamp(finite(state.flowFactor),0,1.9),airA=clamp(finite(state.aerationA??state.summary?.aerationA),0,1),airB=clamp(finite(state.aerationB??state.summary?.aerationB),0,1)
  this.air[0]=airA;this.air[1]=airB;this.lastFlow=flow;
  let dt=this.enabled?clamp(finite(dtSeconds,0),0,.25):0;
  // Fault instantly stops the visible distribution. On restoration the visual plume builds
  // for a short perceptual interval, not a claim about actual blower ramp or DO recovery.
  for(let i=0;i<2;i++){const demand=this.air[i];if(demand<=this.displayedAir[i])this.displayedAir[i]=demand;else{const d=this.displayedAir[i]+(demand-this.displayedAir[i])*(1-Math.exp(-dt*2.6));this.displayedAir[i]=demand-d<.003?demand:d}}
  this.sourceFoam?.set(this.displayedAir[0],this.displayedAir[1]);
  this.seconds+=dt;this.airClocks[0]+=dt*airA;this.airClocks[1]+=dt*airB;
  const pA=(this.drive(state,'PR01A')+this.drive(state,'PR01B'))*.5,pB=(this.drive(state,'PR01C')+this.drive(state,'PR01D'))*.5;
  for(const s of this.surfaces){
   const a=s.area.assetId;let rate=flow,gain=flow,surge=0;
   if(a==='05A'||a==='05B'){const p=a==='05A'?pA:pB;rate=.82*p+.18*flow;gain=clamp(.65*p+.35*flow,0,1.5)}
   else if(a==='06A'||a==='06B'){rate=flow>0?.72+.28*flow:0;gain=clamp(.45+.32*flow,0,1.2)}
   else if(a==='07'){const p=this.drive(state,s.area.id);rate=.7*p+.3*flow;gain=.6*p+.4*flow}
   else if(a==='09'||a==='10'){surge=clamp((flow-1.03)/.38);rate=flow*(a==='10'?1.15:.76);gain=flow}
   s.factor=a==='05A'?this.displayedAir[0]:a==='05B'?this.displayedAir[1]:0;s.clock+=dt*rate;
   s.mat.uniforms.time.value=s.clock;s.mat.uniforms.flow.value=gain;s.mat.uniforms.air.value=s.factor;s.mat.uniforms.surge.value=surge;
  }
  for(const p of [this.bubble,this.cutBubble])if(p){const main=p===this.bubble;p.material.uniforms.amount.value.set(this.displayedAir[0]*(main?this.bubbleLOD[0]:1),this.displayedAir[1]*(main?this.bubbleLOD[1]:1));p.material.uniforms.clock.value.fromArray(this.airClocks)}
  for(const r of this.rotors){r.factor=this.rate(state,r.def);r.angle=(r.angle+dt*r.def.displayRadiansPerSecond*r.factor)%(Math.PI*2);r.pivot.quaternion.setFromAxisAngle(r.axis,r.angle)}
  if(this.sediment&&this.rotors.length===1){const r=this.rotors[0];this.sediment.update(dt,r.factor*clamp(finite(state.sedimentVisual),0,1),r.angle)}
 }
 // Read-only actual objects' state for diagnostics, no mutation/test-only event listener.
 snapshot(){return {loaded:this.isLoaded,enabled:this.enabled,activeCutaway:this.selected,mainEffectsVisible:this.effects.visible,visualSeconds:this.seconds,flowFactor:this.lastFlow,air:this.air.slice(),displayedAir:this.displayedAir.slice(),sourceFoam:this.sourceFoam?.snapshot()??null,sediment:this.sediment?.snapshot()??null,rotors:this.rotors.map(r=>({id:r.def.id,componentId:r.def.componentId,pivot:r.pivot.position.toArray(),axis:r.axis.toArray(),angle:r.angle,factor:r.factor,quaternion:r.pivot.quaternion.toArray(),visible:r.pivot.visible})),surfaceTimes:this.surfaces.map(s=>({id:s.area.id,time:s.mat.uniforms.time.value,air:s.mat.uniforms.air.value,flow:s.mat.uniforms.flow.value,surge:s.mat.uniforms.surge.value,lod:s.lod,visible:s.object.visible})),bubbles:[this.bubble,this.cutBubble].filter((x):x is NonNullable<typeof x>=>!!x).map(p=>({name:p.name,pointCount:p.geometry.getAttribute('position').count,clock:p.material.uniforms.clock.value.toArray(),amount:p.material.uniforms.amount.value.toArray()}))}}
 dispose(){if(this.closed)return;this.closed=true;++this.seq;this.leave();this.sourceFoam?.dispose();this.sourceFoam=undefined;directFree(this.group);this.rippleNoise.dispose();this.surfaces=[];this.cache=undefined}
}

