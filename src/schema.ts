export type V3 = [number, number, number]
export type Box = { min: V3; max: V3 }
export type Part = { id: string; kind: string; label?: string; name?: string; url: string; bytes?: number; triangles?:number; defaultVisible?: boolean }
export type Pose = { id?: string; name?:string; label?:string; position: V3; target: V3; fov?: number }
export type Sensor = { id: string; name?:string; label?:string; kind?:string; position:V3; assetId?:string; signalType?:string; unit?:string; source?:string; [key:string]:unknown }
export type Look = { id?: string; name?:string; label?:string; [key:string]:unknown }
export type Manifest = { version:number; units:string; axis:string; parts:Part[]; siteBounds?:Box; bounds?:Box; camera?:Pose; cameras?:Record<string,Pose>|Pose[]; sensorsUrl?:string; sensors?:Sensor[]; labels?:Sensor[]; looks?:Record<string,Look>|Look[]; stats?:Record<string,unknown>; [key:string]:unknown }
export const isV3=(v:unknown):v is V3=>Array.isArray(v)&&v.length===3&&v.every(Number.isFinite)
export const isBox=(b?:Box):b is Box=>!!b&&isV3(b.min)&&isV3(b.max)&&b.max.every((v,i)=>v>=b.min[i])
export const isPose=(p:unknown):p is Pose=>!!p&&typeof p==='object'&&isV3((p as Pose).position)&&isV3((p as Pose).target)
export const isSensor=(r:unknown): r is Sensor=>!!r&&typeof r==='object'&&typeof (r as Sensor).id==='string'&&isV3((r as Sensor).position)
export const validateManifest=(raw:unknown):Manifest=>{
 const m=raw as Manifest;
 if(!m||m.units!=='m'||m.axis!=='Y-up'||!Array.isArray(m.parts)||!m.parts.length||m.parts.some(p=>!p||!p.id||!p.url)||new Set(m.parts.map(p=>p.id)).size!==m.parts.length)throw Error('资产清单缺少分层模型，或坐标格式不受支持。');
 return m
}
export const cameraNames:Record<string,string>={hero:'全厂总览',overview:'全厂总览',reverse:'背向全景',detail:'工艺近景',river:'沿河视角',riverbank:'河岸视角',walk:'厂内平视'}
export const layerNames:Record<string,string>={site:'厂区与构筑物',equipment:'工艺设备',water:'池面与水体',landscape:'山水与植被'}
export function keyed<T extends {id?:string}>(v:T[]|Record<string,T>|undefined): Array<[string,T]> { return Array.isArray(v)?v.map((x,i)=>[x.id??String(i),x]):Object.entries(v??{}) }
export const displaySensor=(s:Sensor)=>s.name||s.label||s.id
export function safeAssetUrl(ref:string,base:string):string {
 const u=new URL(ref,base);
 if(u.origin!==location.origin) throw Error('资产不在当前本地站点：'+ref);
 return u.href
}
export type Quality='economy'|'balanced'|'detail'
export type NavMode='orbit'|'walk'
export interface Loading {stage:'manifest'|'assets'|'preparing'|'done';bytes:number;total:number;parts:number;count:number;label:string}
export interface Stats {fps:number|null;frameMs:number|null;triangles:number;calls:number;pixelRatio:number;gpu:string;heading:number;dpr:number}
