import {test} from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {SimulationEngine} from '../src/simulation/index.ts'
import {ROUTES,TOUR_FLOW,presentSimulation,pathsFor,speedFor,colorFor} from '../src/process/state.ts'
const asset=n=>JSON.parse(readFileSync(new URL('../public/assets/'+n,import.meta.url),'utf8'))
const m=asset('manifest.json'),sensors=asset('sensors.json').sensors,devices=asset('equipment-registry.json').devices
const setup=()=>new SimulationEngine({sensors,equipment:devices})
const route=id=>ROUTES.find(r=>r.id===id)
test('all visual topology endpoints are actual original facility IDs; original 49/21 signal count',()=>{
 const ids=new Set(m.labels.map(l=>l.id));assert.equal(sensors.length,49);assert.equal(new Set(sensors.map(s=>s.stationId)).size,21)
 assert(ROUTES.every(r=>ids.has(r.from)&&ids.has(r.to)));assert.equal(new Set(ROUTES.map(r=>r.id)).size,ROUTES.length)
 assert.equal(route('06A-17').kind,'return');assert.equal(route('17-20A').kind,'sludge');assert.equal(route('21-03A').kind,'return')
 assert.equal(route('14-05A').kind,'air')
})
test('all seven tour stages retain engineering routes; no fake device endpoints',()=>{
 for(let i=0;i<7;i++){const routes=pathsFor('tour',presentSimulation(null),i);assert(routes.length>0);assert(TOUR_FLOW[i].anchors.every(x=>m.labels.some(l=>l.id===x)))}
 assert(pathsFor('tour',presentSimulation(null),6).some(r=>r.kind==='sludge'))
})
test('air failure instant supply factor but actual delayed DO alert; B unaffected; actual recovery',()=>{
 const e=setup();e.setScenario('aeration-fault');let s=e.snapshot(),p=presentSimulation(s)
 assert.equal(p.phase,'input');assert.equal(p.labels.find(x=>x.id==='oxygen-a').gauge,0);assert.equal(p.labels.find(x=>x.id==='oxygen-b').gauge,1)
 assert.equal(speedFor(route('14-05A'),s,'operate'),0);assert.equal(speedFor(route('14-05B'),s,'operate'),1);assert(!s.alerts.some(a=>a.active))
 e.advanceSimulated(390);s=e.snapshot();p=presentSimulation(s);assert(s.summary.doA<1.5&&s.summary.doB>1.5);assert.equal(p.labels[0].anchorId,'DO01A');assert.equal(p.labels[1].anchorId,'DO01C');assert.equal(p.labels[2].anchorId,'OUT-NH3N')
 assert(s.alerts.some(x=>x.sensorId==='DO01A'&&x.active))
 e.setScenario('normal');s=e.snapshot();p=presentSimulation(s);assert(p.recovery);assert.equal(p.context,'aeration-fault');assert(s.summary.doA<1.5);assert.equal(p.labels[0].gauge,1)
})
test('storm inlet versus process flows differ and both covered-tank bars use actual equalized level',()=>{
 const e=setup();e.setScenario('storm');e.advanceSimulated(1800);const s=e.snapshot(),p=presentSimulation(s)
 assert(s.summary.inflow>s.summary.processFlow);assert(s.summary.processFlow<=650.001);assert(speedFor(route('01-02'),s,'operate')>speedFor(route('04A-05A'),s,'operate'))
 const a=p.labels.find(l=>l.id==='eq-a'),b=p.labels.find(l=>l.id==='eq-b');assert.equal(a.anchorId,'LIT02A');assert.equal(b.anchorId,'LIT02B');assert.equal(a.gauge,b.gauge);assert.equal(a.value,s.summary.eqLevel.toFixed(2)+' m');assert(a.gauge>=0&&a.gauge<=1)
})
test('COD color is local to nodes with model values; no instant whole-plant discoloration',()=>{
 const e=setup();e.setScenario('cod-shock');e.advanceSimulated(600);let s=e.snapshot(),p=presentSimulation(s)
 assert(s.summary.inletCOD>500);assert.notEqual(colorFor(route('01-02'),s,'operate',p),colorFor(route('09-10'),s,'operate',p));assert.equal(colorFor(route('04A-05A'),s,'operate',p),'#77dedc')
 const early=s.summary.effluentCOD;e.advanceSimulated(26400);s=e.snapshot();p=presentSimulation(s)
 assert(s.summary.effluentCOD>early+8);assert.equal(p.labels.find(l=>l.id==='cod-outlet').value,s.summary.effluentCOD.toFixed(0)+' mg/L');assert.equal(p.labels.find(l=>l.id==='cod-outlet').anchorId,'OUT-COD')
})
test('reset clears event context; invisible free exploration stays independent of simulation',()=>{
 const e=setup();e.setScenario('storm');e.advanceSimulated(900);e.reset();const s=e.snapshot();assert.equal(presentSimulation(s).context,'normal');assert.deepEqual(pathsFor('hidden',presentSimulation(s),0),[])
})
