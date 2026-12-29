import type { Manifest, V3 } from './schema'

/**
 * 水镜 | a camera score for the real, metre-scale Yangshuo model.
 * Mutable playback is isolated from pure sampling (no renderer/timer dependency).
 * Coordinates are glTF metres: X east, Y above the design pad, Z south.
 * The plant anchors below are transcription of manifest v1. If an anchor moves,
 * its camera and gaze move with it. Mountains are the actual landscape.glb cards.
 */
export type TourStop = {
  id:string; title:string; kicker:string; body:string; signal:string
  facilityIds:string[]; signalIds:string[]; duration:number; holdAt:number
}
export type CinemaKind='intro'|'tour'
export type CinemaFrame = {
  position:V3; target:V3; fov:number; kind:CinemaKind; progress:number
  chapterProgress:number; chapterIndex:number; titleOpacity:number; mist:number
  done:boolean; paused:boolean; stop:TourStop|null; elapsed:number; duration:number
}
export const TOUR_STOPS:TourStop[]=[
  {id:'intake',kicker:'01 / 进水',title:'先拦住杂物，再把水抬起来',body:'来水先过粗格栅，再由提升泵送往细格栅。格栅两侧水位差变大时，要留意栅面是否积了杂物。',signal:'格栅前后水位差',signalIds:['DPIT01A','LIT01','FIT01'],facilityIds:['01'],duration:12.0,holdAt:7.6},
  {id:'preliminary',kicker:'02 / 预处理',title:'留下砂粒，缓冲来水高峰',body:'曝气沉砂池分出较重的砂粒。两格调节池合计有效容积 2,016 m³，把一阵阵涌来的水缓下来，再由泵组送往生化段。',signal:'调节池液位',signalIds:['LIT02A','LIT02B','FIT02'],facilityIds:['02','03A','03B','22'],duration:8.6,holdAt:3.9},
  {id:'biology',kicker:'03 / 生物处理',title:'同一股水，经过两种氧环境',body:'前置缺氧池利用进水中的碳源去除回流液里的硝态氮；进入氧化沟，池底微孔供气，潜水推流器让混合液沿环道循环。',signal:'缺氧池溶解氧、硝态氮',signalIds:['DO02A','AIT-NO3A','ORP02A'],facilityIds:['04A','04B','05A','05B','14'],duration:13.8,holdAt:6.8},
  {id:'clarification',kicker:'04 / 泥水分离',title:'桥不转，刮泥臂在水下转',body:'混合液进入圆形二沉池。清水从周边堰口流走，水下刮泥臂把沉泥推向中心；一部分污泥回流维持生化池的菌量。',signal:'回流污泥流量',signalIds:['FIT-RASA','FIT-RASB','FIT-WAS'],facilityIds:['06A','06B','17'],duration:10.8,holdAt:6.3},
  {id:'polishing',kicker:'05 / 深度处理',title:'把细小颗粒变成能沉的絮体',body:'快速混合分散药剂，慢速絮凝让小颗粒抱团。絮体在斜管池沉降，剩余细粒由四格石英砂滤池截留。',signal:'沉淀区总磷、pH',signalIds:['AIT-TP','PH03'],facilityIds:['07','08A','08B','09','15','18','19'],duration:12.4,holdAt:6.5},
  {id:'effluent',kicker:'06 / 消毒与出水',title:'紫外灯在水下，不在桥上',body:'砂滤后的水通过紫外灯组消毒，然后计量出厂。紫外透光率反映光能否穿过这股水，它不是消毒效果的直接读数。',signal:'紫外透光率、出水总流量',signalIds:['UVT01','FIT05','OUT-COD'],facilityIds:['10','23'],duration:10.2,holdAt:5.2},
  {id:'sludge',kicker:'07 / 转入污泥支线',title:'清水线结束，回看沉下去的泥',body:'剩余污泥转入浓缩、贮泥和调理，隔膜压滤机把它分成泥饼与滤液。泥饼外运，滤液回到返水调蓄池。',signal:'剩余污泥流量、返水池液位',signalIds:['FIT-WAS','LIT04','FIT04'],facilityIds:['20A','20B','12','11','21'],duration:11.8,holdAt:7.0},
]

