/**
 * OpenShanshui real-time web excerpt (Ink, Then Mountains).
 * Copyright (c) 2026 Flowith, MIT. See public/assets/intro/LICENSE + NOTICE.
 * Source a468ff02c67ef5e705d9072b2dd2dfb31346e6f4 examples/web/index.html.
 * Reused: exact source layout, paintings, Blender camera, style/sky/sea/peak
 * shaders/peak-rise/billboard math. Adapted: host lifecycle, loading, viewport,
 * excerpt selection and transparent white transition. No soundtrack, watermark,
 * Flowith mark, moon, halo, end card, or runtime network beyond local assets.
 */
import * as THREE from 'three'

type V3=[number,number,number]
type Key={position:V3;quaternion_wxyz:[number,number,number,number];lens_mm:number;style_fronts_m:V3;style_edges_m:V3;night_sky:number;colossus_risen:number}
type Peak={id:number;painting:string;colossus:boolean;textures:Record<string,string>;base:V3;height:number;width:number;mirrored:boolean;rises_at_s:number;rise_seconds:number}
type Layout={fps:number;sensor_width_mm:number;aspect:[number,number];styles:{order:string[];spread_from:V3[]};cloud_sea_top_m:number;peaks:Peak[];camera:Key[]}
type Assets={layout:Layout;images:Map<string,HTMLImageElement>}
export const MAX_SOURCE_TIME=130/24
const ROOT=import.meta.env.BASE_URL+'assets/intro/'
const files=Array.from({length:16},(_,i)=>'peaks/s'+(i<8?1:2)+'p'+(i%8)+'_ink_L2.png')
let loaded:Promise<Assets>|null=null
function image(p:string){return new Promise<HTMLImageElement>((resolve,reject)=>{const i=new Image();i.onload=()=>resolve(i);i.onerror=()=>reject(new Error('OpenShanshui image '+p));i.src=ROOT+p})}
export function preparePrelude(){
  if(!loaded)loaded=Promise.all([fetch(ROOT+'layout.json').then(r=>{if(!r.ok)throw Error('OpenShanshui layout '+r.status);return r.json() as Promise<Layout>}),Promise.all(files.map(async p=>[p,await image(p)] as const))]).then(([layout,images])=>({layout,images:new Map(images)})).catch(e=>{loaded=null;throw e})
  return loaded
}

const B2T = ([x, y, z]:V3) => new THREE.Vector3(x, z, -y);
const lin = (c:number[]) => c.map(x => x > 0.04045 ? ((x + 0.055) / 1.055) ** 2.4 : x / 12.92);
const ss = (x:number) => { const y = Math.min(Math.max(x, 0), 1); return y * y * (3 - 2 * y); };
// display colours per style from original web/index.html + flight.py's PAL
const PAL = {
  HOR: [[.90, .86, .76], [.90, .85, .74], [.90, .86, .77], [.30, .37, .43]], TOP: [[.85, .79, .66], [.85, .78, .64], [.85, .80, .68], [.13, .20, .27]],
  FAR: [[.83, .83, .81], [.80, .84, .85], [.72, .84, .88], [.24, .32, .39]], CLOUD: [[.94, .92, .87], [.94, .92, .86], [.93, .94, .91], [.68, .73, .77]],
  CLSH: [[.74, .73, .70], [.76, .77, .76], [.62, .76, .78], [.25, .32, .39]] };
const v3s = (a:number[][]) => a.map(c => new THREE.Vector3(...lin(c)));
const NOISE = `
  float h3(vec3 p) { return fract(sin(dot(p, vec3(127.1, 311.7, 74.7))) * 43758.5453); }
  float vn(vec3 p) { vec3 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f);
    return mix(mix(mix(h3(i), h3(i + vec3(1,0,0)), f.x), mix(h3(i + vec3(0,1,0)), h3(i + vec3(1,1,0)), f.x), f.y),
               mix(mix(h3(i + vec3(0,0,1)), h3(i + vec3(1,0,1)), f.x), mix(h3(i + vec3(0,1,1)), h3(i + vec3(1,1,1)), f.x), f.y), f.z); }
  float fbm(vec3 p) { return .5 * vn(p) + .3 * vn(p * 2.03) + .2 * vn(p * 4.11); }
  uniform vec3 org[3]; uniform float front[3]; uniform float edge[3]; uniform float sky[3];
  uniform vec3 hor[4]; uniform vec3 far[4]; uniform vec3 top[4]; uniform vec3 cloud[4]; uniform vec3 clsh[4]; uniform vec3 camPos;
  // how far each style's front has come at this point: 0 = not yet, 1 = fully in (a ragged edge, like ink soaking into silk)
  vec3 bloom(vec3 w) { float wob = fbm(w / 650.) - .5; vec3 m;
    for (int k = 0; k < 3; k++) m[k] = smoothstep(-1., 1., (front[k] - (distance(w, org[k]) + wob * edge[k] * 5.)) / edge[k]);
    return m; }
  vec3 chain(vec3 c[4], vec3 m) { return mix(mix(mix(c[0], c[1], m.x), c[2], m.y), c[3], m.z); }
  vec3 wash(vec3 col, vec3 m, float d) {             // aerial perspective: toward the pale far colour, then the silk
    vec3 mh = max(m, vec3(sky[0], sky[1], sky[2]));
    col = mix(col, chain(far, mh), (1. - exp(-d / 5500.)) * .72);
    return mix(col, chain(hor, mh), (1. - exp(-d / 15000.)) * .7); }`;
