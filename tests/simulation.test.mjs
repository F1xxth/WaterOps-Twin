import {test} from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {DESIGN as D,SCENARIOS,SimulationEngine} from '../src/simulation/index.ts'
import {RULES,alarmOn} from '../src/simulation/rules.ts'
// Node >=22.18 native erasable TS support. No build, browser, clock, random, network or test fixture substitutions.
const read=(name,key)=>JSON.parse(readFileSync(new URL('../public/assets/'+name,import.meta.url),'utf8'))[key]
const sensors=read('sensors.json','sensors'),equipment=read('equipment-registry.json','devices')
const fresh=()=>new SimulationEngine({sensors,equipment})
function near(actual,wanted,tol=1e-8,msg=''){assert.ok(Math.abs(actual-wanted)<=tol,msg+' '+actual+' ≠ '+wanted)}
const live=(e,k)=>e.snapshot().alerts.find(a=>a.key===k&&a.active)
const vals=(e,keys)=>keys.map(k=>e.getReading(k).value)
test('real inventory: 49 readings/21 stations; the 38 spans, 5 binary switches and 6 multi-parameter outlet channels stay distinct',()=>{
 const e=fresh(),s=e.snapshot(),r=Object.values(s.readings)
 assert.equal(r.length,49);assert.equal(new Set(r.map(x=>x.stationId)).size,21)
 const by=c=>r.filter(x=>x.rangeClass===c)
 assert.equal(by('verified').length,38);assert.equal(by('switch').length,5);assert.equal(by('unspecified').length,6)
 assert.ok(by('verified').every(x=>typeof x.value==='number' && x.designRange.every(Number.isFinite)))
 assert.ok(by('switch').every(x=>typeof x.value==='boolean'&&x.designRange===null && x.unit===''))
 assert.ok(by('unspecified').every(x=>x.designRange===null && x.source.includes('未单列') && x.unit))
 assert.ok(r.every(x=>x.simulated===true && x.quality==='simulated' && x.stationId && x.assetId))
 assert.equal(r.filter(x=>x.status!=='normal').length,0)
 assert.equal(e.getReading('DO02A').unit,'mg/L');assert.equal(e.getReading('OUT-TEMP').unit,'°C')
 assert.equal(e.getReading('OUT-pH').unit,'无量纲');assert.deepEqual(e.getReading('FIT01').designRange,[0,1000])
 assert.ok(!s.readings.DO01A);assert.equal(Object.keys(s.equipment).length,equipment.length)
 assert.equal(new Set(SCENARIOS.map(x=>x.id)).size,4)
})
test('baseline: operational quantities and unit reference are distinct from saturation of a transmitter',()=>{
 const e=fresh(),s=e.snapshot(),m=s.summary;near(D.averageDay/24,416.6666667,.000001);near(D.peakSeasonDay/24,541.6666667,.000001)
 assert.equal(D.maxHour,833.33);assert.equal(D.eqWorking,2016);assert.equal(D.eqArea*(D.eqHigh-D.eqLow)>2015.999999,true)
 assert.ok(m.inflow>405&&m.inflow<430 && m.processFlow>m.inflow && m.processFlow<D.bioLimit)
 near(m.eqLevel,D.eqLow+m.eqVolume/D.eqArea);near(m.inletCODLoad,m.inflow*m.inletCOD/1000)
 const [pa,pb,ra,rb,wa,mu,rw,out]=vals(e,['FIT-NR-A','FIT-NR-B','FIT-RASA','FIT-RASB','FIT-WAS','FIT-MU1','FIT-RW','FIT05'])
 near(pa+pb,D.nrRatio*m.processFlow);near(ra+rb,D.rasRatio*m.processFlow);near(m.processFlow-wa-mu-rw,out);
 assert.equal(e.getReading('OUT-COD').limits.high,75);assert.equal(D.effluentDay.cod,50);assert.equal(e.getReading('FIT01').limits.high,700)
 assert.ok(e.getReading('LIT02A').source.includes('相对标高'));assert.ok(e.history('DO01A').at(-1).value>1.9)
 assert.equal(m.treatedVolume,0);assert.equal(e.history('treatedVolume').at(-1).value,0)
})
test('timing: frame chunk independence, pause, speed bounds, invalid input, deterministic replay',()=>{
 const a=fresh(),b=fresh(); a.setScenario('cod-shock');b.setScenario('cod-shock');
 a.setSpeed(60);b.setSpeed(60);a.advance(33.5);for(let i=0;i<134;i++)b.advance(.25)
 assert.deepEqual(a.snapshot(),b.snapshot());assert.deepEqual(a.history('FIT01'),b.history('FIT01'))
 const t=a.snapshot().time;a.setPaused(true);a.advance(70);a.advanceSimulated(300);assert.equal(t,a.snapshot().time)
 a.setSpeed(600);a.setPaused(false);a.advance(1);assert.equal(a.snapshot().time,t+600)
 assert.throws(()=>a.setSpeed(0));assert.throws(()=>a.setSpeed(601));assert.throws(()=>a.setSpeed(NaN))
 assert.throws(()=>a.advance(-1));assert.throws(()=>a.advance(Infinity));assert.throws(()=>a.setScenario('bad'))
})
test('rain: admitted inflow leads the bio feed, equalization accumulates; dilution is not confused with COD shock',()=>{
 const storm=fresh(),base=fresh(),v0=storm.snapshot().summary.eqVolume;
 storm.setScenario('storm');storm.advanceSimulated(600);base.advanceSimulated(600)
 const s=storm.snapshot(), m=s.summary;assert.ok(m.inflow>805);assert.ok(m.processFlow<m.inflow&&m.processFlow<=D.bioLimit)
 assert.ok(m.eqVolume>v0 && m.eqLevel>base.snapshot().summary.eqLevel);assert.ok(m.inletCOD<base.snapshot().summary.inletCOD-75)
 assert.ok(live(storm,'wet-weather-flow'));assert.equal(live(storm,'wet-weather-flow').sensorId,'FIT01')
 assert.deepEqual(live(storm,'wet-weather-flow').position,sensors.find(x=>x.id==='FIT01').position)
 assert.equal(storm.getReading('FIT01').status,'warning');assert.equal(storm.getReading('FIT02').status,'normal')
})
test('persistent storm: max working storage is protected explicitly; unadmitted water does not disappear or become discharge',()=>{
 const e=fresh();e.setScenario('storm');e.advanceSimulated(12*3600)
 {const s=e.snapshot(),m=s.summary,d=e.diagnostics();assert.ok(m.demandedFlow>820 && m.processFlow<=650 && m.upstreamHeldFlow>150)
 near(m.eqLevel,D.eqHold,1e-6);assert.ok(m.eqVolume>D.eqWorking);assert.equal(m.returnFlow,0)
 assert.equal(e.getReading('LSHH02A').value,true);assert.equal(e.getReading('LSHH02B').value,true)
 assert.ok(live(e,'eq-high')&&live(e,'eq-hold'));assert.ok(d.upstreamHeldVolume>800)
 for(const k of ['storageResidual','demandResidual','codResidualKg','nhResidualKg'])near(d[k],0,1e-6,k)
 assert.ok(m.outflow<m.processFlow && e.getReading('FIT-MU1').value===0)}
 e.setScenario('normal');e.advanceSimulated(6*3600);assert.ok(e.snapshot().summary.eqLevel<D.eqHigh);assert.ok(e.snapshot().summary.returnFlow>0)
 assert.equal(e.getReading('LSHH02A').value,false)
})
test('aeration fault: only A loses air; independent A/B propellers, submerged scrapers and fixed bridge are not falsely faulted',()=>{
 const a=fresh(),b=fresh(),initial=a.snapshot(),point=equipment.find(x=>x.id==='DO01A')
 a.setScenario('aeration-fault');assert.equal(a.snapshot().summary.effluentNH3,initial.summary.effluentNH3)
 let s=a.snapshot();assert.equal(s.equipment['05A_DIFFUSER_GROUP'].state,'fault');assert.equal(s.equipment['05B_DIFFUSER_GROUP'].state,'running')
 assert.equal(s.equipment['PR01A'].state,'running');assert.equal(s.equipment['05A_MaintenanceBridge'].state,'static')
 assert.equal(s.equipment['A22_P02C'].state,'standby')
 a.advanceSimulated(300);b.advanceSimulated(300);s=a.snapshot();const alarm=live(a,'aerobic-do-a');
 assert.ok(s.summary.doA<.7 && s.summary.doB>2);assert.ok(alarm);assert.equal(alarm.assetId,'05A')
 assert.equal(alarm.sensorId,'DO01A');assert.deepEqual(alarm.position,point.position);assert.notEqual(alarm.sensorId,'DO02A')
 assert.ok(a.getReading('DO02A').value<.5);assert.ok(s.summary.effluentNH3-b.snapshot().summary.effluentNH3<.05)
 a.advanceSimulated(8*3600-300);b.advanceSimulated(8*3600-300);
 assert.ok(a.snapshot().summary.effluentNH3>b.snapshot().summary.effluentNH3+4)
})
test('organic shock has no independent hydraulic pulse; then attenuation, oxygen demand, delayed effluent',()=>{
 const e=fresh(),base=fresh();e.setScenario('cod-shock');e.advanceSimulated(600);base.advanceSimulated(600)
 let m=e.snapshot().summary;near(m.inflow,base.snapshot().summary.inflow);assert.ok(m.inletCOD>790 && m.eqCOD<400 && m.eqCOD<m.inletCOD)
 assert.ok(live(e,'organic-pulse'));assert.ok(!live(e,'wet-weather-flow'));assert.ok(m.effluentCOD<33 && m.inletCODLoad>300)
 e.advanceSimulated(8*3600-600);base.advanceSimulated(8*3600-600);m=e.snapshot().summary
 assert.ok(m.effluentCOD>D.effluentInstant.cod && m.effluentCOD<m.eqCOD);assert.ok(live(e,'out-cod')&&m.doA<base.snapshot().summary.doA)
 assert.equal(e.getReading('OUT-COD').rangeClass,'unspecified');assert.equal(e.getReading('OUT-COD').status,'warning')
})
test('acknowledge ≠ fix; recovery requires hysteresis, persists in journal, hard reset restores original replay',()=>{
 const e=fresh(),baseline=e.snapshot();e.setScenario('aeration-fault');e.advanceSimulated(300)
 const a=live(e,'aerobic-do-a');assert.ok(a);assert.ok(e.acknowledge(a.id));assert.equal(e.acknowledge(a.id),false)
 assert.ok(live(e,'aerobic-do-a').acknowledged);assert.equal(e.snapshot().equipment['05A_DIFFUSER_GROUP'].state,'fault')
 e.setScenario('normal');assert.ok(live(e,'aerobic-do-a'));assert.ok(e.snapshot().summary.doA<1)
 e.advanceSimulated(1200);const recovered=e.snapshot().alerts.find(x=>x.id===a.id);assert.ok(!recovered.active&&recovered.resolvedAt>a.startedAt)
 assert.ok(recovered.acknowledged);assert.ok(e.snapshot().events.some(x=>x.type==='recovery'));assert.equal(e.acknowledge(a.id),false)
 e.reset();assert.deepEqual(e.snapshot(),baseline);assert.equal(e.history('FIT01').length,11)
})
test('bounded actual pre-roll and trend, stable past snapshots, no future samples, unknown metadata gets no fake value',()=>{
 const e=fresh(),before=e.snapshot();assert.equal(before.time,0);assert.equal(e.history('FIT01')[0].time,-600)
 assert.ok(!e.history('nonexistent').length&&!e.history('toString').length);assert.equal(e.getReading('toString'),undefined)
 assert.throws(()=>{before.summary.inflow=0});assert.throws(()=>{before.readings.FIT01.designRange[1]=8})
 e.setScenario('storm');e.advanceSimulated(16*3600);const h=e.history('LSHH02A')
 assert.equal(h.length,361);assert.ok(h.every(x=>[0,1].includes(x.value)));assert.equal(h.at(-1).time,e.snapshot().time)
 assert.ok(h.every((x,i)=>i===0||x.time-h[i-1].time===60));assert.equal(before.readings.LSHH02A.value,false)
 const custom=new SimulationEngine({sensors:[{id:'future-sensor'}]});assert.equal(custom.getReading('future-sensor').value,null)
 assert.equal(custom.getReading('future-sensor').status,'unavailable');custom.setPaused(true);custom.reset();assert.equal(custom.snapshot().paused,true)
})
test('long run and recovery: no NaN/Infinity, unflagged healthy baseline across a day; low residuals for three inventory accounts',()=>{
 for(const sc of SCENARIOS){
  const e=fresh();e.setScenario(sc.id);e.advanceSimulated(24*3600);
  if(sc.id==='normal')assert.equal(e.snapshot().alerts.length,0)
  e.setScenario('normal');e.advanceSimulated(36*3600);const s=e.snapshot(),d=e.diagnostics();
  assert.ok(Object.values(s.readings).every(x=>typeof x.value==='boolean'||Number.isFinite(x.value)))
  assert.equal(s.summary.activeAlerts,0);assert.ok(s.summary.treatedVolume>20000)
  for(const k of ['storageResidual','demandResidual','codResidualKg','nhResidualKg'])near(d[k],0,1e-5,sc.id+':'+k)
 }
})

