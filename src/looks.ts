import * as T from 'three'
import type { Look, V3 } from './schema'
import { isV3, safeAssetUrl } from './schema'

/** Display sky modeled from the source Blender world nodes, not from a flat approximate tint.
 * Atlas materials are pre-display-referred by Blender; keep them out of browser tonemapping.
 */
type SkyRecipe={low:V3;high:V3;fire:V3;night?:boolean;sun?:boolean;exposureEv:number}
export const worldRecipes:Record<string,SkyRecipe>={
 dawn:{low:[1.18,.95,.74],high:[.19,.43,.61],fire:[1,.59,.27],exposureEv:.18},
 day:{low:[1,.99,.86],high:[.08,.37,.61],fire:[1,.85,.69],sun:false,exposureEv:-.08},
 gold:{low:[1.62,.58,.205],high:[.105,.155,.36],fire:[1,.31,.05],exposureEv:.19},
 night:{low:[.18,.228,.415],high:[.009,.028,.1],fire:[.46,.68,1],night:true,exposureEv:.38}
}
const vert='varying vec3 dir;void main(){dir=position;vec4 clip=projectionMatrix*modelViewMatrix*vec4(position,1.);gl_Position=clip.xyww;}'
const frag=`
varying vec3 dir;
uniform vec3 low,high,fire,sunDir,displayLow,displayHigh;
uniform float useDisplay;uniform sampler2D cloudMap;
uniform float drawSun,nightScale;
float hash(vec3 p){p=fract(p*.3183099+.19);p*=17.;return fract(p.x*p.y*p.z*(p.x+p.y+p.z));}
float noise3(vec3 p){
 vec3 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);
 return mix(mix(mix(hash(i),hash(i+vec3(1,0,0)),f.x),mix(hash(i+vec3(0,1,0)),hash(i+vec3(1,1,0)),f.x),f.y),
 mix(mix(hash(i+vec3(0,0,1)),hash(i+vec3(1,0,1)),f.x),mix(hash(i+vec3(0,1,1)),hash(i+vec3(1,1,1)),f.x),f.y),f.z);
}
float halo(float ds,float r,float inner){return 1.-smoothstep(inner,r,ds);}
void main(){
 vec3 d=normalize(dir);float a=clamp((d.y-.035)/.37,0.,1.);vec3 c=mix(displayLow,displayHigh,a);
 vec2 cloudUv=vec2(atan(d.z,d.x)/6.283185+.5,asin(clamp(d.y,-1.,1.))/3.141593+.5);float n=texture2D(cloudMap,cloudUv).r;
 c=mix(c,.93*displayLow,smoothstep(.39,.74,n)*.35);
 float dist=length(d-sunDir);
 float glow=halo(dist,.48,0.)*.56+halo(dist,.21,0.)*.68+halo(dist,.094,0.)*1.2+halo(dist,.042,0.)*2.7+halo(dist,.023,.02162)*16.;
 float haloStrength=1.-exp(-drawSun*nightScale*glow*.72);c=mix(c,mix(normalize(fire),vec3(1.,.97,.92),smoothstep(.13,3.5,glow)),haloStrength);gl_FragColor=vec4(c,1.);
 #include <colorspace_fragment>
}`
function makeCloudTexture(){
 const w=512,h=256,rgba=new Uint8Array(w*h*4);const fract=(n:number)=>n-Math.floor(n);const hash=(x:number,y:number)=>fract(Math.sin(x*57.13+y*124.11+13.74)*43758.5453123);const smooth=(v:number)=>v*v*(3-2*v);
 const noise=(u:number,v:number,cx:number,cy:number)=>{const x=u*cx,y=v*cy,ix=Math.floor(x),iy=Math.floor(y),a=smooth(x-ix),b=smooth(y-iy),l=T.MathUtils.lerp;return l(l(hash(ix%cx,iy),hash((ix+1)%cx,iy),a),l(hash(ix%cx,iy+1),hash((ix+1)%cx,iy+1),a),b)};
 for(let y=0;y<h;y++)for(let x=0;x<w;x++){const u=x/w,v=y/h,n=.66*noise(u,v,12,42)+.23*noise(u,v,24,84)+.11*noise(u,v,48,168),i=4*(y*w+x);rgba[i]=rgba[i+1]=rgba[i+2]=Math.round(n*255);rgba[i+3]=255}
 const t=new T.DataTexture(rgba,w,h);t.wrapS=T.RepeatWrapping;t.magFilter=T.LinearFilter;t.minFilter=T.LinearFilter;t.needsUpdate=true;return t
}
export function createSky(){
 return new T.Mesh(new T.SphereGeometry(1,36,20),new T.ShaderMaterial({side:T.BackSide,depthTest:false,depthWrite:false,toneMapped:false,uniforms:{displayLow:{value:new T.Color('#cdcdc8')},displayHigh:{value:new T.Color('#5fa0bc')},useDisplay:{value:1},cloudMap:{value:makeCloudTexture()},low:{value:new T.Color(1,.99,.86)},high:{value:new T.Color(.08,.37,.61)},fire:{value:new T.Color(1,.85,.69)},sunDir:{value:new T.Vector3(0,1,0)},drawSun:{value:0},nightScale:{value:1}},vertexShader:vert,fragmentShader:frag}))
}
export function setSky(m:T.ShaderMaterial,id:string,v:Look,dir:T.Vector3){
 const key=id.toLowerCase(),r=worldRecipes[key]??worldRecipes.day;const src=(v.skyRecipe as Partial<SkyRecipe>|undefined)??{};
 const low=isV3(src.low)?src.low:r.low,high=isV3(src.high)?src.high:r.high,fire=isV3(src.fire)?src.fire:r.fire
 for(const [k, val] of [['low',low],['high',high],['fire',fire]] as const)m.uniforms[k].value.setRGB(...val)
 const palette:Record<string,[string,string]>={dawn:['#d9d1ca','#90b1c3'],day:['#cdcdc8','#5fa0bc'],gold:['#ecbb9f','#5e7bac'],night:['#8a99b8','#012e5d']};const ends=palette[key]??palette.day;
 m.uniforms.displayLow.value.set(typeof v.horizonDisplay==='string'?v.horizonDisplay:ends[0]);m.uniforms.displayHigh.value.set(typeof v.skyDisplay==='string'?v.skyDisplay:ends[1]);
 m.uniforms.drawSun.value=key==='day'?0:1;m.uniforms.nightScale.value=key==='night'?.285:1;m.uniforms.sunDir.value.copy(dir)
}
type AtlasPair={mountain?:T.Texture;fog?:T.Texture;sprite?:T.Texture}
type TerrainSlot={material:T.MeshBasicMaterial,category:'mountain'|'fog'|'sprite',defaultMap:T.Texture|null}
const category=(name:string)=>name.startsWith('S1N_mount_')?'mountain':name.startsWith('S1Q Mist watercolor layer ')?'fog':name.startsWith('_spriteAtlas')?'sprite':null
export class LookAtlases{
 private slots:TerrainSlot[]=[];private promises=new Map<string,Promise<T.Texture>>();private originals=new Set<T.Texture>();private buffers=new Set<T.Texture>();private ended=false; private previous=new Set<T.Texture>();
 scan(root:T.Object3D){
  const seen=new Set<T.Material>();
  root.traverse(o=>{const mesh=o as T.Mesh;if(!mesh.isMesh)return;for(const m of Array.isArray(mesh.material)?mesh.material:[mesh.material]){
   if(seen.has(m)||!(m instanceof T.MeshBasicMaterial))continue;seen.add(m);const kind=category(m.name);if(!kind)continue;
   if(m.map)this.originals.add(m.map);this.slots.push({material:m,category:kind,defaultMap:m.map??null});
  }})
 }
 private get(ref:string,base:string){
  const url=safeAssetUrl(ref,base);const existing=this.promises.get(url);if(existing)return existing
  const pending=new T.TextureLoader().loadAsync(url).then(t=>{if(this.ended){t.dispose();throw Error('已退出场景。')}t.name=url.split('/').at(-1)??ref;t.flipY=false;t.colorSpace=T.SRGBColorSpace;t.wrapS=T.ClampToEdgeWrapping;t.wrapT=T.ClampToEdgeWrapping;t.anisotropy=2;t.needsUpdate=true;this.buffers.add(t);return t}).catch(e=>{this.promises.delete(url);throw e})
  this.promises.set(url,pending);return pending
 }
 async prepare(v:Look,base:string):Promise<AtlasPair>{
  const m=typeof v.mountainAtlas==='string'?this.get(v.mountainAtlas,base):undefined,f=typeof v.fogAtlas==='string'?this.get(v.fogAtlas,base):undefined,s=typeof v.spriteAtlas==='string'?this.get(v.spriteAtlas,base):undefined;
  const [mountain,fog,sprite]=await Promise.all([m,f,s]);if(!mountain&&typeof v.mountainAtlas==='string')throw Error('远山纹理未载入。')
  return {mountain,fog,sprite}
 }
 apply(a:AtlasPair){
  for(const s of this.slots){const t=s.category==='mountain'?a.mountain:s.category==='fog'?a.fog:a.sprite;const m=s.material;
   if(t){m.map=t;m.color.setRGB(1,1,1);m.fog=false;m.toneMapped=false;m.needsUpdate=true}else if(s.defaultMap&&m.map!==s.defaultMap){m.map=s.defaultMap;m.needsUpdate=true}
  }
  const keep=new Set<T.Texture>([a.mountain,a.fog,a.sprite].filter((t):t is T.Texture=>!!t));const protectedTex=new Set([...keep,...this.previous]);for(const t of this.buffers)if(!protectedTex.has(t)){this.buffers.delete(t);t.dispose();for(const [url,p] of this.promises){void p.then(tex=>{if(tex===t)this.promises.delete(url)}).catch(()=>{})}}this.previous=keep;
 }
 summary(){return {mountains:this.slots.filter(s=>s.category==='mountain').length,fogs:this.slots.filter(s=>s.category==='fog').length,sprites:this.slots.filter(s=>s.category==='sprite').length,textures:[...new Set(this.slots.map(s=>s.material.map?.name))],mapCount:this.buffers.size}}
 dispose(){this.ended=true;for(const t of this.buffers)t.dispose();for(const t of this.originals)t.dispose();this.buffers.clear();this.originals.clear();this.promises.clear();this.slots=[]}
}