// Source: submitted design ch.3–7 + Fig.01,03–10 verified stage-I CAD audits.
// In particular: quartz sand (not disc filtration), submerged diffusers, fixed
// clarifier bridges, submerged UV lamps, and separate sludge/return side streams.
export const BUILDING_GUIDE:Record<string,{title:string; body:string}>={
 '01':{title:'格栅与进水提升',body:'粗格栅先拦截大块杂物，提升泵把水送至细格栅及后续处理单元。栅前后水位差是判断积堵的重要线索。'},
 '02':{title:'曝气沉砂池',body:'通过曝气形成旋流，让密度较大的无机砂粒沉入砂斗，减少后续水泵磨损和池内积砂。池面有臭气收集。'},
 '03A':{title:'调节池 A',body:'与 B 格共同储存并均衡来水。池内搅拌防止固体沉积，液位用于判断还能容纳多少来水。'},
 '03B':{title:'调节池 B',body:'与 A 格共同承担流量调蓄，合计有效容积 2,016 m³。调节泵组将均化后的水送入生化段。'},
 '04A':{title:'前置缺氧池 A',body:'来水与回流硝化液在低氧环境中混合，微生物利用碳源进行反硝化，把硝态氮转化为氮气。'},
 '04B':{title:'前置缺氧池 B',body:'与 A 池并行。池内潜水搅拌器维持混合，盖面检修口不是曝气装置；溶解氧与硝态氮帮助观察脱氮条件。'},
 '05A':{title:'氧化沟 A',body:'环形水道内，池底微孔曝气供氧，潜水推流器推动混合液循环，使微生物去除有机物并进行硝化。'},
 '05B':{title:'氧化沟 B',body:'与 A 沟并行。本设计每沟配置 720 个微孔曝气器和 2 台潜水推流器；工作桥在水面上，设备主体位于水下。'},
 '06A':{title:'二沉池 A',body:'这座二沉池内径 26 m，活性污泥靠重力下沉，上清液越过周边出水堰。固定工作桥不随水下刮泥臂旋转。'},
 '06B':{title:'二沉池 B',body:'水下刮泥臂把沉淀污泥送向池心，回流泵输送其中一部分返回生化段；多余部分进入污泥处置支线。'},
 '07':{title:'快速混合与絮凝',body:'先用快速搅拌把药剂分散，再逐级放缓搅动，让颗粒碰撞形成絮体。可见的是池顶电机，桨叶在水下。'},
 '08A':{title:'斜管沉淀池 A',body:'絮体在倾斜管束内沉降，澄清水由上部两条集水槽汇集，随后进入砂滤。总磷和 pH 用于观察深度处理情况。'},
 '08B':{title:'斜管沉淀池 B',body:'与 A 池并行。斜管缩短颗粒的沉降距离，分离出的化学污泥另行排走，清水再送往滤池。'},
 '09':{title:'四格石英砂滤池',body:'石英砂滤层截留沉淀后的细颗粒。各滤格可切换反洗与初滤排水，帮助恢复过滤能力。'},
 '10':{title:'紫外消毒与计量渠',body:'水下紫外灯组提供消毒处理，末端计量渠记录出水流量。透光率反映水对紫外光的透过能力，并不直接等于消毒成效。'},
 '11':{title:'污泥脱水机房',body:'污泥经调理后由进料泵送入隔膜压滤机。泥饼进入密闭泥箱等待外运，滤液由井泵送往返水调蓄池。'},
 '12':{title:'两格贮泥池',body:'暂存浓缩后的污泥，衔接上游连续产泥与下游间歇压滤，搅拌使来泥保持均匀。'},
 '13':{title:'生物除臭与预处理',body:'收集到的臭气先经预处理，再由生物滤床内的微生物处理。这里走的是气线，不是污水处理主线。'},
 '14':{title:'鼓风与配电',body:'为生化池提供曝气空气，并承担滤池反洗供气与厂内配电等辅助功能。它支持水处理，但并不是一座过水池。'},
 '15':{title:'铁盐与药剂投加',body:'药剂经储存、计量后送往投加点，铁盐用于化学除磷。围堰为泄漏药液提供二次围护。'},
 '16':{title:'管理与化验',body:'承担厂区运行管理、采样化验和水质结果复核。实验室结果可与在线仪表对照，不应把两种数据混作同一条记录。'},
 '17':{title:'回流泵站',body:'分别承担污泥回流、硝化液回流及剩余污泥输送。污泥回流补充生化系统菌量，硝化液回流向前置缺氧段输送硝态氮。'},
 '18':{title:'清洗水池',body:'储备滤池反冲洗用水。反洗用清水与反洗后含悬浮物的水分别收集，不混作同一条出水。'},
 '19':{title:'反洗回收池',body:'收集砂滤反冲洗排水，再纳入厂内回收处理；不能把这股携带截留颗粒的水当成最终出水。'},
 '20A':{title:'污泥浓缩池 A',body:'靠重力沉降提高污泥浓度，减少后续贮存和压滤需要处理的体积。池体加盖，减轻臭气逸散。'},
 '20B':{title:'污泥浓缩池 B',body:'与 A 池并行，对进入泥线的污泥进行浓缩；浓缩泥与分离出的上清液分别输送。'},
 '21':{title:'返水调蓄池',body:'收集压滤液等厂内回流水，暂存后由泵分批送回水处理系统，避免把间歇返水当成连续稳定来水。'},
 '22':{title:'调节池提升泵组',body:'将调节池均化后的水按需送入生化单元。设计为三台泵、两用一备，送水量与调节池液位相互关联。'},
 '23':{title:'回用处理与储水',body:'为厂内回用水提供独立的处理与储存环节。液位和回用总氯属于回用支线，不代表总出水口的监测结果。'},
}