test('alarm edges: permitted quality references are not breached at equality; high water/contact trips are inclusive',()=>{
 const rule=k=>RULES.find(r=>r.key===k),cod=rule('out-cod'),a=rule('aerobic-do-a'),h=rule('eq-high'),uv=rule('uvt-low')
 assert.ok(!alarmOn(cod,75)&&alarmOn(cod,75.0001));assert.ok(!alarmOn(a,1.5)&&alarmOn(a,1.4999))
 assert.ok(!alarmOn(uv,65)&&alarmOn(uv,64.999));assert.ok(alarmOn(h,101.1)&&!alarmOn(h,101.0999))
 assert.ok(alarmOn(rule('eq-hold'),1)&&!alarmOn(rule('eq-hold'),0));
 const e=fresh();e.setScenario('aeration-fault');e.advanceSimulated(5);assert.equal(e.snapshot().alerts.length,0);
 e.advanceSimulated(295);const al=live(e,'aerobic-do-a'),r=e.getReading('DO01A');
 assert.ok(al.observedValue<al.threshold);assert.equal(al.threshold,1.5);assert.equal(al.unit,'mg/L');assert.ok(al.thresholdSource.includes('B-1'))
 assert.deepEqual(Object.keys(e.snapshot().equipmentReadings).sort(),['DO01A','DO01C'])
 assert.equal(Object.keys(e.snapshot().readings).length,49);assert.ok(r.assetId==='05A'&&r.status==='critical'&&r.simulated)
 assert.equal(e.getReading('DO01C').assetId,'05B');assert.deepEqual(r.designRange,[0,10]);assert.equal(r.unit,'mg/L')
})