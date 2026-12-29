/** Educational digital twin only. Public time coordinates are simulated seconds relative to a reset. */
export type ScenarioId = 'normal' | 'storm' | 'aeration-fault' | 'cod-shock'
export type Status = 'normal' | 'warning' | 'critical' | 'unavailable'
export type Level = 'warning' | 'critical'
export type SourceClass = 'balance' | 'response' | 'illustrative' | 'contact' | 'unknown'
export type SensorInput = { id:string; assetId?:string; stationId?:unknown; unit?:string; designRange?:unknown; valueKind?:unknown; unitStatus?:unknown; [k:string]:unknown }
export type EquipmentInput = { id:string; assetId?:string; position?:unknown; [k:string]:unknown }
export type Limit = { low?:number; high?:number; basis:string }
export interface SensorReading {
  id:string; stationId:string; assetId:string; value:number|boolean|null; unit:string; precision:number;
  status:Status; quality:'simulated'|'unavailable'; simulated:true; source:string; modelBasis:SourceClass;
  designRange:[number,number]|null; rangeClass:'verified'|'switch'|'unspecified'; limits:Limit|null;
}
export interface SimAlert {
  id:string; key:string; sensorId:string; sensorIds:string[]; stationId:string; assetId:string;
  position?:[number,number,number]; title:string; desc:string; suggestion:string; level:Level; active:boolean;
  acknowledged:boolean; startedAt:number; resolvedAt:number|null; observedValue:number|boolean; threshold:number; unit:string; thresholdSource:string;
}
export interface SimEvent { id:string; time:number; title:string; description:string; type:'scenario'|'alarm'|'recovery'|'acknowledge'; assetId?:string; sensorId?:string }
export interface EquipmentState {state:'running'|'standby'|'fault'|'static'; factor:number}
export interface SimSummary {
  /** Volumetric fluxes, m³/h. FIT05 is final plant outflow after internal takeoffs. */
  inflow:number; outflow:number; processFlow:number; demandedFlow:number; upstreamHeldFlow:number; returnFlow:number;
  inletCOD:number; effluentCOD:number; effluentNH3:number; effluentTN:number; effluentTP:number;
  /** Aerobic leading zones in oxidation ditches 05A/B (not anoxic DO02A/B). mg/L. */
  doA:number; doB:number; eqLevel:number; eqVolume:number; treatedVolume:number; inletCODLoad:number;
  activeAlerts:number; eqCOD:number; eqNH3:number; aerationA:number; aerationB:number;
}
export interface SimDynamics {flowFactor:number; aerationA:number; aerationB:number; clarifierFactor:number; pumpFactor:number; waterLevelFactor:number; alarmAssetIds:string[]; scenario:ScenarioId}
export interface SimulationSnapshot {
  time:number; scenario:ScenarioId; speed:number; paused:boolean; simulated:true;
  readings:Record<string,SensorReading>; equipmentReadings:Record<string,SensorReading>; alerts:SimAlert[]; summary:SimSummary; dynamicState:SimDynamics;
  events:SimEvent[]; equipment:Record<string,EquipmentState>; source:'教学仿真'
}
export interface HistoryPoint {time:number; value:number}
export const SCENARIOS:ReadonlyArray<{id:ScenarioId; label:string; description:string}> = Object.freeze([
  {id:'normal',label:'日常运行',description:'双列运行，来水有平缓日变化。切回后仅撤去扰动，池内蓄水和水质逐步恢复。'},
  {id:'storm',label:'暴雨高流量',description:'外部来水在约十分钟内接近最大时工况并被雨水稀释。先看 FIT01，再看调节池与受限的 FIT02。'},
  {id:'aeration-fault',label:'A 沟曝气故障',description:'模拟 A 沟供气中断，B 沟保持供气；好氧区 DO 先降，下游氨氮滞后响应。'},
  {id:'cod-shock',label:'进水 COD 冲击',description:'流量无突增、有机负荷上升。调节池混合削峰，氧需求和出水指标先后变化。'},
])
/** Original design targets (not operating observations or instrument spans). */
export const DESIGN = Object.freeze({
 averageDay:10000, peakSeasonDay:13000, maxHour:833.33, bioLimit:650, oneLineLimit:325,
 eqArea:360, eqDead:360, eqWorking:2016, eqLow:95.5, eqHigh:101.1, eqHold:101.25,
 anoxicVolume:3200, ditchVolume:8484.96, rasRatio:.8, nrRatio:2,
 influent:{cod:350,nh3:35,tn:40,tp:4}, effluentDay:{cod:50,nh3:5,tn:15,tp:.5},
 effluentInstant:{cod:75,nh3:10,tn:20,tp:1}, aerobicLow:1.5, aerobicHigh:2.5, anoxicUpper:.5,
})