type Ref=[id:string,dx:number,height:number,dz:number]
type Shot={t:number;p:V3;q:V3;f:number}
type Sample={position:V3;target:V3;fov:number}
const C:Record<string,[number,number]>={'01':[23,-101],'02':[21,-115],'03A':[41,-99.5],'04A':[65.5,-97],'05A':[115.5,-99],'06A':[169,-101],'06B':[169,-72],'07':[156.5,-46.5],'08A':[172.5,-49.5],'09':[179.5,-29],'10':[150,-20.5],'11':[33.5,-29]}
const clamp=(x:number,l=0,h=1)=>Math.max(l,Math.min(h,x))
const smooth=(a:number,b:number,x:number)=>{const q=clamp((x-a)/(b-a));return q*q*(3-2*q)}
const ref=(id:string,dx:number,y:number,dz:number):Ref=>[id,dx,y,dz]
const v=(x:number,y:number,z:number):V3=>[x,y,z]
const finite=(a:unknown):a is V3=>Array.isArray(a)&&a.length===3&&a.every(Number.isFinite)
const partTime=(v:number,total:number)=>Number.isFinite(v)?clamp(v,0,total):0
const scaled=(p:V3,q:V3,k:number):V3=>v(p[0]+q[0]*k,p[1]+q[1]*k,p[2]+q[2]*k)
const copy=(p:V3):V3=>[...p]
export const INTRO_SECONDS=10.4
const STATION_STARTS=TOUR_STOPS.map((_,i)=>TOUR_STOPS.slice(0,i).reduce((s,n)=>s+n.duration,0))
export const TOUR_SECONDS=TOUR_STOPS.reduce((s,n)=>s+n.duration,0)

/** Shape-preserving, nonuniform cubic tracks: no overshoot past rail/crest.
 * Per-axis slopes continuously match at every authored key. The derivative
 * vanishes at local extrema, and the final frame parks instead of drifting. */
class Rail {
  private rows:number[][];private slopes:number[][]
  constructor(private keys:Shot[]){
    this.rows=keys.map(k=>[...k.p,...k.q,k.f])
    this.slopes=this.rows.map((r,i)=>r.map((_,j)=>{
      if(i===0||i===keys.length-1)return 0
      const h0=keys[i].t-keys[i-1].t,h1=keys[i+1].t-keys[i].t
      const a=(r[j]-this.rows[i-1][j])/h0,b=(this.rows[i+1][j]-r[j])/h1
      if(a*b<=0)return 0
      const w0=2*h1+h0,w1=h1+2*h0;return (w0+w1)/(w0/a+w1/b)
    }))
  }
  at(t:number):Sample{
    let i=0;while(i<this.keys.length-2&&t>this.keys[i+1].t)i++
    const h=this.keys[i+1].t-this.keys[i].t,u=clamp((t-this.keys[i].t)/h),u2=u*u,u3=u2*u
    const r=this.rows[i].map((a,j)=>(2*u3-3*u2+1)*a+(u3-2*u2+u)*h*this.slopes[i][j]+(-2*u3+3*u2)*this.rows[i+1][j]+(u3-u2)*h*this.slopes[i+1][j])
    return {position:v(r[0],r[1],r[2]), target:v(r[3],r[4],r[5]),fov:r[6]}
  }
}

