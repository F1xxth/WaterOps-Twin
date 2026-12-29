import type {ReactNode} from 'react'
import type {SensorReading} from './simulation'
export type Experience='loading'|'intro'|'menu'|'tour'|'explore'|'operate'
export type IconName='mark'|'pin'|'layers'|'sliders'|'help'|'chevron'|'orbit'|'walk'|'reset'|'expand'|'close'|'frame'|'search'|'check'|'target'|'play'|'pause'|'prev'|'next'|'eye'|'eyeoff'|'tour'|'explore'|'operate'|'cut'|'back'
const paths:Record<IconName,ReactNode>={
mark:<path d="M2 13c3.8 0 5-7.2 8.5-7.2s4.2 6.7 8 6.7H22M2 17c4.8 0 6.1-7.2 10-7.2s4.2 6.6 8.7 6.6H22M2 20.5c4 0 6.6-5.2 10.5-5.2s5.4 4.6 9.5 4.6"/>,
pin:<><path d="M19 10c0 5-7 11-7 11S5 15 5 10a7 7 0 1 1 14 0Z"/><circle cx="12" cy="10" r="2.4"/></>,
layers:<path d="m3 8 9-5 9 5-9 5-9-5Zm0 4 9 5 9-5M3 16l9 5 9-5"/>,
sliders:<><path d="M3 7h7m4 0h7M3 17h11m4 0h3"/><circle cx="12" cy="7" r="2"/><circle cx="16" cy="17" r="2"/></>,
help:<><circle cx="12" cy="12" r="9"/><path d="M9 9.1a3 3 0 0 1 6 .4c0 2.1-3.1 2.4-3.1 4.7m.1 2.8h.01"/></>,chevron:<path d="m8 10 4 4 4-4"/>,
orbit:<><ellipse cx="12" cy="12" rx="10" ry="5" transform="rotate(-26 12 12)"/><circle cx="12" cy="12" r="3"/></>,
walk:<><circle cx="14" cy="4.4" r="1.8"/><path d="m5.6 12 4.5-4 3 .6 2.4 4 3.6 1.2m-7.6-4.6-1.4 5.2-2.4 6m2.8-6 4.6 2.6.8 3.8"/></>,
reset:<path d="M4 10a8.3 8.3 0 1 1 .7 6m-.8-11v5h5"/>,expand:<path d="M8 3H3v5m13-5h5v5M3 16v5h5m13-5h5v-5"/>,close:<path d="m6 6 12 12M18 6 6 18"/>,
frame:<><path d="M3 7V4h4m10 0h4v3M3 17v3h4m10 0h4v-3"/><circle cx="12" cy="12" r="3"/></>,
search:<><circle cx="10.5" cy="10.5" r="6"/><path d="m15 15 5 5"/></>,check:<path d="m4.5 12.5 4.5 4.2 10.4-10"/>,
target:<><circle cx="12" cy="12" r="6.5"/><path d="M12 2v5m0 10v5M2 12h5m10 0h5"/></>,
play:<path d="m8 5 13 7-13 7Z"/>,pause:<path d="M9 5v14M15 5v14" strokeWidth="3"/>,prev:<path d="m17 6-9 6 9 6M5 5v14"/>,next:<path d="m7 6 9 6-9 6M19 5v14"/>,
eye:<><path d="M2 12s4.3-6 10-6 10 6 10 6-4.3 6-10 6-10-6-10-6Z"/><circle cx="12" cy="12" r="2"/></>,eyeoff:<path d="m3 3 18 18M3 12s3.5-5.4 8-5.8M6 16a10 10 0 0 0 6 2c5.7 0 10-6 10-6s-1.7-2.7-5-4.5"/>,
tour:<><rect x="3" y="5" width="18" height="14" rx="2"/><path d="m10 9 5 3-5 3Z"/></>,explore:<><circle cx="12" cy="12" r="9"/><path d="m15.8 8.2-2.1 5.5-5.5 2.1 2.1-5.5Z"/></>,operate:<path d="M3 18V6m0 12h18M5 14l4-6 4 4 4-5 4 2"/>,cut:<><path d="m3 8 9-5 9 5v9l-9 4-9-4ZM3 8l9 5 9-5M12 13v8"/><path strokeDasharray="2 2" d="m3 12 9 5 9-5"/></>,back:<path d="m14 6-6 6 6 6M8 12h12"/>
}
export function Icon({name,size=19}:{name:IconName;size?:number}){return <svg width={size} height={size} viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round">{paths[name]}</svg>}
export function Tool({icon,title,onClick,active=false,disabled=false,children,testId}:{icon:IconName;title:string;onClick:()=>void;active?:boolean;disabled?:boolean;children?:ReactNode;testId?:string}){return <button type="button" className={'tool '+(active?'active':'')} onClick={onClick} title={title} aria-label={title} aria-pressed={active} disabled={disabled} data-testid={testId}><Icon name={icon}/>{children}</button>}
export const num=(x:unknown,d=1)=>typeof x==='number'&&Number.isFinite(x)?Number(x.toFixed(d)).toLocaleString('zh-CN'):'—'
export const statusName:Record<string,string>={normal:'正常',warning:'预警',critical:'异常',unavailable:'暂无模型映射'}
export const readText=(r?:SensorReading)=>!r||r.value==null?'—':typeof r.value==='boolean'?(r.value?'触发':'未触发'):num(r.value,r.precision??1)
export const timeText=(v=0)=>{const n=Math.max(0,Math.floor(v));return (Math.floor(n/86400)?'第'+(Math.floor(n/86400)+1)+'日 ':'')+[Math.floor(n%86400/3600),Math.floor(n%3600/60),n%60].map(v=>String(v).padStart(2,'0')).join(':')}
export const modeCards=[{id:'tour',icon:'tour',label:'观赏模式',body:'循水而行，沿工艺路线自动漫游。'},{id:'explore',icon:'explore',label:'自由探索',body:'漫步厂区，发现构筑物与仪表。'},{id:'operate',icon:'operate',label:'智能运行',body:'启动模拟工况，诊断过程异常。'}] as const
export const modeName:Record<Experience,string>={loading:'加载中',intro:'水镜序章',menu:'选择模式',tour:'观赏模式',explore:'自由探索',operate:'智能运行'}
export function Trend({points,label,unit}:{points:{time:number;value:number}[];label:string;unit?:string|null}){
const v=points.filter(p=>Number.isFinite(p.value));const lo=Math.min(...v.map(p=>p.value)),hi=Math.max(...v.map(p=>p.value)),d=Math.max(hi-lo,Math.max(.05,Math.abs(lo)*.018)),t0=v[0]?.time??0,t1=v.at(-1)?.time??0;const path=v.map((p,i)=>(i?'L':'M')+(8+(p.time-t0)/Math.max(1,t1-t0)*230).toFixed(2)+' '+(64-(p.value-lo)/d*58).toFixed(2)).join(' ');
return <div className="trend"><div className="trend-label"><span>{label} {unit??''}</span><small>模拟趋势</small></div>{v.length>1?<><svg viewBox="0 0 246 70" aria-label={label+'模拟趋势'} role="img"><path d="M8 64H238M8 35H238M8 6H238" stroke="currentColor" opacity=".14" fill="none" strokeDasharray="3 4"/><path d={path+' L238 64 L8 64Z'} fill="#63a994" opacity=".18"/><path d={path} stroke="#217d70" strokeWidth="1.8" strokeLinejoin="round" fill="none"/></svg><div className="trend-label"><small>低 {num(lo)}</small><small>高 {num(hi)}</small></div></>:<p className="panel-note">推进模拟时间后显示曲线。</p>}</div>
}