const VERT = `varying vec2 vUv; varying vec3 vW; void main() { vUv = uv; vec4 w = modelMatrix * vec4(position, 1.); vW = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }`;
const peakFrag = NOISE + `uniform sampler2D t0, t1, t2, t3; uniform float shadow; uniform float hazeZ; uniform float hero; varying vec2 vUv; varying vec3 vW;
  void main() { vec3 m = bloom(vW); vec4 a = texture2D(t0, vUv), b = texture2D(t1, vUv), c = texture2D(t2, vUv), d = texture2D(t3, vUv);
    vec4 p = mix(mix(mix(a, b, m.x), c, m.y), d, m.z); float dist = distance(vW, camPos);
    vec3 col = mix(vec3(.033, .044, .062), p.rgb, shadow);                     // the colossus is a dark shadow until it rises whole
    col = mix(wash(col, m, dist), col, .55 * hero);                           // the colossus keeps its colour (about half the wash)
    col = mix(col, chain(hor, max(m, vec3(sky[0], sky[1], sky[2]))), smoothstep(0., 1700., vW.y - hazeZ));   // its top lost in the sky
    float al = p.a * smoothstep(90., 210., dist) * smoothstep(30., 210., vW.y + (fbm(vW / 260.) - .5) * 320.);   // every foot melts into mist
    if (al < .003) discard;
    gl_FragColor = vec4(col, al);
    #include <colorspace_fragment>
  }`;
const Q0 = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(1, 0, 0), -Math.PI / 2);