export class CinemaDirector{
  private introRail:Rail;private tourRail:Rail;private kind:CinemaKind|null=null
  private elapsed=0;private paused=false;private reduced=false;private ended=false
  constructor(manifest:Pick<Manifest,'labels'|'camera'|'cameras'>={}){
    const labels=new Map((manifest.labels??[]).filter(l=>finite(l.position)).map(l=>[l.assetId??l.id,l.position]))
    const locate=([id,dx,y,dz]:Ref):V3=>{const a=labels.get(id),b=C[id];return v((a?.[0]??b[0])+dx,(a?.[1]??0)+y,(a?.[2]??b[1])+dz)}
    const hero=(!Array.isArray(manifest.cameras)&&manifest.cameras?.hero)||manifest.camera
    const centre:V3=finite(hero?.target)?copy(hero.target):v(105,6.5,-72.5)
    const place=(px:number,py:number,pz:number):V3=>scaled(v(px,py,pz),v(centre[0]-105,centre[1]-6.5,centre[2]+72.5),1)
    const s=(t:number,p:V3,q:V3,f:number):Shot=>({t,p,q,f})
    // Thread the real gap between nearPeak_12 (x <= 255 m) and nearPeak_13
    // (x >= 286 m), rising over the lip then descending above low real mist.
    const intro=[
      s(0,place(184,58,546),place(229,67,249),38.5),
      s(1.8,place(226,79,474),place(223,68,163),39.5),
      s(3.8,place(270,117,378),place(153,69,66),41),
      s(5.0,place(252,112,320),place(130,49,-19),40),
      s(6.5,place(230,89,249),place(110,24,-64),38.4),
      s(8.25,place(207,68,177),place(105,8,-72.5),36.4),
      s(9.15,place(203.4,65.45,165.5),place(105,7.25,-72.5),36),
      s(INTRO_SECONDS,place(203,65,164),place(105,7.2,-72.5),36),
    ];this.introRail=new Rail(intro)
    const last=intro[intro.length-1],tour:Shot[]=[{...last,t:0}]
    const shot=(i:number,t:number,p:Ref,q:Ref,f:number)=>tour.push(s(STATION_STARTS[i]+t,locate(p),locate(q),f))
    // Camera and look target each have their own rail: approach before pivot,
    // then leave a genuinely slow drift during reading time (not seven orbits).
    shot(0,2.4,ref('01',119,53,174),ref('01',39,4.7,36),39)
    shot(0,5.0,ref('01',43,30,66),ref('01',9,3.2,11),42)
    shot(0,7.4,ref('01',17,14,26),ref('01',1,2.0,0),41)
    shot(0,11.4,ref('01',14,12.7,23),ref('01',0,2.1,-1),39)
    shot(1,1.5,ref('02',18,16,32),ref('02',4,2.5,5),43)
    shot(1,3.8,ref('03A',7.5,18,15.5),ref('03A',-1,2.1,-1.5),45)
    shot(1,8.1,ref('03A',9,17.4,14.5),ref('03A',-1,2.15,-13.5),44)
    shot(2,2.7,ref('04A',-15,20,18),ref('04A',-3,2.4,-4),44)
    shot(2,5.0,ref('04A',-1,18,19),ref('04A',5,2.45,-4),42)
    shot(2,7.6,ref('05A',-31,19,23),ref('05A',-16,2.5,-4),42)
    shot(2,11.1,ref('05A',-10,18.5,22),ref('05A',1.7,2.4,-3.5),40)
    shot(2,13.1,ref('05A',-6.8,18,21.5),ref('05A',3.3,2.4,-2.9),39)
    shot(3,2.1,ref('06A',-36,25,18),ref('06A',-12,2.65,0),43)
    shot(3,4.3,ref('06A',-22,24,-4),ref('06A',-.8,2.45,.3),43.5)
    shot(3,6.8,ref('06A',-15,19.5,-23),ref('06A',0,2.3,1.3),41)
    shot(3,10.2,ref('06A',-10,18,-26),ref('06A',.1,2.55,.8),40)
    shot(4,2.0,ref('06A',10,23,-11),ref('06B',-.5,2.5,-10),44)
    shot(4,4.3,ref('06B',21,23.5,-7),ref('08A',-8,2,-4),44)
    shot(4,6.8,ref('08A',20,18.8,-16),ref('08A',-3,1.7,.8),42)
    shot(4,9.2,ref('08A',23,19.5,-10),ref('08A',2,1.6,5),42)
    shot(4,11.9,ref('08A',24,19.4,-4),ref('08A',5,1.35,10),42)
    shot(5,2.0,ref('09',8,18,-16),ref('10',15,.4,-5),41)
    shot(5,4.9,ref('10',13,13.1,-15.1),ref('10',3,0,-.4),35)
    shot(5,9.8,ref('10',10.8,11.35,-12.4),ref('10',3.4,-.1,1.3),34.5)
    shot(6,2.3,ref('11',100,20,13),ref('11',57,2.5,2),41.5)
    shot(6,4.5,ref('11',54,26,23),ref('11',22,2.7,-5),44)
    shot(6,6.9,ref('11',14,18.5,20),ref('11',1.7,3.2,-.8),40)
    shot(6,9.2,ref('11',8,14,20),ref('11',-.6,3.2,-1.3),39)
    shot(6,TOUR_STOPS[6].duration,ref('11',7.5,13.8,19.5),ref('11',-.6,3.2,-1.3),39)
    this.tourRail=new Rail(tour)
  }
  /** Frozen-frame samplers are also useful for contact sheets and reproducible tests. */
  sampleIntro(seconds:number,reduced=false):CinemaFrame{
    const t=partTime(seconds,INTRO_SECONDS),r=reduced?INTRO_SECONDS:t
    return {...this.introRail.at(r),kind:'intro',elapsed:r,duration:INTRO_SECONDS,progress:r/INTRO_SECONDS,chapterProgress:r/INTRO_SECONDS,chapterIndex:-1,
      titleOpacity:smooth(7.45,8.8,r),mist:reduced?0:.14*(1-smooth(0,1.6,r))+.47*smooth(1.3,2.9,r)*(1-smooth(3.0,5.15,r))+.11*smooth(4.65,5.4,r)*(1-smooth(5.45,6.8,r)),
      paused:false,stop:null,done:r>=INTRO_SECONDS}
  }
  sampleTour(seconds:number,reduced=false):CinemaFrame{
    const t=partTime(seconds,TOUR_SECONDS)
    let i=0;while(i<STATION_STARTS.length-1&&t>=STATION_STARTS[i+1]-1e-8)i++
    const stop=TOUR_STOPS[i],q=clamp((t-STATION_STARTS[i])/stop.duration)
    return {...this.tourRail.at(reduced?STATION_STARTS[i]+stop.holdAt:t),kind:'tour',elapsed:t,duration:TOUR_SECONDS,progress:t/TOUR_SECONDS,
      chapterIndex:i,chapterProgress:q,titleOpacity:0,mist:0,done:t>=TOUR_SECONDS,paused:false,stop}
  }
  startIntro(reducedMotion=false){this.kind='intro';this.reduced=reducedMotion;this.elapsed=reducedMotion?INTRO_SECONDS:0;this.paused=false;this.ended=false}
  startTour(index=0,reducedMotion=false){this.kind='tour';this.reduced=reducedMotion;this.paused=false;this.ended=false;const i=this.station(index);this.elapsed=i===0?0:STATION_STARTS[i]+TOUR_STOPS[i].holdAt}
  togglePause(){if(!this.kind||this.ended)return false;return this.paused=!this.paused}
  private station(i:number){return Math.trunc(clamp(Number.isFinite(i)?i:0,0,TOUR_STOPS.length-1))}
  /** A manual jump lands on the subject, never on the previous station's departure. */
  seek(index:number){if(this.kind!=='tour')return;const i=this.station(index);this.elapsed=STATION_STARTS[i]+TOUR_STOPS[i].holdAt;this.paused=false;this.ended=false}
  next(){if(this.kind==='intro'){this.skip();return}if(this.kind!=='tour')return;const i=this.sampleTour(this.elapsed).chapterIndex;if(i===TOUR_STOPS.length-1)this.skip();else this.seek(i+1)}
  previous(){if(this.kind==='tour')this.seek(this.sampleTour(this.elapsed).chapterIndex-1);else if(this.kind==='intro')this.startIntro(this.reduced)}
  skip(){if(!this.kind)return;this.elapsed=this.kind==='intro'?INTRO_SECONDS:TOUR_SECONDS;this.paused=false;this.ended=false}
  reset(){if(this.kind==='intro')this.startIntro(this.reduced);else if(this.kind==='tour')this.startTour(0,this.reduced)}
  cancel(){this.kind=null;this.elapsed=0;this.ended=false;this.paused=false}
  update(dtSeconds:number):CinemaFrame|null{
    if(!this.kind||this.ended)return null
    if(Number.isFinite(dtSeconds)&&dtSeconds>0&&!this.paused)this.elapsed=Math.min(this.kind==='intro'?INTRO_SECONDS:TOUR_SECONDS,this.elapsed+dtSeconds)
    const f=this.kind==='intro'?this.sampleIntro(this.elapsed,this.reduced):this.sampleTour(this.elapsed,this.reduced)
    f.paused=this.paused;if(f.done)this.ended=true;return f
  }
}
