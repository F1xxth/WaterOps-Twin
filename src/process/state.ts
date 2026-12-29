import type {SimulationSnapshot,ScenarioId} from '../simulation/types.ts'
import {DESIGN,SCENARIOS} from '../simulation/types.ts'
import type {Sensor,V3} from '../schema.ts'

export type ProcessMode='hidden'|'operate'|'tour'
export type RouteKind='water'|'return'|'sludge'|'air'|'chemical'
export type RouteSample='inlet'|'process'|'outlet'|'return'|'air-a'|'air-b'|'aux'
export type FocusKey='storm'|'aeration-fault'|'cod-shock'|'outlet'|'inlet'|'eq'|'biology'|'sludge'
export type Disturbance=Exclude<ScenarioId,'normal'>
export type Phase='normal'|'input'|'storage'|'response'|'downstream'|'recovering'|'recovered'
export type RouteSpec={id:string;from:string;to:string;kind:RouteKind;sample:RouteSample;chapters:number[];bend?:number}
export type VisualLabel={id:string;anchorId:string;title:string;value:string;hint:string;level:'quiet'|'active'|'warning'|'ok';gauge?:number;ring?:boolean}
export type ProcessPresentation={scenario:ScenarioId;context:ScenarioId;phase:Phase;title:string;summary:string;detail:string;labels:VisualLabel[];focus?:FocusKey;eventAt:number|null;recovery:boolean;alertActive:boolean}
export const colorByKind:Record<RouteKind,string>={water:'#77dedc',return:'#b4c9eb',sludge:'#dbaf80',air:'#c3def0',chemical:'#dfceed'}
const route=(from:string,to:string,kind:RouteKind,sample:RouteSample,chapters:number[],bend=0):RouteSpec=>({id:from+'-'+to,from,to,kind,sample,chapters,bend})
/** Diagram topology, never surveyed pipe routing. Parallel paths intentionally do not infer individual branch flows. */
export const ROUTES:readonly RouteSpec[]=Object.freeze([
 route('01','02','water','inlet',[0,1]),
 route('02','03A','water','inlet',[1],2),route('02','03B','water','inlet',[1],-2),
 route('03A','22','water','process',[1,2],2),route('03B','22','water','process',[1,2],-2),
 route('22','04A','water','process',[1,2],-2),route('22','04B','water','process',[1,2],3),
 route('04A','05A','water','process',[2]),route('04B','05B','water','process',[2]),
 route('05A','06A','water','process',[2,3]),route('05B','06B','water','process',[2,3],-6),
 route('06A','07','water','process',[3,4],3),route('06B','07','water','process',[3,4],-2),
 route('07','08A','water','process',[4]),route('07','08B','water','process',[4],2),
 route('08A','09','water','process',[4],-1),route('08B','09','water','process',[4],2),
 route('09','10','water','outlet',[4,5],2),
 route('05A','04A','return','return',[2],-6),route('05B','04B','return','return',[2],6),
 route('06A','17','return','return',[3],-3),route('06B','17','return','return',[3],3),
 route('17','04A','return','return',[3],-4),route('17','04B','return','return',[3],5),
 route('17','20A','sludge','aux',[6],-4),route('17','20B','sludge','aux',[6],4),
 route('20A','12','sludge','aux',[6],2),route('20B','12','sludge','aux',[6],-2),
 route('12','11','sludge','aux',[6]),route('11','21','return','return',[6],3),
 route('21','03A','return','return',[6],-3),route('21','03B','return','return',[6],3),
 route('14','05A','air','air-a',[2],2),route('14','05B','air','air-b',[2],-3),
 route('15','07','chemical','aux',[4],2),
])
export const TOUR_FLOW=Object.freeze([
 {title:'进水 → 格栅 → 沉砂',detail:'青色箭头表示主水线；提升泵克服水位高差。',anchors:['01','02'],cut:undefined},
 {title:'沉砂 → 双格调节 → 提升',detail:'调节池缓冲来水，泵组供给双列生化；箭头不是地埋管线。',anchors:['02','03A','03B','22'],cut:undefined},
 {title:'缺氧 → 氧化沟 · 内回流',detail:'青色为主水，浅蓝为回流、供气支线；微孔曝气与潜水推流独立。',anchors:['04A','05A','05B'],cut:'oxidation' as const},
 {title:'二沉池 → 清水 / 回流泥',detail:'固定桥不转，水下刮臂向中央集泥；回流泥补充生化菌量。',anchors:['06A','06B','17'],cut:'clarifier' as const},
 {title:'混合 → 絮凝 → 沉淀 → 砂滤',detail:'淡紫示意投药；絮体沉降，石英砂截留残余颗粒。',anchors:['07','08A','09'],cut:'mixing' as const},
 {title:'砂滤 → 紫外 → 计量出水',detail:'UV灯在水下；仅示意工艺，未计算紫外剂量。',anchors:['09','10'],cut:'uv' as const},
 {title:'剩余污泥 → 浓缩 → 脱水',detail:'暖棕为泥线、浅蓝为滤液回流；泥饼外运，滤液返回调节池。',anchors:['20A','12','11','21'],cut:'interior-sludge' as const},
])
export const clamp01=(v:number)=>Math.max(0,Math.min(1,v))
const fmt=(n:number,d=0)=>Number.isFinite(n)?n.toFixed(d):'—'
const active=(s:SimulationSnapshot,id:string)=>s.alerts.some(a=>a.sensorId===id&&a.active)
const exactStatus=(s:SimulationSnapshot,id:string)=>s.readings[id]?.status??s.equipmentReadings[id]?.status??'unavailable'
const level=(s:SimulationSnapshot,id:string):VisualLabel['level']=>['warning','critical'].includes(exactStatus(s,id))||active(s,id)?'warning':'ok'
const lastDisturbance=(s:SimulationSnapshot):{context:ScenarioId;at:number|null}=>{
 if(s.scenario!=='normal'){const e=s.events.find(e=>e.type==='scenario'&&SCENARIOS.find(x=>x.id===s.scenario)?.label===e.title);return {context:s.scenario,at:e?.time??s.time}}
 const e=s.events.find(e=>e.type==='scenario'&&SCENARIOS.some(v=>v.id!=='normal'&&v.label===e.title))
 return {context:SCENARIOS.find(v=>v.label===e?.title)?.id??'normal',at:e?.time??null}
}
export function presentSimulation(s:SimulationSnapshot|null):ProcessPresentation{
 if(!s)return {scenario:'normal',context:'normal',phase:'normal',title:'日常运行',summary:'工艺流向示意',detail:'非真实运行数据。',labels:[],eventAt:null,recovery:false,alertActive:false}
 const q=s.summary,{context,at}=lastDisturbance(s),recovering=s.scenario==='normal'&&context!=='normal',flow=q.processFlow
 const result:ProcessPresentation={scenario:s.scenario,context,phase:'normal',title:'日常运行',summary:'青色流向 · 厂区主水线',detail:'箭头速度为工艺通量示意，不代表实际管内流速。',labels:[],eventAt:at,recovery:recovering,alertActive:s.alerts.some(a=>a.active)}
 if(context==='aeration-fault'){
   const airA=q.aerationA,airB=q.aerationB,aLow=q.doA<DESIGN.aerobicLow
   const lag=q.effluentNH3>DESIGN.effluentDay.nh3,doAlert=active(s,'DO01A'),outAlert=active(s,'OUT-NH3N')
   result.phase=recovering?(aLow||doAlert||outAlert||lag?'recovering':'recovered'):(airA<.05?(aLow||doAlert?'response':'input'):'response')
   if(!recovering&&lag&&aLow)result.phase='downstream'
   result.title=recovering?'撤去曝气故障 · 恢复过程':'A沟供气中断'
   result.summary=airA<.05?'A沟停止供气 · B沟保持供气':aLow?'供气已恢复 · A沟溶解氧尚低':recovering?'A沟供气已恢复 · 观察下游氨氮':'A/B供气状态对照'
   result.detail=doAlert?'DO01A 已按仿真阈值触发告警。氨氮响应有滞后。':aLow?'好氧 DO 低于设计目标下限，报警还需判定持续时间。':recovering?(lag?'供气恢复后出水氨氮仍需时间下降。':'撤扰后供气与DO已恢复至目标附近；继续观察出水。'):'供气停止先发生，DO下降和出水氨氮随后响应。'
   result.focus='aeration-fault'
   const air=(v:number)=>v<.05?'停止供气':v<.95?'供气恢复中':'正常供气'
   result.labels=[
    {id:'oxygen-a',anchorId:'DO01A',title:'A沟 · '+air(airA),value:fmt(q.doA,2)+' mg/L DO',hint:doAlert?'DO仿真报警':aLow?'好氧DO低于目标':airA<.05?'供气故障，DO随后变化':'好氧区估算',level:airA<.05||aLow||doAlert?'warning':'ok',gauge:clamp01(airA),ring:true},
    {id:'oxygen-b',anchorId:'DO01C',title:'B沟 · '+air(airB),value:fmt(q.doB,2)+' mg/L DO',hint:'独立供气对照',level:airB<.05||q.doB<DESIGN.aerobicLow?'warning':'ok',gauge:clamp01(airB),ring:true},
    {id:'nitrogen-outlet',anchorId:'OUT-NH3N',title:'末端氨氮 · 滞后响应',value:fmt(q.effluentNH3,2)+' mg/L',hint:outAlert?'出水仿真告警':'出水模型读数',level:level(s,'OUT-NH3N'),ring:outAlert},
   ]
 }else if(context==='storm'){
   const inputHigh=q.inflow>DESIGN.peakSeasonDay/24,storageWarn=q.eqLevel>=DESIGN.eqHigh,held=q.upstreamHeldFlow>1,stored=q.eqLevel>DESIGN.eqLow+(DESIGN.eqHigh-DESIGN.eqLow)*.5+.15
   result.phase=recovering?(inputHigh||storageWarn||held||q.eqLevel>98.55||result.alertActive?'recovering':'recovered'):(storageWarn||held||stored?'storage':'input')
   result.title=recovering?'雨量回落 · 调蓄恢复':'暴雨高流量'
   result.summary='进水 '+fmt(q.inflow)+' m³/h · 生化送水 '+fmt(flow)+' m³/h'
   result.detail=held?'超过当前调蓄接纳能力的来水暂缓调入，不表示池体溢流。':storageWarn?'调节池液位达到设计预警标高，继续受生化送水上限约束。':'来水变化与后续生化段通量不同；有盖调节池的标高仅以示意量条呈现。'
   result.focus='storm'
   const fraction=clamp01((q.eqLevel-DESIGN.eqLow)/(DESIGN.eqHigh-DESIGN.eqLow))
   result.labels=[
    {id:'inlet-flow',anchorId:'FIT01',title:'进水 · FIT01',value:fmt(q.inflow)+' m³/h',hint:held?'有待调入来水':inputHigh?'旺季流量以上':'进水仿真值',level:level(s,'FIT01')==='warning'||inputHigh?'warning':'active',ring:true},
    {id:'eq-a',anchorId:'LIT02A',title:'调节池 A · 有盖',value:fmt(q.eqLevel,2)+' m',hint:'共同调蓄液位 · 示意',level:storageWarn?'warning':'active',gauge:fraction,ring:true},
    {id:'eq-b',anchorId:'LIT02B',title:'调节池 B · 有盖',value:fmt(q.eqLevel,2)+' m',hint:'共同调蓄液位 · 示意',level:storageWarn?'warning':'active',gauge:fraction},
    {id:'process-flow',anchorId:'FIT02',title:'生化送水 · FIT02',value:fmt(flow)+' / '+DESIGN.bioLimit+' m³/h',hint:'双列总送水上限',level:flow>DESIGN.bioLimit*.97?'warning':'ok',gauge:clamp01(flow/DESIGN.bioLimit),ring:flow>DESIGN.bioLimit*.97},
   ]
 }else if(context==='cod-shock'){
   const inletHigh=q.inletCOD>500,eqHigh=q.eqCOD>DESIGN.influent.cod*1.18,outHigh=q.effluentCOD>DESIGN.effluentDay.cod
   result.phase=recovering?(inletHigh||eqHigh||outHigh||result.alertActive?'recovering':'recovered'):(outHigh?'downstream':eqHigh?'storage':'input')
   result.title=recovering?'撤去有机冲击 · 恢复过程':'进水 COD 冲击'
   result.summary='进水 '+fmt(q.inletCOD)+' → 调节 '+fmt(q.eqCOD)+' → 出水 '+fmt(q.effluentCOD)+' mg/L'
   result.detail='色带是各有模型读数节点的COD相对负荷示意；不是实际水体颜色。中段无单独COD观测，末端变化有滞后。'
   result.focus='cod-shock'
   result.labels=[
    {id:'cod-inlet',anchorId:'AIT01-COD',title:'进水 COD',value:fmt(q.inletCOD)+' mg/L',hint:'进水模型读数',level:inletHigh?'warning':'active',ring:true},
    {id:'cod-eq',anchorId:'LIT02A',title:'调节混合 COD',value:fmt(q.eqCOD)+' mg/L',hint:'调节池模型估算 · 非测点',level:eqHigh?'warning':'active',ring:eqHigh},
    {id:'cod-outlet',anchorId:'OUT-COD',title:'出水 COD',value:fmt(q.effluentCOD)+' mg/L',hint:outHigh?'高于设计日目标': '末端模型读数 · 滞后',level:level(s,'OUT-COD')==='warning'||outHigh?'warning':'ok',ring:outHigh},
   ]
 }
 return result
}
export function pathsFor(mode:ProcessMode,p:ProcessPresentation,chapter:number):RouteSpec[]{
 if(mode==='hidden')return []
 if(mode==='tour')return ROUTES.filter(r=>r.chapters.includes(chapter))
 const c=p.context
 if(c==='storm')return ROUTES.filter(r=>r.kind==='water'&&['01-02','02-03A','02-03B','03A-22','03B-22','22-04A','22-04B'].includes(r.id))
 if(c==='aeration-fault')return ROUTES.filter(r=>r.kind==='air'||['04A-05A','04B-05B','05A-06A','05B-06B','09-10'].includes(r.id))
 if(c==='cod-shock')return ROUTES.filter(r=>r.kind==='water')
 return ROUTES.filter(r=>r.kind==='water')
}
/** Visual emphasis only: opacity conveys narrative priority, not a measured flow split. */
export function emphasisFor(r:RouteSpec,p:ProcessPresentation,mode:ProcessMode,s:SimulationSnapshot|null):number{
 if(mode==='tour'||p.context==='normal')return .82
 if(p.context==='aeration-fault')return r.kind==='air'?1:r.id==='09-10'?((p.phase==='downstream'||p.recovery) ? .65 : .22):.34
 if(p.context==='storm')return r.id==='01-02'?1:r.sample==='inlet'?.87:r.from==='22'?.45:.73
 if(p.context==='cod-shock')return r.sample==='inlet'?1:['03A','03B','22'].includes(r.from)?((s&&s.summary.eqCOD>DESIGN.influent.cod*1.18) ? .88 : .56):r.sample==='outlet'?((p.phase==='downstream'||p.recovery) ? .78 : .28):.25
 return .68
}
export function speedFor(r:RouteSpec,s:SimulationSnapshot|null,mode:ProcessMode):number{
 if(mode!=='operate'||!s)return .8
 const q=s.summary,base=DESIGN.averageDay/24
 const factor=r.sample==='inlet'?q.inflow/base:r.sample==='process'?q.processFlow/base:r.sample==='outlet'?q.outflow/base:r.sample==='air-a'?q.aerationA:r.sample==='air-b'?q.aerationB:r.sample==='return'?q.returnFlow/base:1
 return Math.max(0,Math.min(2.1,Number.isFinite(factor)?factor:0))
}
export function colorFor(r:RouteSpec,s:SimulationSnapshot|null,mode:ProcessMode,p:ProcessPresentation):string{
 if(mode!=='operate'||!s)return colorByKind[r.kind]
 const q=s.summary
 if(r.sample==='air-a'&&q.aerationA<.05)return '#eab56e'
 if(p.context==='storm'&&r.sample==='inlet'&&q.inflow>DESIGN.peakSeasonDay/24)return '#83dffc'
 if(p.context==='cod-shock'&&r.sample==='inlet'&&q.inletCOD>500)return '#f0bc6c'
 if(p.context==='cod-shock'&&r.sample==='process'&&['03A','03B','22'].includes(r.from)&&q.eqCOD>DESIGN.influent.cod*1.18)return '#e4c48a'
 // Only the terminal node conveys outflow COD; intermediate treatment paths have no independent COD values.
 return colorByKind[r.kind]
}
export function facilityAnchors(labels:readonly Sensor[]){const m=new Map<string,V3>();for(const l of labels){if(l.position.length===3&&l.position.every(Number.isFinite))m.set(l.id,[...l.position] as V3)}return m}
