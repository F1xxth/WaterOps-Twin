import {existsSync} from 'node:fs'

export function browserExecutable(){
  const explicit=process.env.WATEROPS_BROWSER
  if(explicit){if(!existsSync(explicit))throw Error('WATEROPS_BROWSER does not point to a valid file: '+explicit);return explicit}
  const candidates=process.platform==='win32'?[
    'C:/Program Files/Google/Chrome/Application/chrome.exe',
    'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe',
    'C:/Program Files/Microsoft/Edge/Application/msedge.exe',
    'C:/Program Files/Chromium/Application/chrome.exe'
  ]:process.platform==='darwin'?[
    '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
    '/Applications/Microsoft Edge.app/Contents/MacOS/Microsoft Edge',
    '/Applications/Chromium.app/Contents/MacOS/Chromium'
  ]:[
    '/usr/bin/google-chrome','/usr/bin/google-chrome-stable','/usr/bin/chromium','/usr/bin/chromium-browser','/usr/bin/microsoft-edge'
  ]
  const found=candidates.find(existsSync)
  if(!found)throw Error('Install Chrome, Edge or Chromium, or set WATEROPS_BROWSER to its executable path.')
  return found
}
