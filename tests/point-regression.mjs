import {chromium} from 'playwright-core'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import {browserExecutable} from './browser-executable.mjs'
const url=new URL(process.env.WATEROPS_URL||'http://127.0.0.1:4177/')
assert.equal(url.hostname,'127.0.0.1')
const out='output/point-regression/'+Date.now()+'-'+url.port
fs.mkdirSync(out,{recursive:true})
const browser=await chromium.launch({executablePath:browserExecutable(),headless:true,args:['--disable-background-timer-throttling','--disable-renderer-backgrounding']})
const report={url:url.href,version:browser.version(),checks:[],errors:[]}
const page=await browser.newPage({viewport:{width:1440,height:900}})
page.on('pageerror',e=>report.errors.push(e.message))
const shot=name=>page.screenshot({path:out+'/'+name+'.png'})
const test=id=>page.getByTestId(id),btn=name=>page.getByRole('button',{name,exact:true})
const search=page.getByRole('searchbox',{name:'搜索监测点'}),rows=page.locator('.stations button'),sel=page.locator('.selection')
const state=()=>page.evaluate(()=>window.__waterops())
const points=[...JSON.parse(fs.readFileSync('public/assets/sensors.json')).sensors,...JSON.parse(fs.readFileSync('public/assets/equipment-registry.json')).devices]
async function filter(q,expected){
 await search.fill(q)
 const ids=await rows.locator('code').allTextContents()
 if(expected)assert.deepEqual(ids.sort(),expected.sort(),q)
 assert(ids.length,q)
 report.checks.push([q,ids]);return ids
}
async function verify(id){
 const p=points.find(x=>x.id===id)
 await page.waitForFunction(({id,pos})=>{const s=window.__waterops();return s.selectedSensor===id&&Math.hypot(...s.target.map((x,i)=>x-pos[i]))<.24},{id,pos:p.position},{timeout:13000})
 const body=await sel.innerText()
 assert(body.includes(id)&&body.includes(p.assetId),body)
 assert(body.includes(id.startsWith('DO01')?'设备派生点':'设计信号'),body)
 if(id.startsWith('DO02'))assert(body.includes('缺氧')&&!body.includes('好氧区溶解氧'))
 if(id.startsWith('DO01'))assert(body.includes('好氧区溶解氧')&&body.includes('mg/L'))
 assert(await sel.locator('.trend').isVisible())
 assert.equal((await state()).sensorCount,49)
 assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1))
 report.checks.push(['located',id,p.position])
}
try{
 await page.goto(new URL('?inspect=1',url).href)
 await page.locator('main[data-status=ready]').waitFor({timeout:90000})
 await btn('监测点位').click()
 assert.equal(await page.locator('.stations>button').count(),49)
 assert.equal(await page.locator('.derived-points button').count(),2)
 assert((await filter('COD')).includes('AIT01-COD'))
 await filter('DO02',['DO02A','DO02B'])
 await filter('溶解氧',['DO01A','DO01C','DO02A','DO02B'])
 await filter('氧化沟 B 好氧',['DO01C'])
 await filter('05A DO01',['DO01A'])
 for(const width of [1440,390]){
  await page.setViewportSize({width,height:width===390?750:900})
  for(const id of ['DO02A','DO01A','DO01C']){
   await filter(' '+id.toLowerCase()+' ',[id])
   await rows.first().click();await verify(id)
   await sel.scrollIntoViewIfNeeded();await shot(width+'-'+id)
   await btn('关闭点位详情').click()
  }
 }
 await page.setViewportSize({width:1440,height:900})
 await btn('监测点位').click();await test('dock-operate').click()
 await test('simulation-speed').selectOption('600')
 await test('scenario-aeration-fault').click()
 const card=test('alert-aerobic-do-a');await card.waitFor()
 await card.getByText('确认',{exact:true}).click()
 const alarm=(await state()).simulation.alerts.find(a=>a.key==='aerobic-do-a')
 assert(alarm.active&&alarm.acknowledged)
 await card.getByTestId('alarm-locate').click();await verify('DO01A')
 assert(await sel.locator('svg[role=img]').isVisible());await shot('fault')
 await btn('运行面板').click();await test('scenario-normal').click()
 await page.waitForFunction(id=>window.__waterops().simulation.alerts.some(a=>a.id===id&&!a.active&&a.resolvedAt>a.startedAt),alarm.id,{timeout:60000})
 report.recovery=(await state()).simulation.alerts.find(a=>a.id===alarm.id)
 await btn('监测点位').click();await filter('DO01A',['DO01A']);await rows.first().click();await verify('DO01A');await shot('recovered')
 assert.deepEqual(report.errors,[]);report.passed=true
}catch(e){report.error=String(e);await shot('error');throw e}
finally{fs.writeFileSync(out+'/report.json',JSON.stringify(report,null,2));console.log(out,report.passed);await browser.close()}
