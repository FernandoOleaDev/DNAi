import * as T from 'three'
import {costa} from './costa.js'
import {animal} from './animal.js'
const V=(x=0,y=0,z=0)=>new T.Vector3(x,y,z), $=s=>document.getElementById(s)
const clamp=(v,a,b)=>Math.max(a,Math.min(v,b))
const TAU=Math.PI*2

// Posiciones grabadas por MuJoCo con Z hacia arriba. El visor usa Y hacia arriba.
export function positionAt(record,t,frame){
  const frames=record.frames
  let k=Math.min(frames.length-1,Math.floor(t*40))
  const a=frames[k],b=frames[k+1]
  if(!b)return a
  const factor=clamp((t-a[0])/(b[0]-a[0]),0,1)
  for(let i=0;i<37;i++)frame[i]=a[i]+(b[i]-a[i])*factor
  return frame
}
function middle(f,out){
  out.set(0,0,0)
  for(let i=1;i<37;i+=3){out.x+=f[i];out.y+=f[i+2];out.z-=f[i+1]}
  return out.multiplyScalar(1/12)
}
function goal(T,scene){
  const ball=new T.Group()
  ball.position.set(.78,.78*.16+.055,0)
  scene.add(ball)
  const sphere=new T.SphereGeometry(1,36,22)
  function piece(geo,mat,pos,r){
    const o=new T.Mesh(geo,mat)
    o.position.copy(pos);o.scale.setScalar(r);ball.add(o);return o
  }
  const whole=piece(sphere,new T.MeshStandardMaterial({color:0xff7816,emissive:0xc23802,emissiveIntensity:.65,metalness:.1,roughness:.22}),V(),.046)
  whole.castShadow=true
  const dots=new T.MeshBasicMaterial({color:0xffea9f})
  for (let k=0;k<37;k++){
    const s=1-2*(k+.5)/37,q=Math.sqrt(1-s*s),a=2.4*k
    piece(sphere,dots,V(q*Math.cos(a),s,q*Math.sin(a)).multiplyScalar(.0459),k%3===0?.0018:.00085)
  }
  const ring=new T.MeshBasicMaterial({color:0xfffcba,transparent:true,opacity:.88})
  for(let i of [1,1.3]){
    const torus=new T.TorusGeometry(.074*i,i===1?.0019:.0008,6,80)
    torus.rotateX(-Math.PI/2);torus.rotateZ(Math.atan(.16))
    piece(torus,ring,V(0,-.052,0),1)
  }
  const cc=document.createElement('canvas');cc.width=cc.height=96
  const ctx=cc.getContext('2d'),g=ctx.createRadialGradient(48,48,1,48,48,48)
  g.addColorStop(0,'#ffb25a');g.addColorStop(.4,'#ffa8487f');g.addColorStop(1,'#ff941100')
  ctx.fillStyle=g;ctx.fillRect(0,0,96,96)
  const sprite=new T.Sprite(new T.SpriteMaterial({map:new T.CanvasTexture(cc),blending:T.AdditiveBlending,opacity:.77,depthWrite:false}))
  sprite.scale.setScalar(.23);ball.add(sprite)
  return (hit)=>{
    ring.color.setHex(hit?0x79ffe5:0xfffcba)
    sprite.material.opacity=hit?.98:.75
  }
}

