import * as T from 'three'
import {OrbitControls} from 'three/examples/jsm/controls/OrbitControls.js'
import {environment} from './shore-scene.js'
const $=id=>document.getElementById(id)
const base=JSON.parse($('dataPilot').textContent);base.neutral=false
let state=base,viewer,rec,idx=0,clock=0,duration=9,run=false,prevTime,visible=false,raf=0,follow=false,worker=null,workerURL
const fmt=(n,d=2)=>n.toLocaleString('es-ES',{minimumFractionDigits:d,maximumFractionDigits:d})
const total=()=>state.records.length
const V=(x,y,z)=>new T.Vector3(x,y,z)
function createScene(){
 const canvas=$('vista3d'),renderer=new T.WebGLRenderer({canvas,antialias:true,powerPreference:'low-power'})
 renderer.setPixelRatio(Math.min(window.devicePixelRatio||1,2))
 renderer.shadowMap.enabled=true;renderer.shadowMap.type=T.PCFSoftShadowMap
 const scene=new T.Scene(),camera=new T.PerspectiveCamera(33,2,.02,50)
 const controls=new OrbitControls(camera,canvas)
 controls.maxPolarAngle=Math.PI*.466;controls.minDistance=.5;controls.maxDistance=10;controls.enablePan=false
 const update=environment(T,scene)
 function home(){
  follow=false;$('follow').setAttribute('aria-pressed','false');$('follow').textContent='Seguir cuerpo'
  controls.target.set(0,-.135,0)
  const dist=Math.max(4.5,9.25/camera.aspect)
  camera.position.copy(controls.target).add(V(.69,2.4,3.8).normalize().multiplyScalar(dist))
  controls.update();request()
 }
 function resize(){
  const w=canvas.clientWidth,h=canvas.clientHeight;if(!w||!h)return
  camera.aspect=w/h;camera.updateProjectionMatrix();renderer.setSize(w,h,false);home()
 }
 const material=(color,emissive,roughness=.38,metalness=.12)=>new T.MeshStandardMaterial({color,emissive,roughness,metalness})
 const aqua=material(0x24d3be,0x075258),gold=material(0xffcf72,0x773820),core=material(0x0b514d,0x0b3e33),light=material(0xb4fff1,0x168571),white=material(0xfafbe0,0x273b25)
 const orb=new T.SphereGeometry(1,28,18),shaft=new T.CylinderGeometry(1,1,1,16),up=V(0,1,0)
 function mesh(shape,mat){
   const o=new T.Mesh(shape,mat);o.castShadow=true;o.receiveShadow=true;scene.add(o);return o
 }
 const dots=Array.from({length:12},()=>mesh(orb,aqua)),spine=Array.from({length:6},(_,i)=>mesh(orb,i===5?gold:i===0?light:core))
 const cross=Array.from({length:6},()=>mesh(shaft,light)),axis=Array.from({length:5},()=>mesh(shaft,core))
 const seeds=Array.from({length:6},()=>mesh(orb,white))
 const center=spine.map(()=>new T.Vector3()),point=dots.map(()=>new T.Vector3())
 function line(o,a,b,r){
   const delta=b.clone().sub(a);o.position.lerpVectors(a,b,.5)
   o.scale.set(r,delta.length(),r);o.quaternion.setFromUnitVectors(up,delta.normalize())
 }
 const morsel=mesh(orb,material(0xff842e,0xb82e07,.36,0))
 morsel.position.set(.78,.78*.16+.055,0);morsel.scale.setScalar(.046)
 const rings=[.1,.135].map((r,i)=>{
   let o=mesh(new T.TorusGeometry(r,i?.002:.004,6,64),new T.MeshBasicMaterial({color:i?0xe17726:0xfff4ae}))
   o.position.set(.78,.78*.16+.006,0);o.rotation.order='ZXY';o.rotation.z=Math.atan(.16);o.rotation.x=-Math.PI/2;o.castShadow=false;return o
 })
 const pin=mesh(new T.OctahedronGeometry(.034),new T.MeshBasicMaterial({color:0xffae51}))
 pin.scale.set(1,1.45,1)
 function draw(frame){
   const contact=rec.success&&clock>=duration-.0001
   for(let j=0;j<12;j++){
     const i=1+j*3
     point[j].set(frame[i],frame[i+2],-frame[i+1])
     dots[j].position.copy(point[j])
     dots[j].scale.setScalar(rec.B[j>>1].r)
   }
   for(let j=0;j<6;j++){
     const a=point[j*2],b=point[j*2+1],m=center[j],r=rec.B[j].r
     m.lerpVectors(a,b,.5);line(cross[j],a,b,r*.44)
     spine[j].position.copy(m);spine[j].scale.setScalar(r*.83)
     seeds[j].position.copy(m);seeds[j].position.y+=r*.74;seeds[j].scale.setScalar(r*.19)
     if(j)line(axis[j-1],center[j-1],m,.014)
   }
   pin.position.set(.78,.339+.015*Math.sin(clock*3),0);pin.rotation.y=clock*2
   pin.visible=!contact
   rings.forEach(o=>o.material.color.setHex(contact?0x73ffe0:0xffedb5))
   if(follow){
     const delta=center[3].clone().sub(controls.target)
     camera.position.add(delta);controls.target.copy(center[3])
   }
   update(clock);renderer.render(scene,camera)
 }
 controls.addEventListener('change',request)
 $('follow').onclick=()=>{
   if(follow){home();return}
   follow=true;$('follow').textContent='Ver playa';$('follow').setAttribute('aria-pressed','true')
   controls.target.copy(center[3]);camera.position.copy(controls.target).add(V(.48,.84,1.5).multiplyScalar(Math.max(1,1.28/camera.aspect)));controls.update();request()
 }
 $('viewHome').onclick=home
 new ResizeObserver(resize).observe($('tank'));resize()
 return {draw}
}
function startScene(){
 if(viewer)return
 try{viewer=createScene()}catch(err){
   console.warn('Visor 3D',err)
   const fallback=$('noGL');fallback.hidden=false;fallback.textContent='La vista tridimensional necesita WebGL 2. Puedes consultar las generaciones y calcular poblaciones sin el visor.';viewer={draw:()=>{}}
   $('follow').disabled=true;$('viewHome').disabled=true
 }
}
function frameAt(t){
 const frames=rec.frames,j=Math.min(frames.length-1,Math.floor(t*40))
 const a=frames[j],b=frames[j+1]
 if(!b)return a
 const alpha=Math.max(0,Math.min(1,(t-a[0])/(b[0]-a[0])))
 return a.map((v,i)=>v+(b[i]-v)*alpha)
}
function request(){if(visible&&!raf)raf=requestAnimationFrame(draw)}
function draw(now){
 raf=0;if(!visible)return
 if(run){
   clock=Math.min(duration,clock+(now-prevTime)/1000*Number($('pace').value));prevTime=now
   if(clock>=duration&&$('chainPlay').checked&&idx<total()-1){select(idx+1);play(true);return}
   if(clock>=duration)play(false);else request()
 }
 clock=Math.max(0,clock)
 const f=frameAt(clock)
 let wet=0,submerged=0
 for(let j=0;j<12;j++){
  const h=f[3+3*j],r=rec.B[j>>1].r
  if(h<r)wet++
  if(h< -r)submerged++
 }
 $('seek3d').value=clock;$('sec').textContent=fmt(clock)+' s'
 $('sceneState').textContent=(rec.success&&clock>=duration-.0001?'Alimento alcanzado':clock>=duration?'Fin del episodio':wet===0?'Fuera del agua':submerged===12?'Bajo el agua':'Inmersión parcial')
 viewer?.draw(f)
}
function play(flag){
 run=flag;if(run&&clock>=duration)clock=0
 prevTime=performance.now()
 $('runView').querySelector('span').textContent=run?'Pausar':clock>=duration?'Repetir':'Reproducir'
 $('runView').querySelector('use').setAttribute('href',run?'#pause':'#play')
 request()
}
function genome(){
 const labels=['Ritmo · Hz','Ángulo vertical · rad','Desfase · rad','Fase · rad','Ángulo lateral · rad','Fase lateral · rad','Semiancho inicial · cm','Semiancho final · cm','Conicidad','Semilargo · cm']
 const parent=rec.parent==null?null:state.history[idx-1].find(o=>o.id===rec.parent)
 const changed=rec.g.map((x,i)=>parent&&x!==parent.g[i])
 $('genome').innerHTML=rec.g.map((x,i)=>'<div class="'+(changed[i]?'changed':'')+'">'+labels[i]+'<b>'+fmt([6,7,9].includes(i)?x*100:x,3)+'</b></div>').join('')
 const body='Individuo '+(rec.id+1)+' de la generación '+idx+'. '
 $('parentage').textContent=body+(parent?'Progenitor '+(parent.id+1)+' de la generación '+(idx-1)+'. '+(changed.some(Boolean)?'En ámbar se indican las instrucciones modificadas respecto al progenitor.':'Se conservó una copia idéntica.'):'Receta inicial aleatoria, sin progenitor.')+' El ancho mínimo se ajusta al radio de las esferas. La misma posición en la clasificación no implica parentesco.'
}
function select(i){
 idx=Math.max(0,Math.min(i,total()-1));rec=state.records[idx]
 const batch=state.history[idx]
 clock=0;duration=rec.frames.at(-1)[0];$('seek3d').max=duration
 $('sceneTag').textContent='Semilla '+state.seed+' · G'+idx+(state.neutral?' · Azar':'')
 $('genTag').textContent='Generación '+idx
 $('touch').textContent=batch.filter(x=>x.success).length+' / '+batch.length
 $('dry').textContent=batch.filter(x=>x.dryAt!==null&&!x.broken).length+' / '+batch.length
 $('metric').textContent=rec.broken?'Episodio fuera del recinto':rec.success?'Mejor llegada en '+fmt(rec.at)+' s':'A '+fmt(100*rec.best,1)+' cm del alimento'
 Array.from($('genBars').children).forEach((btn,j)=>btn.setAttribute('aria-pressed',j===idx))
 genome();play(false)
}
function fillBars(){
 const bar=$('genBars');bar.replaceChildren();
 state.history.forEach((batch,j)=>{
   const n=batch.filter(x=>x.success).length,btn=document.createElement('button')
   if(n===0)btn.className='empty';btn.title='Generación '+j+' · '+n+' de '+batch.length+' llegaron';btn.setAttribute('aria-label',btn.title)
   btn.innerHTML='<b style="height:'+100*n/batch.length+'%"></b>';btn.onclick=()=>select(j);bar.append(btn)
 })
}
function show(data){state=data;fillBars();select(total()-1)}
$('prevgen').onclick=()=>select(idx-1);$('nextgen').onclick=()=>select(idx+1)
$('firstgen').onclick=()=>select(0);$('lastgen').onclick=()=>select(total()-1)
$('runView').onclick=()=>{if(!run&&$('chainPlay').checked&&idx===total()-1)select(0);play(!run)}
$('seek3d').oninput=e=>{clock=Number(e.target.value);play(false)}
document.addEventListener('visibilitychange',()=>{if(document.hidden)play(false)})
show(base)
new IntersectionObserver(es=>{
 visible=es[0].isIntersecting
 if(visible){startScene();request()}else if(run)play(false)
}).observe($('tank'))
function download(filename,data){
 const el=document.createElement('a'),url=URL.createObjectURL(new Blob([data],{type:filename.endsWith('.json')?'application/json':'text/javascript'}))
 el.href=url;el.download=filename;el.click();setTimeout(()=>URL.revokeObjectURL(url),2000)
}
$('saveTrial').onclick=()=>download('DNAi-orilla-'+(state.neutral?'azar-':'')+state.seed+'.json',JSON.stringify(state))
$('saveScript').onclick=()=>download('DNAi-orilla-'+(state.neutral?'azar-':'')+state.seed+'.mjs',$('sourcePilot').textContent.replace('seed=2017','seed='+state.seed).replace('const neutral=false','const neutral='+!!state.neutral).replace('pilotSize=24,generations=18','pilotSize='+state.history[0].length+',generations='+total()))
function terminate(message){
 worker?.terminate();worker=null
 if(workerURL)URL.revokeObjectURL(workerURL)
 workerURL=null
 $('calcProgress').hidden=true;$('feedback').textContent=message
 $('startTrial').hidden=false;$('cancelTrial').hidden=true
 for(const el of $('newtrial').querySelectorAll('input,select'))el.disabled=false
}
$('loadSaved').onclick=()=>{terminate('Se ha recuperado el ensayo original.');$('choiceInput').value='tarea';$('sizeInput').value=24;$('lengthInput').value=18;$('seedInput').value=2017;$('chainPlay').checked=false;show(base)}
$('cancelTrial').onclick=()=>terminate('Cálculo detenido. Se mantienen los últimos resultados disponibles.')
$('newtrial').onsubmit=async ev=>{
 ev.preventDefault();if(worker)return
 const seed=+$('seedInput').value,pilotSize=+$('sizeInput').value,generations=+$('lengthInput').value
 const neutral=$('choiceInput').value==='azar'
 const next={seed,neutral,history:[],records:[]}
 let task
 const fail=err=>{console.warn(err);terminate('No se pudo completar el cálculo en este navegador. Prueba en Chrome o Safari actualizados. Se mantienen los últimos resultados disponibles.')}
 try{
   workerURL=URL.createObjectURL(new Blob([$('workerCode').textContent],{type:'text/javascript'}))
   worker=task=new Worker(workerURL)
   $('startTrial').hidden=true;$('cancelTrial').hidden=false
   for(const el of $('newtrial').querySelectorAll('input,select'))el.disabled=true
   $('calcProgress').max=generations;$('calcProgress').value=0;$('calcProgress').hidden=false;$('feedback').textContent='Preparando el motor de física local…'
   task.onmessage=({data})=>{
     if(task!==worker)return
     if(data.error){fail(data.error);return}
     if(data.done){
       next.ms=data.ms;next.control=data.control;show(next)
       terminate('Ensayo terminado en '+fmt(data.ms/1000,1)+' s de cálculo. '+(pilotSize*generations)+' evaluaciones. Elige una generación para reproducirla.');return
     }
     const {batch,record,gen,names,food,foodR,slope,version}=data
     Object.assign(next,{names,food,foodR,slope,version})
     next.history.push(batch);next.records.push(record)
     show(next);$('calcProgress').value=gen+1
     $('feedback').textContent='Calculando a máxima velocidad · '+(gen+1)+' de '+generations+' generaciones. Llegaron '+batch.filter(x=>x.success).length+' de '+pilotSize+'.'
   }
   task.onerror=ev=>{if(task===worker)fail(ev.message)}
   const bytes=Uint8Array.from(atob($('wasm').textContent),s=>s.charCodeAt(0))
   const stream=new Blob([bytes]).stream().pipeThrough(new DecompressionStream('gzip'))
   const wasmBinary=await new Response(stream).arrayBuffer()
   if(task===worker)task.postMessage({seed,pilotSize,generations,neutral,wasmBinary},[wasmBinary])
 }catch(err){if(!worker||worker===task)fail(err)}
}

