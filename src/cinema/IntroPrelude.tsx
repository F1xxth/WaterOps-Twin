import {useEffect,useLayoutEffect,useRef} from 'react'
import {MAX_SOURCE_TIME,OpenShanshuiWorld,preparePrelude} from './openShanshui'
type PreludeProps={elapsed:number;active:boolean}
type Mounted={outer:HTMLDivElement;screen:HTMLCanvasElement;mist:HTMLDivElement;world:OpenShanshuiWorld|null;closed:boolean;disposeAfterFade:()=>void}
let mounted:Mounted|null=null
let currentTime=0
const clamp=(x:number)=>Math.max(0,Math.min(x,1))
const smooth=(a:number,b:number,x:number)=>{const y=clamp((x-a)/(b-a));return y*y*(3-2*y)}
const END=6.64

// Prefetch only on a genuine first visit that will play the intro. Main
// plant load is larger than this 2.6MB original excerpt. No music/audio.
if(typeof window!=='undefined'){
  let first=true
  try{first=localStorage.getItem('waterops-intro-v2')!=='1'&&!new URLSearchParams(location.search).has('inspect')&&!matchMedia('(prefers-reduced-motion: reduce)').matches}catch{/* storage may be denied */}
  if(first)void preparePrelude().catch(()=>{})
}

/** Same RAF as PlantScene. true ONLY when the visible native source excerpt
 * covers every pixel; this permits skipping the expensive plant render. */
export function drawPrelude(elapsed:number):boolean{
  currentTime=Number.isFinite(elapsed)?elapsed:0
  const m=mounted;if(!m||m.closed)return false
  const {outer,mist,world,screen}=m
  if(currentTime>=END){
    outer.dataset.phase='finished';outer.dataset.opacity='0';outer.style.display='none'
    if(world)m.disposeAfterFade()
    return false
  }
  const t=Math.min(currentTime,MAX_SOURCE_TIME),fade=1-smooth(5.74,END,currentTime)
  const white=smooth(4.78,5.42,currentTime)
  outer.style.display='block';outer.style.opacity=String(fade)
  outer.dataset.opacity=fade.toFixed(4)
  mist.style.opacity=String(white)
  outer.dataset.cloudOpacity=white.toFixed(4)
  outer.dataset.sourceTime=t.toFixed(4)
  if(!world){outer.style.opacity='0';return false}
  if(currentTime<=5.72){
    try{
      world.draw(t,outer.clientWidth,outer.clientHeight)
      outer.dataset.cards=String(world.cardCount)
      outer.dataset.visibleCards=String(world.visibleCards)
      outer.dataset.drawCalls=String(world.calls)
      outer.dataset.camera=world.cameraPosition.map(x=>x.toFixed(3)).join(',')
      screen.style.visibility='visible'
    }catch(e){
      outer.dataset.phase='fallback';outer.dataset.reason=String(e)
      m.disposeAfterFade();outer.style.display='none';return false
    }
  }
  outer.dataset.phase=currentTime>=4.78?'crossfade':'active'
  return fade>=.99999
}

export function IntroPrelude({elapsed,active}:PreludeProps){
  const outer=useRef<HTMLDivElement>(null),screen=useRef<HTMLCanvasElement>(null),mist=useRef<HTMLDivElement>(null)
  useLayoutEffect(()=>{
    if(!active||!outer.current||!screen.current||!mist.current)return
    let dead=false
    const m:Mounted={outer:outer.current,screen:screen.current,mist:mist.current,world:null,closed:false,disposeAfterFade:()=>{m.world?.dispose();m.world=null}}
    mounted=m;m.outer.dataset.phase='loading';currentTime=elapsed
    void preparePrelude().then(assets=>{
      if(dead||m.closed||currentTime>=END)return
      const world=new OpenShanshuiWorld(m.screen,assets)
      m.world=world
      drawPrelude(currentTime)
    }).catch(e=>{
      if(!dead){m.outer.dataset.phase='fallback';m.outer.dataset.reason=String(e);m.outer.style.display='none'}
    })
    return()=>{dead=true;m.closed=true;m.disposeAfterFade();if(mounted===m)mounted=null}
    // Active transitions construct/release the renderer once, not every tick.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  },[active])
  // Host tick is the primary driver. The prop handles component's first frame
  // and makes it usable independently in a reduced cadence/test integration.
  useEffect(()=>{if(active&&(!mounted?.world||currentTime===0||elapsed>currentTime+.09||elapsed<currentTime-.3))drawPrelude(elapsed)},[elapsed,active])
  if(!active)return null
  return <div ref={outer} aria-hidden="true" data-openshanshui-prelude="" data-phase="loading" style={{position:'absolute',inset:0,overflow:'hidden',pointerEvents:'none',opacity:0}}>
    <canvas ref={screen} aria-hidden="true" style={{display:'block',width:'100%',height:'100%',visibility:'hidden'}}/>
    {/* A localized veil blooms to white, then the outer layer becomes
        transparent over the real WaterOps gold scene. No flash, no video. */}
    <div ref={mist} style={{position:'absolute',inset:0,pointerEvents:'none',opacity:0,background:'radial-gradient(ellipse at 50% 73%, #fff 0%, rgba(255,255,255,.99) 45%, #fff 100%)'}}/>
  </div>
}
