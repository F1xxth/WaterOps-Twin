// Use the built, dependency-free static bundle. Bind only to loopback. Never serves the parent project.
import http from 'node:http'
import {readFile,stat} from 'node:fs/promises'
import {createReadStream} from 'node:fs'
import {resolve,dirname,extname,sep} from 'node:path'
import {fileURLToPath} from 'node:url'
import {spawn} from 'node:child_process'
const dist=resolve(dirname(fileURLToPath(import.meta.url)),'../dist'),host='127.0.0.1'
const min=Number(process.env.WATEROPS_PORT||4177),max=Math.min(65535,min+12)
if(!Number.isInteger(min)||min<1024||min>65535)throw Error('Invalid local port')
const identity='waterops-local-atlas-stage2'
const manifest=JSON.parse(await readFile(resolve(dist,'assets/manifest.json'),'utf8').catch(()=>{throw Error('缺少已构建的真实模型，请在项目目录执行 npm run build 后再启动。')}))
if(!manifest.parts?.length)throw Error('真实资产清单为空')
const types={'.html':'text/html; charset=utf-8','.js':'text/javascript; charset=utf-8','.css':'text/css; charset=utf-8','.json':'application/json; charset=utf-8','.glb':'model/gltf-binary','.bin':'application/octet-stream','.svg':'image/svg+xml','.png':'image/png','.jpg':'image/jpeg','.webp':'image/webp','.txt':'text/plain; charset=utf-8','.md':'text/markdown; charset=utf-8'}
const serve=async(req,res)=>{try{if(!['GET','HEAD'].includes(req.method??'')){res.writeHead(405,{Allow:'GET, HEAD'});res.end();return}
 const path=decodeURIComponent(new URL(req.url??'/','http://localhost').pathname)
 if(path==='/__waterops_health'){res.writeHead(200,{'Content-Type':'application/json; charset=utf-8','Cache-Control':'no-store'});res.end(JSON.stringify({app:identity}));return}
 const file=resolve(dist,'.'+(path==='/'?'/index.html':path));if(!file.startsWith(dist+sep)){res.writeHead(403);res.end();return}
 const info=await stat(file).catch(()=>null);if(!info||!info.isFile()){res.writeHead(404);res.end('Not found');return}
 res.writeHead(200,{'Content-Type':types[extname(file)]??'application/octet-stream','Content-Length':info.size,'Cache-Control':'no-cache','X-Content-Type-Options':'nosniff','Referrer-Policy':'no-referrer','Cross-Origin-Resource-Policy':'same-origin'})
 if(req.method==='HEAD'){res.end();return}const stream=createReadStream(file);stream.on('error',()=>res.destroy());stream.pipe(res)
 }catch{if(!res.headersSent)res.writeHead(400);res.end('Invalid path')}}
function openTab(url){if(process.argv.includes('--open')&&process.platform==='win32'){const p=spawn('rundll32.exe',['url.dll,FileProtocolHandler',url],{detached:true,stdio:'ignore',windowsHide:true});p.unref()}}
for(let port=min;port<=max;port++){const home='http://'+host+':'+port+'/';const server=http.createServer(serve);try{await new Promise((ok,no)=>{server.once('error',no);server.listen({host,port},ok)});console.log('WaterOps Twin  '+home+'  (Ctrl+C 停止 / stop)');openTab(home);break}catch(e){server.close();if(e.code!=='EADDRINUSE')throw e
 try{const r=await fetch(home+'__waterops_health',{signal:AbortSignal.timeout(500)});if(r.ok&&(await r.json()).app===identity){console.log('已在运行：'+home);openTab(home);break}}catch{}if(port===max)throw Error('没有空闲的本机端口。请用 WATEROPS_PORT 选择 1024–65535 间的端口。')
}}