document.querySelectorAll('[data-history]').forEach(btn=>{
 btn.onclick=async()=>{
  if(worker){$('readingArchive').textContent='Espera a que termine el cálculo o pulsa Detener en el visor antes de cambiar de ensayo.';return}
  $('readingArchive').textContent='Cargando ensayo local…'
  try{
   const key=btn.dataset.history
   let data=base
   if(key!=='tarea2017'){
     const bytes=Uint8Array.from(atob($('archive-'+key).textContent),s=>s.charCodeAt(0))
     const stream=new Blob([bytes]).stream().pipeThrough(new DecompressionStream('gzip'))
     data=await new Response(stream).json()
     data.neutral=key.startsWith('azar')
   }
   if(worker)return
   $('feedback').textContent='Ensayo guardado · Semilla '+data.seed+' · Progenitores '+(data.neutral?'al azar':'por tarea')+'.'
   $('readingArchive').textContent=''
   $('seedInput').value=data.seed;$('sizeInput').value=24;$('lengthInput').value=18;$('choiceInput').value=data.neutral?'azar':'tarea'
   $('chainPlay').checked=false;show(data)
   document.querySelector('.beach').scrollIntoView({block:'start'})
  }catch(e){$('readingArchive').textContent='No se pudo leer el ensayo guardado en este navegador. Puedes repetirlo con la semilla indicada.'}
 }
})