export function montar(onPick){
 const canvas=$('canvas'),stage=$('stage')
 const renderer=new T.WebGLRenderer({canvas,antialias:true,alpha:false,powerPreference:'high-performance'})
 renderer.setPixelRatio(Math.min(window.devicePixelRatio||1,2))
 renderer.shadowMap.enabled=true
 renderer.shadowMap.type=T.PCFSoftShadowMap
 renderer.autoClear=false
 const scene=new T.Scene(),camera=new T.PerspectiveCamera(36,1,.012,110)
 const beach=costa(T,scene),beast=animal(T,scene),light=goal(T,scene)
 const renderPads=Array.from({length:12},()=>V())
 const marker=V(),target=V(),center=V(),center2=V(),offset=V()
 const frame=Array(37),neighbor=Array(37),pw=new T.Raycaster(),ndc=new T.Vector2()
 const minDist=.29
 let w=1,h=1,yaw=.4,pitch=.34,scale=1,view='follow',transition=null
 let width=1,dirty=true,span=1,dragged=false,anchor,drag=new Map()
 const reduced=matchMedia('(prefers-reduced-motion: reduce)').matches
 const axisGeo=new T.BufferGeometry(),pathPositions=new Float32Array(400*3)
 axisGeo.setAttribute('position',new T.BufferAttribute(pathPositions,3))
 const line=new T.Line(axisGeo,new T.LineDashedMaterial({color:0xe9fffb,transparent:true,opacity:.8,dashSize:.015,gapSize:.008,depthTest:false,depthWrite:false}))
 line.renderOrder=8;line.frustumCulled=false;scene.add(line)
 const pointerGeo=new T.SphereGeometry(1,8,6),pinMat=new T.MeshBasicMaterial({color:0xfffae7,transparent:true,opacity:.89,depthTest:false,depthWrite:false})
 const pins=new T.InstancedMesh(pointerGeo,pinMat,40),matrix=new T.Matrix4()
 pins.renderOrder=8;pins.frustumCulled=false;scene.add(pins)
 function path(r,end){
   let count=0;const len=Math.min(r.frames.length,Math.floor(end*40)+1)
   for(let j=0;j<len;j++){
     middle(r.frames[j],center2)
     center2.toArray(pathPositions,j*3)
     if(j%12===0){
       matrix.makeScale(.006,.006,.006);matrix.setPosition(center2)
       pins.setMatrixAt(count++,matrix)
     }
   }
   pins.count=count;pins.instanceMatrix.needsUpdate=true
   axisGeo.attributes.position.needsUpdate=true;axisGeo.setDrawRange(0,len);line.computeLineDistances()
 }
 function resize(){
  dirty=true
  w=canvas.clientWidth;h=canvas.clientHeight
  if(w&&h)renderer.setSize(w,h,false)
 }
 const observer=new ResizeObserver(resize);observer.observe(canvas);resize()

 function setView(name){
   dirty=true
   const start={yaw,pitch,scale}
   const params={wide:[.12,.73,1],follow:[.39,.36,1],close:[.56,.31,1],top:[0,1.56,1]}
   const from=view;view=name
   ;[yaw,pitch,scale]=params[name]
   const diff=((start.yaw-yaw+Math.PI*5)%TAU+TAU)%TAU-Math.PI
   transition=!reduced?{start:performance.now(),from,yaw:yaw+diff,pitch:start.pitch,scale:start.scale}:null
 }
 function chooseCamera(r,t,i,n,now){
   // La cámara sigue la posición suavizada. Las piezas siempre usan sus poses reales.
   target.set(0,0,0)
   for(let j=-5;j<=5;j++){
     const a=positionAt(r,clamp(t+j*.047,0,r.frames.at(-1)[0]),neighbor)
     target.add(middle(a,center2))
   }
   target.multiplyScalar(1/11)
   target.y=target.x*.16+.067
   const aspect=width/h,aperture=36*Math.PI/360
   const length=span
   const followDistance=Math.max( .80, Math.min(1.34,length*1.52) )*Math.max(1,1.7/aspect)
   const distance=m=>m==='wide'?Math.max(2.1,4.52/aspect):m==='top'?Math.max(1.35,2.4/aspect):m==='close'?followDistance*.773:followDistance
   let d=distance(view)*scale,az=yaw,elev=pitch
   let mixWide=view==='wide'?1:0,detail=view==='close'?1:0
   if(transition){
     const u=clamp((now-transition.start)/480,0,1)
     const f=u*u*(3-2*u),old=transition
     d=d*f+(1-f)*distance(old.from)*old.scale
     az=az*f+(1-f)*old.yaw;elev=elev*f+(1-f)*old.pitch
     mixWide=mixWide*f+(1-f)*(old.from==='wide'?1:0)
     detail=detail*f+(1-f)*(old.from==='close'?1:0)
     if(u>=1)transition=null
   }
   const azCos=Math.cos(az),azSin=Math.sin(az)
   const lean=.028+.049*detail
   target.x+=lean*azCos;target.z-=lean*azSin
   target.lerp(center2.set(-.285,-.002,0),mixWide)
   const zDist=d*Math.cos(elev)
   offset.set(zDist*azSin,d*Math.sin(elev),zDist*azCos)
   camera.aspect=aspect;camera.updateProjectionMatrix()
   camera.position.copy(target).add(offset)
   camera.position.y=Math.max(camera.position.y,.045,camera.position.x*.16+.046)
   camera.lookAt(target);camera.updateMatrixWorld()
 }
 function renderOne(item,i,n,snapshot,now,environmentTime,pick=false) {
   const {r,t}=item,pose=positionAt(r,t,frame)
   middle(pose,center)
   for(let j=0;j<12;j++){const k=j*3+1;renderPads[j].set(pose[k],pose[k+2],-pose[k+1])}
   chooseCamera(r,t,i,n,now)
   beach.update(environmentTime,center,renderPads)
   beast.update(pose,r.B,t,snapshot.mode,i===0?snapshot.segment:-1)
   light(r.success&&t>=r.at-.0001)
   line.visible=pins.visible=snapshot.path
   if(snapshot.path)path(r,t)
   if(pick)return
   if(i===0&&!snapshot.shot){
     const tag=$('tagFood')
     marker.set(.78,.244,0).project(camera)
     const x=(marker.x+1)*width/2,y=(1-marker.y)*h/2
     tag.hidden=n===2||marker.z>=1||x<55||x>width-55||y<90||y>h-68||snapshot.segment>=0
     if(!tag.hidden)tag.style.transform='translate3d('+x+'px,'+y+'px,0)'
     const tip=$('scanLabel')
     tip.hidden=snapshot.segment<0||n===2
     if(!tip.hidden){
        marker.lerpVectors(renderPads[2*snapshot.segment],renderPads[2*snapshot.segment+1],.5).project(camera)
        tip.style.left=clamp((marker.x+1)*width/2,80,width-80)+'px'
        tip.style.top=clamp((1-marker.y)*h/2-47,76,h-100)+'px'
        tip.textContent='Módulo 0'+(snapshot.segment+1)+' · Ø '+(r.B[snapshot.segment].r*200).toFixed(1).replace('.',',')+' cm'
     }
   }
   const left=n===1?0:i*width
   renderer.setScissor(left,0,width,h);renderer.setViewport(left,0,width,h)
   renderer.clear(true,true,true);renderer.render(scene,camera)
 }
 let previous
 function draw(s){
   if(!w||!h||!s.items.length)return
   const n=s.items.length
   if(previous&&!dirty&&!transition&&!s.shot&&!previous.shot&&previous.mode===s.mode&&previous.path===s.path&&previous.segment===s.segment&&previous.items.length===n&&s.items.every(({r,t},i)=>r===previous.items[i].r&&t===previous.items[i].t))return
   dirty=false
   span=Math.max(...s.items.map(it=>it.r.B[0].h*12))
   width=w/n
   const now=performance.now(),time=s.items[0].t
   renderer.setScissorTest(n===2)
   for(let i=0;i<n;i++)renderOne(s.items[i],i,n,s,now,time)
   previous=s
 }
 function pick(x,y){
  if(!previous||previous.items.length!==1)return
  const rect=canvas.getBoundingClientRect()
  ndc.set((x-rect.left)/rect.width*2-1,1-(y-rect.top)/rect.height*2)
  pw.setFromCamera(ndc,camera)
  const hits=pw.intersectObject(beast.root,true)
  for(const hit of hits){
    let object=hit.object
    if(!object.visible)continue
    while(object&&object.userData.segment==null)object=object.parent
    if(object){onPick(object.userData.segment);return}
  }
  onPick(-1)
 }
 function spread(){
   if(drag.size!==2)return 0
   const [a,b]=drag.values();return Math.hypot(a.x-b.x,a.y-b.y)
 }
 canvas.addEventListener('pointerdown',e=>{
   canvas.setPointerCapture(e.pointerId)
   anchor={x:e.clientX,y:e.clientY};dragged=drag.size>0
   drag.set(e.pointerId,anchor);transition=null
 })
 canvas.addEventListener('pointermove',e=>{
   const prev=drag.get(e.pointerId);if(!prev)return
   dirty=true
   const last=spread(),p={x:e.clientX,y:e.clientY};drag.set(e.pointerId,p)
   if(drag.size===2){
     const dist=spread();if(dist>1&&last>1)scale=clamp(scale*last/dist,.52,2.3)
   }else if(drag.size===1){
     if(Math.hypot(p.x-anchor.x,p.y-anchor.y)>3)dragged=true
     if(dragged){yaw-=(p.x-prev.x)*.006;pitch=clamp(pitch+(p.y-prev.y)*.005,.09,1.56)}
   }
 })
 canvas.addEventListener('webglcontextrestored',()=>{dirty=true})
 canvas.onpointerup=e=>{if(!dragged&&drag.size===1)pick(e.clientX,e.clientY);drag.delete(e.pointerId)}
 canvas.onpointercancel=canvas.onlostpointercapture=e=>drag.delete(e.pointerId)
 canvas.addEventListener('wheel',e=>{
   e.preventDefault();dirty=true;transition=null
   scale=clamp(scale*Math.exp(clamp(e.deltaY*.0012,-.18,.18)),.52,2.3)
 },{passive:false})
 canvas.ondblclick=()=>{setView(view);onPick(-1)}
 return {draw,setView,save(label){
   if(!previous)return
   const ratio=renderer.getPixelRatio()
   renderer.setPixelRatio(clamp(2560/w,1,3))
   draw({...previous,shot:true})
   canvas.toBlob(blob=>{
     if(!blob)return
     const url=URL.createObjectURL(blob),link=document.createElement('a')
     link.href=url;link.download=label+'.png';link.click();setTimeout(()=>URL.revokeObjectURL(url),4000)
   })
   renderer.setPixelRatio(ratio)
 }}
}
