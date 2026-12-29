import type {SimulationSnapshot} from '../simulation'
import type {CutawayId} from '../dynamics/layer'
import {presentSimulation,TOUR_FLOW} from './state'
import type {FocusKey} from './state'

const phaseLabel:Record<string,string>={normal:'常态',input:'扰动进入',storage:'调蓄 / 削峰',response:'过程响应',downstream:'下游响应',recovering:'恢复过程',recovered:'撤扰后恢复'}
const focusLabel:Record<FocusKey,string>={storm:'定位进水与调节池','aeration-fault':'定位 A/B 氧化沟','cod-shock':'定位 COD 进水','outlet':'查看末端出水','inlet':'定位进水','eq':'定位调节池','biology':'定位生化段','sludge':'定位污泥线'}
export function ProcessCue({sim,enabled,focusActive,toggle,focus,cancel,cut}:{sim:SimulationSnapshot;enabled:boolean;focusActive:boolean;toggle:()=>void;focus:(k:FocusKey)=>void;cancel:()=>void;cut:CutawayId|null}){
 const p=presentSimulation(sim),event=p.context!=='normal',warning=event&&p.phase!=='recovered'&&(!p.recovery||p.alertActive),cod=p.context==='cod-shock',storm=p.context==='storm',aeration=p.context==='aeration-fault'
 const title=cut?'剖视状态':event?p.title:'工艺流向'
 return <>{enabled&&focusActive&&!cut&&event&&<div className="process-event-title" data-testid="process-event-title" role="status"><small>情景演绎 · 模拟工况</small><strong>{p.title}</strong><span>{p.summary}</span><button type="button" onClick={cancel} aria-label="取消事件运镜">跳过运镜</button></div>}<section className={'process-cue'+(enabled?'':' cue-collapsed')+(event?' cue-event':'')+(warning?' cue-warning':'')} data-testid="process-cue" data-phase={p.phase} data-context={p.context} aria-label="工艺视觉联动">
  <div className="process-cue-top"><span className="process-kicker"><i/>{cut?'工艺剖视':event?'事件演绎 · 仿真':'随水而行 · 示意'}</span><button data-testid="process-visual-toggle" className="process-toggle" aria-pressed={enabled} onClick={toggle} title={enabled?'隐藏流程图层':'显示流程图层'}>{enabled?'收起':'显示'}</button></div>
  {enabled&&!cut&&<><div className="process-cue-title" key={p.context+'-'+p.phase}><h3>{title}</h3><span>{phaseLabel[p.phase]}</span></div><div className="process-summary">{p.summary}</div>
  <p className="process-detail">{p.detail}</p>
  <div className="process-legend" aria-label="示意颜色图例"><span><i className="legend-water"/>主水线</span>{aeration&&<><span><i className="legend-air"/>供气线</span><span><i className="legend-alert"/>局部异常</span></>}{storm&&<><span><i className="legend-rain"/>高来水</span><span><i className="legend-meter"/>液位示意</span></>}{cod&&<span><i className="legend-cod"/>较高COD负荷 · 非水色</span>}</div>
  <div className="process-cue-actions">{p.focus&&<button type="button" data-testid={'process-focus-'+p.focus} onClick={()=>focus(p.focus!)}>{focusLabel[p.focus]} <b>↗</b></button>}{(aeration||cod)&&<button type="button" data-testid="process-focus-outlet" onClick={()=>focus('outlet')}>末端 <b>↗</b></button>}{focusActive&&<button className="process-cancel" type="button" data-testid="cancel-process-focus" onClick={cancel}>取消运镜</button>}</div>
  <div className="process-foot">{sim.paused?'仿真已暂停 · ':''}路径示意，非实际敷管 / 实测流速</div></>}
 </section></>
}

export function TourProcessGuide({chapter,enabled,done,toggle,onCut,cutReady}:{chapter:number;enabled:boolean;done:boolean;toggle:()=>void;onCut:(id:CutawayId)=>void;cutReady:boolean}){
 const g=TOUR_FLOW[Math.max(0,Math.min(TOUR_FLOW.length-1,chapter))]
 if(done)return null
 return <div className="tour-process-guide" data-testid="tour-process-guide" data-chapter={chapter}>
  <div className="tour-process-line"><i/><strong>{g.title}</strong><button data-testid="process-visual-toggle" className="tour-flow-toggle" aria-pressed={enabled} onClick={toggle}>{enabled?'流向 ✓':'流向'}</button></div>
  <span>{g.detail}</span>
  {g.cut&&<button type="button" data-testid="tour-process-cutaway" disabled={!cutReady} onClick={()=>onCut(g.cut!)}>深入查看{g.cut==='clarifier'?'刮泥机构':g.cut==='oxidation'?'水下曝气':g.cut==='mixing'?'搅拌结构':g.cut==='uv'?'灯管模块':'脱水设备'} <b>↗</b></button>}
  <small className="tour-flow-key"><i className="legend-water"/>主水 <i className="legend-return"/>回流/供气 <i className="legend-sludge"/>泥 <i className="legend-chemical"/>药剂</small>
 </div>
}

export function CutProcessNote({id,sim,operating}:{id:CutawayId;sim:SimulationSnapshot|null;operating:boolean}){
 const q=operating?sim?.summary:null
 if(id==='clarifier'||id==='clarifier-b')return <p className="cut-process-note" data-testid="process-cut-caption">旋转刮臂向中央集泥。暖棕薄扫痕与泥粒为贴底沉积方向示意，不代表实际污泥厚度、颗粒数量、质量或转速；机械演示已加速。</p>
 if(id==='oxidation'||id==='oxidation-b'){const a=id==='oxidation',air=a?q?.aerationA:q?.aerationB,oxygen=a?q?.doA:q?.doB;return <p className="cut-process-note" data-testid="process-cut-caption">{a?'A沟':'B沟'}{air!==undefined?' · '+(air<.05?'供气中断':'正常供气')+' · 好氧 DO '+oxygen?.toFixed(2)+' mg/L':' · 水下微孔曝气示意'}。供气与潜水推流器动作独立；气泡为示意，非实测气量。</p>}
 if(id==='mixing')return <p className="cut-process-note" data-testid="process-cut-caption">快速混合与絮凝的搅拌轴分级示意，固定电机机壳不旋转。</p>
 if(id==='uv')return <p className="cut-process-note" data-testid="process-cut-caption">实际设计灯管几何示意。未建立紫外剂量计算或消毒效果模型。</p>
 return <p className="cut-process-note" data-testid="process-cut-caption">原结构与实际设备关系示意，无现场运转、流量或转速数据。</p>
}
