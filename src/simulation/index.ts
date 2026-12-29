import {DESIGN,SCENARIOS} from './types.ts'
import type {EquipmentInput,EquipmentState,HistoryPoint,Level,ScenarioId,SensorInput,SensorReading,SimAlert,SimEvent,SimSummary,SimulationSnapshot} from './types.ts'
import {Plant,DT,BASE,norm,clamp} from './plant.ts'
import {LIMITS,RULES,SOURCES,signalModel,sourceNote,alarmOn} from './rules.ts'
export * from './types.ts'
const SIX_HOURS=6*3600, DEFAULT_SPEED=60, MAX_SPEED=600
const OUT_UNITS:Record<string,string>={'OUT-COD':'mg/L','OUT-NH3N':'mg/L','OUT-TN':'mg/L','OUT-TP':'mg/L','OUT-TEMP':'°C','OUT-pH':'无量纲'}
const hasNum=(v:unknown):v is number=>typeof v==='number'&&Number.isFinite(v)
const position=(r:unknown):[number,number,number]|undefined=>Array.isArray(r)&&r.length===3&&r.every(hasNum)?[r[0],r[1],r[2]]:undefined
const trimEvents=(arr:SimEvent[])=>{ if(arr.length>120) arr.splice(0,arr.length-120) }
function precision(id:string,unit:string) {
 if(/^FIT|^ORP|^AIT01-COD|^OUT-COD/.test(id))return 0
 if(unit==='m'||unit==='无量纲'||/TP|^DO02|CLIT/.test(id))return 2
 return 1
}
function freezeTree<T>(value:T):T {
 if(value&&typeof value==='object'&&!Object.isFrozen(value)){
  for(const child of Object.values(value as Record<string,unknown>))if(child&&typeof child==='object')freezeTree(child)
  Object.freeze(value)
 }
 return value
}
const positive=(arg:number,name:string)=>{ if(!Number.isFinite(arg)||arg<0)throw new RangeError(name+' 必须为有限非负数。');return arg }
/** No timers, network or ambient random source. The renderer decides if/when to advance. */
export class SimulationEngine {
 private sensors:SensorInput[]=[];private sensorMap=new Map<string,SensorInput>();private devices:EquipmentInput[]=[];private deviceMap=new Map<string,EquipmentInput>()
 private p=new Plant();private speed=DEFAULT_SPEED;private paused=false;private leftover=0;private cached:SimulationSnapshot|null=null
 private records:SimAlert[]=[];private events:SimEvent[]=[];private active=new Map<string,SimAlert>();private onset=new Map<string,number>();private settling=new Map<string,number>()
 private frames:{time:number;values:Record<string,number|boolean>}[]=[];private seq=0;private initial={volume:0,codKg:0,nhKg:0}
 constructor(opts:{sensors:readonly SensorInput[];equipment?:readonly EquipmentInput[]}){this.configure(opts);this.reset()}
 /** Replace registries after asynchronous loading, without changing process time. */
 configure(opts:{sensors:readonly SensorInput[];equipment?:readonly EquipmentInput[]}) {
  this.sensors=Array.from(opts.sensors||[]);this.devices=Array.from(opts.equipment||[]);
  this.sensorMap=new Map(this.sensors.map(s=>[s.id,s]));this.deviceMap=new Map(this.devices.map(d=>[d.id,d]));
  this.cached=null
 }
 /** Hard reset restores the clock/records/60x; respects whether the interaction was paused. */
 reset(){
  this.p=new Plant();this.speed=DEFAULT_SPEED;this.leftover=0;this.records=[];this.events=[];this.active.clear();this.onset.clear();this.settling.clear();this.frames=[];this.seq=0;
  this.addFrame()
  // Ten simulated minutes of genuine normal pre-roll; no retrospective synthetic jitter or wall-clock dependency.
  while(this.p.t<0){this.p.step();if(this.p.t%60===0)this.addFrame()}
  this.p.resetCounters();this.initial={volume:this.p.v,codKg:this.p.codMass,nhKg:this.p.nhMass};this.cached=null
 }
 setPaused(v:boolean){if(v!==this.paused){this.paused=v;this.cached=null}}
 setSpeed(v:number){if(!Number.isFinite(v)||v<1||v>MAX_SPEED)throw new RangeError('仿真倍率范围为 1–600×。');this.speed=v;this.cached=null}
 setScenario(id:ScenarioId){
  const spec=SCENARIOS.find(s=>s.id===id);if(!spec)throw new RangeError('未知仿真事件：'+id)
  if(this.p.scenario===id)return
  this.p.scenario=id;this.p.airA=id==='aeration-fault'?0:1;this.p.airB=1
  const asset=id==='aeration-fault'?'05A':id==='normal'?undefined:'01';
  this.log('scenario',id==='normal'?'撤去扰动 · 进入恢复':spec.label,spec.description,asset);this.cached=null
 }
 advance(realSeconds:number){positive(realSeconds,'真实秒数');if(!this.paused)this.advanceSimulated(realSeconds*this.speed)}
 /** Helper for tests, replay or a stepped timeline. Also honours pause. */
 advanceSimulated(seconds:number){
  positive(seconds,'模拟秒数');if(this.paused||!seconds)return
  this.leftover+=seconds;const n=Math.floor((this.leftover+1e-9)/DT);if(!n)return
  this.leftover=Math.max(0,this.leftover-n*DT)
  for(let i=0;i<n;i++){
   this.p.step();const values=this.p.values();this.evaluate(values);
   if(this.p.t%60===0)this.addFrame(values)
  }
  this.cached=null
 }
 private log(type:SimEvent['type'],title:string,description:string,assetId?:string,sensorId?:string){
  this.events.push({id:'E'+(++this.seq),time:this.p.t,title,description,type,assetId,sensorId});trimEvents(this.events)
 }
 private evaluate(values:Record<string,boolean|number>){
  const p=this.p;
  for(const r of RULES){
   const a=this.active.get(r.key);const raw=r.id==='DO01A'?p.doA:r.id==='DO01C'?p.doB:values[r.id];if(raw===undefined)continue
   const v=Number(raw), onset=alarmOn(r,v), normal=r.direction==='high'?v<=r.off:v>=r.off;
   if(!a){
    this.settling.delete(r.key);if(!onset){this.onset.delete(r.key);continue}
    const persistence=(this.onset.get(r.key)??0)+DT;this.onset.set(r.key,persistence);
    if(persistence<r.wait)continue
    const sensor=this.sensorMap.get(r.id), device=this.deviceMap.get(r.id);
    const alarm:SimAlert={id:r.key+'@'+p.t,key:r.key,sensorId:r.id,sensorIds:[r.id,...(r.related??[])],
      stationId:sensor?String(sensor.stationId??''):'',assetId:r.asset,position:position(sensor?.position??device?.position),
      title:r.title,desc:r.meaning,suggestion:r.action,level:r.level,active:true,acknowledged:false,startedAt:p.t,resolvedAt:null,observedValue:raw,threshold:r.on,unit:typeof raw==='boolean'?'':sensor?.unit||OUT_UNITS[r.id]||'mg/L',thresholdSource:r.basis}
    this.active.set(r.key,alarm);this.records.push(alarm);this.onset.delete(r.key);this.log('alarm',r.title,r.meaning,r.asset,r.id)
    if(this.records.length>100){const old=this.records.findIndex(x=>!x.active);if(old>=0)this.records.splice(old,1)}
   }else{
    if(!normal){this.settling.delete(r.key);continue}
    const recovery=(this.settling.get(r.key)??0)+DT;this.settling.set(r.key,recovery);if(recovery<r.settle)continue
    a.active=false;a.resolvedAt=p.t;this.active.delete(r.key);this.settling.delete(r.key);this.onset.delete(r.key);
    this.log('recovery','已恢复 · '+r.title,'达到恢复线，且已持续一个仿真复归延时。',a.assetId,a.sensorId)
   }
  }
 }
 acknowledge(id:string):boolean{
  const a=this.records.find(x=>x.id===id);if(!a||!a.active||a.acknowledged)return false
  a.acknowledged=true;this.log('acknowledge','已确认 · '+a.title,'确认表示已看到提示，不改变设备或工艺状态。',a.assetId,a.sensorId);this.cached=null;return true
 }
 private summary():SimSummary{
  const p=this.p;
  return {inflow:p.inlet,outflow:p.qOut,processFlow:p.qProc,demandedFlow:p.requested,upstreamHeldFlow:p.held,returnFlow:p.qRet,
   inletCOD:p.rawCOD,effluentCOD:p.cod,effluentNH3:p.nh,effluentTN:p.tn,effluentTP:p.tp,doA:p.doA,doB:p.doB,eqLevel:p.level,
   eqVolume:p.v,treatedVolume:p.total,inletCODLoad:p.inlet*p.rawCOD/1000,activeAlerts:this.active.size,eqCOD:p.eqCOD,eqNH3:p.eqNH3,
   aerationA:p.airA,aerationB:p.airB}
 }
 private addFrame(values=this.p.values()){
  const s=this.summary();if(this.p.t<=0)s.treatedVolume=0;const frame={...values,...s,DO01A:s.doA,DO01C:s.doB};
  this.frames.push({time:this.p.t,values:frame});while(this.frames[0].time<this.p.t-SIX_HOURS)this.frames.shift()
 }
 /** Immutable samples: relative seconds; bools are 0/1; supports all signal IDs, summary keys and leading-zone DO01A/C. */
 history(id:string):HistoryPoint[]{
  return this.frames.filter(f=>Object.hasOwn(f.values,id)).map(f=>({time:f.time,value:Number(f.values[id])}))
 }
 private reading(meta:SensorInput,values:Record<string,boolean|number>,levels:Map<string,Level>):SensorReading{
  const id=meta.id,val=values[id],has=val!==undefined&&(typeof val==='boolean'||hasNum(val));
  const isSwitch=meta.unitStatus==='not-applicable-switch'||meta.valueKind==='boolean'||/^LS(HH|LL)/.test(id);
  const span=meta.designRange;const designRange:[number,number]|null=!isSwitch&&Array.isArray(span)&&span.length===2&&span.every(hasNum)?[span[0],span[1]]:null
  const unit=isSwitch?'':meta.unit||OUT_UNITS[id]||'',mode=has?signalModel(id):'unknown';
  const rangeClass=isSwitch?'switch':designRange?'verified':'unspecified';
  return {id,stationId:String(meta.stationId??''),assetId:meta.assetId||'',value:has?val:null,unit,precision:precision(id,unit),status:!has?'unavailable':levels.get(id)||'normal',
   quality:has?'simulated':'unavailable',simulated:true,source:SOURCES[mode]+sourceNote(id),modelBasis:mode,designRange,rangeClass,limits:LIMITS[id]??null}
 }
 private equipment(){
  const all:Record<string,EquipmentState>=Object.create(null),p=this.p;
  for(const d of this.devices){
   const id=d.id;let state:EquipmentState['state']='static',factor=0;
   if(id==='05A_DIFFUSER_GROUP'||id==='05B_DIFFUSER_GROUP'){
    factor=id[2]==='A'?p.airA:p.airB;state=factor?'running':'fault'
   }else if(/^PR01[A-D]$|^CL01[AB](_ScraperArms)?$|^F[LM]0[1-3][AB](_Submerged)?$/.test(id)){
    state='running';factor=1
   }else if(/^A22_P02[ABC]$/.test(id)){
    const duty=id.endsWith('A')?p.qProc>0:id.endsWith('B')?p.qProc>DESIGN.oneLineLimit:false;
    factor=duty?clamp(p.qProc/((p.qProc>DESIGN.oneLineLimit?2:1)*DESIGN.oneLineLimit),0,1):0;state=duty?'running':'standby'
   }
   all[id]={state,factor}
  }
  return all
 }
 snapshot():SimulationSnapshot{
  if(this.cached)return this.cached
  const levels=new Map<string,Level>();for(const a of this.active.values())for(const id of a.sensorIds)if(levels.get(id)!=='critical')levels.set(id,a.level);
  const values=this.p.values(),readings:Record<string,SensorReading>=Object.create(null);for(const m of this.sensors)readings[m.id]=this.reading(m,values,levels)
  const p=this.p,equipmentReadings:Record<string,SensorReading>=Object.create(null)
  // These two physical instrument IDs belong to the separate 110-device registry, not to 49 reported station channels.
  for(const [id,assetId,value] of [['DO01A','05A',p.doA],['DO01C','05B',p.doB]] as const){
   equipmentReadings[id]={id,assetId,stationId:'',value,unit:'mg/L',precision:2,status:levels.get(id)||'normal',quality:'simulated',simulated:true,modelBasis:'response',
    designRange:[0,10],rangeClass:'verified',limits:LIMITS[id],source:'教学仿真｜氧化沟好氧区估算。DO01 来自设备台账，附录 B-1 量程 0–10 mg/L，好氧目标 1.5–2.5 mg/L；不计入49个站点通道。'}
  }
  const summary=this.summary(),alerts=this.records.slice().reverse().map(a=>({...a,sensorIds:[...a.sensorIds],position:position(a.position)}))
  this.cached={time:p.t,scenario:p.scenario,speed:this.speed,paused:this.paused,simulated:true,source:'教学仿真',readings,equipmentReadings,alerts,summary,
   equipment:this.equipment(),events:this.events.slice().reverse().map(e=>({...e})),
   dynamicState:{flowFactor:p.qProc/(BASE+20),aerationA:p.airA,aerationB:p.airB,clarifierFactor:1,
    pumpFactor:p.qProc/(BASE+20),waterLevelFactor:norm(p.v/DESIGN.eqWorking),alarmAssetIds:[...new Set([...this.active.values()].map(a=>a.assetId))],scenario:p.scenario}
  };return freezeTree(this.cached)
 }
 getReading(id:string):SensorReading|undefined{const s=this.snapshot();return s.readings[id]??s.equipmentReadings[id]}
 /** Conservation verification for the explicitly modelled equalization control volume; not a whole-plant pollutant balance. */
 diagnostics(){
  const p=this.p;return {initialWorkingStorage:this.initial.volume,workingStorage:p.v,admittedVolume:p.admittedVolume,returnedVolume:p.returnedVolume,
   pumpedVolume:p.pumpedVolume,upstreamHeldVolume:p.heldVolume,requestedVolume:p.requestedVolume,
   storageResidual:p.v-this.initial.volume-p.admittedVolume-p.returnedVolume+p.pumpedVolume,
   demandResidual:p.requestedVolume-p.heldVolume-p.admittedVolume,
   codResidualKg:p.codMass-this.initial.codKg-p.codInKg-p.codRetKg+p.codDrawKg,
   nhResidualKg:p.nhMass-this.initial.nhKg-p.nhInKg-p.nhRetKg+p.nhDrawKg}
 }
}