export class OpenShanshuiWorld{
  private renderer:THREE.WebGLRenderer
  private scene=new THREE.Scene()
  private camera:THREE.PerspectiveCamera
  private skyMat:THREE.ShaderMaterial
  private skyBox:THREE.Mesh
  private sea:THREE.Mesh
  private materials:THREE.Material[]=[]
  private textures:THREE.Texture[]=[]
  private geometries:THREE.BufferGeometry[]=[]
  private cards:Array<{mesh:THREE.Mesh<THREE.PlaneGeometry,THREE.ShaderMaterial>;p:Peak;base:THREE.Vector3}>=[]
  private L:Layout
  private U:{[key:string]:THREE.IUniform}
  private width=0;private height=0;private last=-1
  private disposed=false
  constructor(canvas:HTMLCanvasElement,assets:Assets){
    const L=this.L=assets.layout
    // Same pinhole and shading, with original horizontal film FOV preserved
    // across our host viewport. No extra animation loop or sound clock.
    const renderer=this.renderer=new THREE.WebGLRenderer({canvas,antialias:true,alpha:false,powerPreference:'high-performance'})
    renderer.setPixelRatio(1);renderer.outputColorSpace=THREE.SRGBColorSpace
    const camera=this.camera=new THREE.PerspectiveCamera(40,L.aspect[0]/L.aspect[1],20,200000)
    const scene=this.scene
    const U=this.U={
      org:{value:L.styles.spread_from.map(B2T)},front:{value:[-400,-400,-400]},edge:{value:[50,250,600]},
      sky:{value:[0,0,0]},hor:{value:v3s(PAL.HOR)},far:{value:v3s(PAL.FAR)},top:{value:v3s(PAL.TOP)},
      cloud:{value:v3s(PAL.CLOUD)},clsh:{value:v3s(PAL.CLSH)},camPos:{value:new THREE.Vector3()}
    }
    // Upstream night/moon assets never occur in this excerpt: using 1px
    // neutral input for their zero-weight sampler instead of requesting them.
    const nightSky=new THREE.DataTexture(new Uint8Array([255,255,255,255]),1,1);nightSky.needsUpdate=true;this.textures.push(nightSky)
    const skyMat = new THREE.ShaderMaterial({ uniforms: { ...U, night: { value: 0 }, nsky: { value: nightSky }, res: { value: new THREE.Vector2(1, 1) } }, depthWrite: false, depthTest: false, side: THREE.BackSide,
  vertexShader: `varying vec3 vD; void main() { vD = position; gl_Position = (projectionMatrix * modelViewMatrix * vec4(position, 1.)).xyww; }`,
  fragmentShader: NOISE + `uniform float night; uniform sampler2D nsky; uniform vec2 res; varying vec3 vD;
    void main() { vec3 d = normalize(vD); float g = smoothstep(0., .35, d.y); vec3 s = vec3(sky[0], sky[1], sky[2]);
      vec3 c = mix(chain(hor, s), chain(top, s), g);
      vec3 n = texture2D(nsky, gl_FragCoord.xy / res).rgb; c = mix(c, n, night);
      gl_FragColor = vec4(c, 1.);
      #include <colorspace_fragment>
    }` });
const skyBox = new THREE.Mesh(new THREE.SphereGeometry(1000, 32, 16), skyMat); skyBox.renderOrder = -2; skyBox.frustumCulled = false; scene.add(skyBox); 
    this.skyMat=skyMat;this.skyBox=skyBox;this.materials.push(skyMat);this.geometries.push(skyBox.geometry)
    const seaNight=nightSky
    const seaMat = new THREE.ShaderMaterial({ uniforms: { ...U, nt: { value: seaNight } }, vertexShader: VERT,
  fragmentShader: NOISE + `uniform sampler2D nt; varying vec3 vW;
    void main() { vec3 m = bloom(vW); float n = fbm(vW * vec3(1. / 900., 1., 1. / 900.)) * .7 + fbm(vW / 180.) * .3;
      vec3 c = mix(chain(clsh, m), chain(cloud, m), smoothstep(.25, .75, n));
      vec3 nc = texture2D(nt, vW.xz / 7000.).rgb; c = mix(c, nc, m.z);
      gl_FragColor = vec4(wash(c, m, distance(vW, camPos)), 1.);
      #include <colorspace_fragment>
    }` });
const sea = new THREE.Mesh(new THREE.PlaneGeometry(240000, 240000).rotateX(-Math.PI / 2), seaMat);
sea.position.y = L.cloud_sea_top_m; sea.renderOrder = -1; scene.add(sea);
    this.sea=sea;this.materials.push(seaMat);this.geometries.push(sea.geometry)
    const mats:Record<string,THREE.ShaderMaterial>={}
    const quad=new THREE.PlaneGeometry(1,1).translate(0,.5,0);this.geometries.push(quad)
    for(const p of L.peaks){
      if(p.colossus||p.rises_at_s>MAX_SOURCE_TIME)continue
      if(!mats[p.painting]){
        const path=p.textures.ink.replace('_L1','_L2'),im=assets.images.get(path)
        if(!im)throw Error('Missing original painting '+path)
        const tex=new THREE.Texture(im);tex.colorSpace=THREE.SRGBColorSpace;tex.anisotropy=Math.min(8,renderer.capabilities.getMaxAnisotropy());tex.needsUpdate=true;this.textures.push(tex)
        // For this exact excerpt, upstream style fronts stay at -400; the
        // first style-front advance is immediately after frame 131. All four samplers safely share ink.
        const t=[tex,tex,tex,tex]
        mats[p.painting]=new THREE.ShaderMaterial({uniforms:{...U,t0:{value:t[0]},t1:{value:t[1]},t2:{value:t[2]},t3:{value:t[3]},
          shadow:{value:1},hazeZ:{value:99999},hero:{value:0}},vertexShader:VERT,fragmentShader:peakFrag,transparent:true,depthWrite:false,side:THREE.DoubleSide})
        this.materials.push(mats[p.painting])
      }
      const mesh=new THREE.Mesh(quad,mats[p.painting])
      mesh.scale.set(p.width*(p.mirrored?-1:1),p.height,1)
      const base=B2T(p.base);mesh.position.copy(base);scene.add(mesh);this.cards.push({mesh,p,base})
    }
  }
  get cardCount(){return this.cards.length}
  get visibleCards(){return this.cards.filter(c=>c.mesh.visible).length}
  get calls(){return this.renderer.info.render.calls}
  get cameraPosition(){return this.camera.position.toArray()}
  private setLens(mm:number){const camera=this.camera,L=this.L;camera.fov=THREE.MathUtils.radToDeg(2*Math.atan(L.sensor_width_mm/2/mm/camera.aspect));camera.updateProjectionMatrix()}
  // Original quarter-frame camera interpolation. No reconstruction by eye.
  private filmCamera(t:number){
    const L=this.L,camera=this.camera
    const f = Math.min(L.camera.length - 1, Math.max(0, t * L.fps)), i = Math.floor(f), j = Math.min(i + 1, L.camera.length - 1), k = f - i, A = L.camera[i], Bc = L.camera[j];
    camera.position.copy(B2T(A.position)).lerp(B2T(Bc.position), k);
    const qa = new THREE.Quaternion(A.quaternion_wxyz[1], A.quaternion_wxyz[2], A.quaternion_wxyz[3], A.quaternion_wxyz[0]);
    const qb = new THREE.Quaternion(Bc.quaternion_wxyz[1], Bc.quaternion_wxyz[2], Bc.quaternion_wxyz[3], Bc.quaternion_wxyz[0]);
    camera.quaternion.copy(Q0).multiply(qa.slerp(qb, k));
    this.setLens(A.lens_mm * (1 - k) + Bc.lens_mm * k);
  }
  private setWorld(t:number){
    const {L,U,cards,skyMat}=this
    const f = Math.min(L.camera.length - 1, Math.max(0, t * L.fps)), i = Math.floor(f), j = Math.min(i + 1, L.camera.length - 1), k = f - i, A = L.camera[i], Bc = L.camera[j];
    for (let s = 0; s < 3; s++) { U.front.value[s] = A.style_fronts_m[s] * (1 - k) + Bc.style_fronts_m[s] * k; U.edge.value[s] = A.style_edges_m[s] * (1 - k) + Bc.style_edges_m[s] * k; }
    const R=U.front.value,night = A.night_sky * (1 - k) + Bc.night_sky * k;
    U.sky.value = [ss((R[0] - 3000) / 20000), ss((R[1] - 500) / 9000), night]; skyMat.uniforms.night.value = ss((night - .35) / .65);
    const clamp = (x:number) => Math.min(Math.max(x, 0), 1);
    for(const c of cards){
      const e=1-(1-clamp((t-c.p.rises_at_s)/c.p.rise_seconds))**3
      c.mesh.position.y=c.base.y-(1-e)*(c.p.height+60)
      // Cull only wholly underwater cards (fully obscured by opaque sea).
      // THREE's normal frustum culling handles off-screen risen cards.
      c.mesh.visible=c.mesh.position.y+c.p.height>this.L.cloud_sea_top_m
    }
  }
  draw(seconds:number,w:number,h:number){
    if(this.disposed)return
    const t=Math.min(MAX_SOURCE_TIME,Math.max(0,seconds));w=Math.floor(w);h=Math.floor(h)
    if(w<2||h<2)return
    if(w===this.width&&h===this.height&&Math.abs(t-this.last)<.0005)return
    if(w!==this.width||h!==this.height){
      // limit fragment work on Retina/4K, but preserve full horizontal framing.
      const scale=Math.min(1,1600/w,900/h);this.renderer.setSize(Math.round(w*scale),Math.round(h*scale),false)
      this.camera.aspect=w/h;this.skyMat.uniforms.res.value.set(w*scale,h*scale)
      this.width=w;this.height=h
    }
    this.last=t;this.filmCamera(t);this.setWorld(t)
    this.U.camPos.value.copy(this.camera.position);this.skyBox.position.copy(this.camera.position)
    for(const c of this.cards){if(c.mesh.visible)c.mesh.rotation.y=Math.atan2(this.camera.position.x-c.mesh.position.x,this.camera.position.z-c.mesh.position.z)}
    this.sea.position.x=this.camera.position.x;this.sea.position.z=this.camera.position.z
    this.renderer.render(this.scene,this.camera)
  }
  dispose(){
    if(this.disposed)return
    this.disposed=true
    this.materials.forEach(m=>m.dispose());this.geometries.forEach(g=>g.dispose());this.textures.forEach(t=>t.dispose())
    this.scene.clear();this.renderer.dispose()
    // Explicitly release the transient prelude GL context; the host's main
    // scene/context is independent and must not be touched.
    this.renderer.forceContextLoss()
  }
}
