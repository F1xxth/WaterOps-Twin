import {DESIGN as D} from './types.ts'
import type {Level,Limit,SourceClass} from './types.ts'
export interface Rule {
 key:string; id:string; related?:string[]; asset:string; direction:'high'|'low'; on:number; off:number;
 wait:number; settle:number; level:Level; title:string; meaning:string; action:string; basis:string;
}
export const RULES:Rule[]=[
 {key:'wet-weather-flow',id:'FIT01',asset:'01',direction:'high',on:700,off:650,wait:60,settle:120,level:'warning',title:'进水流量持续偏高',meaning:'来水可能高于调节池后的处理能力。',action:'对照 FIT01 与 FIT02 的差值，再看两格调节池可用蓄量。',basis:'教学预警 700 m³/h，非进水仪表上限；最大时设计流量 833.33 m³/h。'},
 {key:'organic-pulse',id:'AIT01-COD',asset:'01',direction:'high',on:500,off:465,wait:60,settle:120,level:'warning',title:'进水有机负荷冲击',meaning:'进水 COD 升高，即使水量稳定，进入系统的 COD 质量负荷仍会增加。',action:'对照进水流量与 COD 负荷；沿调节池、氧化沟、排口检查滞后变化。',basis:'教学预警 500 mg/L；表2.1进水设计值350 mg/L，并非进水上限。'},
 {key:'eq-high',id:'LIT02A',related:['LIT02B'],asset:'03A',direction:'high',on:D.eqHigh,off:100.96,wait:10,settle:60,level:'warning',title:'调节池高水位',meaning:'两格调节池的可调容积接近设计工作上限。',action:'检查进水与送水差和返水量，不把生物段总送水提到最大来水流量。',basis:'附录 B-1 设计高水位 101.10 m；恢复滞回与延时为教学设定。'},
 {key:'eq-hold',id:'LSHH02A',related:['LSHH02B'],asset:'03A',direction:'high',on:1,off:0,wait:5,settle:60,level:'critical',title:'调蓄余量耗尽，模拟上游待调入',meaning:'调节水位达到仿真保护线；未接纳水量在上游单列，不假设旁路排放。',action:'查看上游待调入量与返水状态；对照回落水位，观察解除条件。',basis:'101.25 m 暂停返水/下一轮反洗为设计动作；将该值映射为高高接点是教学假设，并非开关整定记录。'},
 {key:'aerobic-do-a',id:'DO01A',asset:'05A',direction:'low',on:D.aerobicLow,off:1.65,wait:45,settle:90,level:'critical',title:'A 沟好氧区溶解氧偏低',meaning:'A 沟前部好氧区氧量不足，可能影响有机物去除与硝化。',action:'先比两沟好氧 DO 和 A 侧供气；切回日常后看 DO 先回升，排口氨氮较晚恢复。',basis:'附录 B-1 好氧区控制目标 1.5–2.5 mg/L；报警延时与恢复线为教学设定。'},
 {key:'aerobic-do-b',id:'DO01C',asset:'05B',direction:'low',on:D.aerobicLow,off:1.65,wait:45,settle:90,level:'warning',title:'B 沟好氧区溶解氧偏低',meaning:'未必是设备故障；进水有机负荷也会抬高需氧量。',action:'对照 A、B 沟供气状态、进水 COD、调节池混合浓度。',basis:'附录 B-1 好氧区控制目标下缘 1.5 mg/L；延时/复归为教学设定。'},
 {key:'out-cod',id:'OUT-COD',asset:'10',direction:'high',on:D.effluentInstant.cod,off:70,wait:180,settle:300,level:'warning',title:'排口 COD 高值提示',meaning:'仿真出水经过生化及末端滞后，单次数值不能代替日均评价。',action:'回看进水 COD、调节池混合浓度和两沟 DO 的历史曲线。',basis:'表2.1 项目瞬时参考 75 mg/L，日均设计 50 mg/L；非实测合规结论。'},
 {key:'out-ammonia',id:'OUT-NH3N',asset:'10',direction:'high',on:D.effluentInstant.nh3,off:9.2,wait:180,settle:300,level:'warning',title:'排口氨氮高值提示',meaning:'供氧不足可产生硝化损失，出水响应晚于好氧区 DO。',action:'沿 A/B 沟好氧区查找先行异常；比较恢复后的氨氮走势，不直接据此控制设备。',basis:'表2.1 当前演示水温约18℃，瞬时参考 10 mg/L，日均设计 5 mg/L；非实测评价。'},
 {key:'out-tn',id:'OUT-TN',asset:'10',direction:'high',on:D.effluentInstant.tn,off:18.8,wait:180,settle:300,level:'warning',title:'排口总氮高值提示',meaning:'总氮受氨氮转化及脱氮条件共同影响。',action:'对照氨氮、缺氧区硝态氮和内回流的走势。',basis:'表2.1 项目瞬时参考 20 mg/L，日均设计 15 mg/L。'},
 {key:'uvt-low',id:'UVT01',asset:'10',direction:'low',on:65,off:67,wait:120,settle:180,level:'warning',title:'过滤出水紫外透光率偏低',meaning:'低透光率可能削弱紫外消毒条件；并未计算实际杀灭率或 RED。',action:'核对同站浊度与滤池负荷，查看预警前的水质变化。',basis:'附录 B-1 主紫外设计条件 UVT≥65%；这里只监视该条件，不判断实际消毒效果。'},
 {key:'return-hh',id:'LSHH04',asset:'21',direction:'high',on:1,off:0,wait:5,settle:60,level:'warning',title:'返水池高高液位',meaning:'调节池限制返水后，返水池缓冲空间被占用。',action:'对照 LIT04、FIT04 和调节池水位，观察滞后恢复。',basis:'附录 B-1 返水池高高水位 100.20 m；演示为简化液位响应。'}
]
// A configured high liquid-level/contact trips on reaching it; a quality reference is not exceeded at equality.
export function alarmOn(r:Rule,v:number):boolean{
 if(r.key==='eq-high'||r.key==='eq-hold'||r.key==='return-hh')return v>=r.on
 return r.direction==='high'?v>r.on:v<r.on
}
export const LIMITS:Record<string,Limit>={}
for(const rule of RULES) for(const id of [rule.id,...(rule.related??[])]) LIMITS[id]=Object.freeze({[rule.direction]:rule.on,basis:rule.basis})
// Informational process targets are not alarm rules.
export const SOURCES:Record<SourceClass,string>={
 balance:'教学仿真｜调节池流量、容积/质量守恒或设计流量比例推算。',
 response:'教学仿真｜依据工艺因果关系与滞后响应估算；系数未经现场标定。',
 illustrative:'教学仿真｜配套单元运行示意或教学设定，不是独立的仪表物理模型。',
 contact:'教学仿真｜由模拟液位与接点设定换算；不是实物开关反馈。',
 unknown:'未为此编号定义仿真模型。'
}
export function signalModel(id:string):SourceClass {
 if(/^LS(HH|LL)/.test(id))return 'contact'
 if(/^(FIT0[125]|LIT02[AB]|FIT-(NR-|RAS))/.test(id))return 'balance'
 if(/^(LIT0[14]$|DO02|ORP02|AIT-NO3|AIT01|DPIT01|OUT-(COD|NH3N|TN|TP)$|AIT-TP$|AIT-TU01|UVT01|FIT04)/.test(id))return 'response'
 return 'illustrative'
}
export function sourceNote(id:string):string {
 if(/^OUT-/.test(id))return ' 出水组合站未单列该通道仪表量程；单位按指标定义或表2.1展示，不是仪表元数据。'
 if(/^LIT0[124]($|[AB]$)|^LIT-RW$/.test(id))return ' 读数为设计相对标高 (m)，不是池内水深。'
 if(id==='LSHH01')return ' 教学接点 98.05 m；96.85/97.85 m 是设计泵启停水位，非高高开关定值。'
 if(/^LSHH02/.test(id))return ' 本演示用 101.25 m 映射接点；原设计在此限制返水/反洗，未单列开关整定值。'
 if(id==='LSLL-RW')return ' 教学接点映射设计 98.70 m 停取水位，非厂家标定。'
 if(id==='FIT02')return ' 双列总送水≤650 m³/h，含返水；本演示未投加药液，药液水量取0。'
 if(id==='FIT05')return ' 扣除剩余污泥水、工艺取水及杂用水后，累计最终外排量。'
 if(id==='FIT-MU1')return ' 这里只示意补给支路，未模拟逐滤格反洗程序。'
 if(/^DO02/.test(id))return ' 前置缺氧池信号，设计目标 <0.5 mg/L；好氧沟前部使用 DO01A/C。'
 if(/^LIT03/.test(id))return ' 该组按池深计，不是相对标高。'
 return ''
}
