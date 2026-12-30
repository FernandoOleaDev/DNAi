import {inicial,cargar,simular,reproducir,codigo} from './motor.js'
import {montar,positionAt} from './visor.js'
import * as T from 'three'
import {helice} from './helice.js'
import {icon} from './icons.js'
const $=id=>document.getElementById(id)
const all=(s,root=document)=>[...root.querySelectorAll(s)]
const fmt=(x,n=2)=>Number(x).toLocaleString('es-ES',{minimumFractionDigits:n,maximumFractionDigits:n})
const pad=n=>String(n).padStart(2,'0')
const clamp=(v,l,h)=>Math.max(l,Math.min(v,h))
const dna=[
 ['Ritmo','Hz','Indica cuántas ondas de movimiento se ordenan por segundo. Un ritmo rápido también puede hacer que el cuerpo resbale.'],
 ['Flexión vertical','rad','Regula la amplitud con la que las uniones intentan plegar el cuerpo hacia arriba y hacia abajo.'],
 ['Desfase','rad','Determina el retraso angular de la onda entre un módulo y el siguiente. Cambiar el signo invierte el sentido de propagación.'],
 ['Fase inicial','rad','Fija en qué punto del ciclo empieza el movimiento. Las órdenes se activan progresivamente tras los primeros 0,25 s.'],
 ['Flexión lateral','rad','Cambia cuánto intenta doblarse el cuerpo a izquierda y derecha. Puede modificar el rumbo.'],
 ['Fase lateral','rad','Desplaza el balanceo lateral respecto a la flexión vertical. Si no hay flexión lateral, este valor deja de influir.'],
 ['Anchura trasera','cm','Separa los apoyos de atrás. La distancia real entre centros nunca es menor que el diámetro de las esferas.'],
 ['Anchura delantera','cm','Separa los apoyos de delante. Los módulos intermedios interpolan entre la anchura trasera y la delantera.'],
 ['Conicidad','','Reparte el volumen entre los dos extremos. Un valor negativo ensancha las esferas de atrás y estrecha las de delante. El volumen total se conserva.'],
 ['Longitud del módulo','cm','Determina la distancia entre las articulaciones contiguas. Los seis módulos comparten esta longitud.']
]
const units=(i,v)=>(fmt(v*([6,7,9].includes(i)?200:1),3)+(dna[i][1]?' '+dna[i][1]:''))
const reference=(data,gen,id=data.records[gen].id)=>({data,gen,id})
const batch=ref=>ref.data.history[ref.gen]
const details=ref=>batch(ref).find(d=>d.id===ref.id)
function parent(ref){
 const p=details(ref).parent
 return p==null||ref.gen===0?null:reference(ref.data,ref.gen-1,p)
}
const tag=ref=>'G'+pad(ref.gen)+' · N.º '+pad(ref.id+1)
const outcome=rec=>rec.broken?'Fuera del recinto':rec.success?'Llegó en '+fmt(rec.at)+' s':'A '+fmt(100*rec.best,1)+' cm'
const label=ref=>ref.data.seed+' · '+(ref.data.neutral?'Azar':'Tarea')
const last=data=>data.history.length-1
let data=inicial(),A=reference(data,last(data)),B=null,mode='single',line=[]
let recA=details(A),recB=null,playing=false,chain=false,time=4.75,speed=1,lastTick=0
let drawer='',path=false,segment=-1,skin='skin',selectedGene=1,scene,loaded=false,serial=0
let job=null,live=false,newest=null,historyLocal=[],frames=0,toastTimer,view='follow'
const reduced=matchMedia('(prefers-reduced-motion: reduce)').matches
function toast(s){
 clearTimeout(toastTimer);$('toast').hidden=false;$('toast').textContent=s
 toastTimer=setTimeout(()=>$('toast').hidden=true,2400)
}
const maxTime=()=>Math.max(recA.frames.at(-1)[0],recB?.frames.at(-1)[0]||0)
function busy(s=''){
 $('loading').textContent=s;$('loading').hidden=!s
}
function buttons(sel,key,value){
 all(sel).forEach(b=>b.setAttribute('aria-pressed',String(b.dataset[key]===String(value))))
}
function lineage(ref){
 const result=[]
 for(let a=ref;a;a=parent(a))result.unshift(a)
 return result
}
function focusGene(){
 const p=parent(A)
 const g=details(A).g
 const compare=mode==='compare'?details(B):p&&details(p)
 const idx=g.findIndex((v,i)=>compare&&v!==compare.g[i])
 selectedGene=idx<0?0:idx
}
function startPlay(flag){
 playing=flag;lastTick=performance.now()
 if(flag&&time>=maxTime()-.00005)time=0
 $('play').innerHTML=icon(flag?'pause':'play');$('play').setAttribute('aria-label',flag?'Pausar':'Reproducir')
}
function sequence(flag){
 chain=flag;$('sequence').setAttribute('aria-pressed',flag)
 $('sequence').innerHTML=icon(flag?'stop':'sequence')+'<span>'+(flag?'Detener serie':mode==='lineage'?'Ver linaje':'Ver evolución')+'</span>'
}
function limits(){
 return mode==='lineage'?[line[0].gen,line.at(-1).gen]:[0,last(data)]
}
async function load(ref,other=null,opt={}){
 const ticket=++serial
 startPlay(false)
 if(!opt.keep)sequence(false)
 const slow=setTimeout(()=>{if(ticket===serial)busy('Reconstruyendo el cuerpo…')},140)
 try{
   const get=r=>reproducir(r.data,r.gen,r.id)
   const [r,s]=await Promise.all([get(ref),other&&get(other)])
   if(ticket!==serial)return
   A=ref;B=other;data=A.data;recA=r;recB=s;segment=-1
   if(opt.mode)mode=opt.mode
   if(mode==='lineage'&&(!opt.keepLine||!line.length))line=lineage(A)
   if(mode!=='lineage')line=[]
   time=clamp(opt.time??0,0,maxTime())
   focusGene();loaded=true
   updateUI();startPlay(!!opt.play);animateFrame()
 } catch(err){
   console.error(err);sequence(false);toast('No se pudo reconstruir el individuo. Se conserva la vista anterior.')
 } finally {clearTimeout(slow);if(ticket===serial)busy()}
}
function unlive(){
 live=false
 if(job)showProgress()
}
function chooseGen(i,opt={}){
 if(!opt.keep)unlive()
 const [lo,hi]=limits()
 i=clamp(i,lo,hi)
 const ref=mode==='lineage'?line[i-lo]:reference(data,i)
 return load(ref,B,{keepLine:true,...opt})
}
function chooseMode(name){
 if(name===mode)return
 unlive()
 const opt={mode:name,time}
 if(name==='compare'){
   let ref=A.gen?reference(data,0):reference(data,last(data))
   if(ref.gen===A.gen)ref=reference(data,A.gen,batch(A).find(t=>t.id!==A.id).id)
   load(A,ref,opt)
 }else load(A,null,opt)
}
function changeSkin(name){
 skin=name;buttons('[data-skin]','skin',name)
 $('skinName').textContent={skin:'Piel',xray:'Interior',physics:'Física'}[skin]
 hidePopups()
}
function setCamera(name){
 view=name;scene?.setView(name);buttons('[data-camera]','camera',name)
}
function selectSegment(i){
 segment=i===segment?-1:i
 if(segment>=0){selectedGene=segment<3?6:7}
 drawGenes()
}
function updateUI(){
 const main=$('lab');main.dataset.mode=mode;document.body.dataset.mode=mode
 buttons('[data-tab]','tab',mode)
 $('seedName').textContent='Semilla '+label(A)
 $('nameA').innerHTML='<b>A</b>'+tag(A)
 $('nameB').innerHTML=B?'<b>B</b>'+tag(B):''
 $('mission').textContent=mode==='lineage'?'Ascendencia de '+tag(line.at(-1)):'Alcanzar el alimento en tierra'
 $('seek').max=maxTime();$('length').textContent=fmt(maxTime())+' s'
 const m=$('dryMarker')
 m.hidden=recA.dryAt==null||recA.dryAt<=0||recA.dryAt>maxTime()
 if(!m.hidden){m.style.left=100*recA.dryAt/maxTime()+'%';m.title='Primera salida completa · '+fmt(recA.dryAt)+' s'}
 sequence(chain)
 drawStats();drawTimeline();drawInspector()
}
function drawStats(){
 const all=batch(A),scored=all.filter(o=>o.success).length,dry=all.filter(o=>o.dryAt!=null&&!o.broken).length
 const n=all.length
 $('stats').innerHTML='<div class="row"><span class="overline">Población</span><button class="slim" id="population">'+icon('grid')+'Ver los '+n+icon('right')+'</button></div>'+
  '<div class="popgrid">'+[['waves','En tierra',dry,'blue'],['target','Alimento',scored,'mint']].map(([ic,title,v,cls])=>
   '<div class="metric '+cls+'"><span>'+icon(ic)+title+'</span><div><b>'+v+'</b><small> / '+n+'</small></div><div class="gauge"><i style="width:'+100*v/n+'%"></i></div></div>').join('')+'</div>'
 $('population').onclick=()=>openPicker('A')
}
const individualBtn=(ref,side)=>'<button data-which="'+side+'" class="individual">'+(side?'<span class="sideTag '+side+'">'+side+'</span>':'')+'Individuo '+pad(ref.id+1)+icon('down')+'</button>'
function drawInspector(){
 if(mode==='compare')return compareInspector()
 const meta=details(A),p=parent(A)
 const changed=p?meta.g.filter((v,i)=>v!==details(p).g[i]).length:0
 $('inspect').innerHTML='<div class="row">'+individualBtn(A,'')+
 '<span class="status '+(meta.success?'won':'')+'">'+(meta.success?icon('check')+'Llegó':meta.broken?'Fuera':'Sin llegada')+'</span></div>'+
 '<div class="readings"><div>Resultado <b>'+outcome(meta)+'</b></div><div>Primera salida <b>'+(meta.dryAt!=null?fmt(meta.dryAt)+' s':'Sin salida')+'</b></div></div>'+
 '<div class="row dnaTop"><h3>'+icon('dna')+'ADN digital</h3><button class="slim" id="allGenes">Hélice 3D'+icon('right')+'</button></div>'+
 '<div id="genePanel"></div>'+
 (p?'<button id="compareParent" class="outline">'+icon('split')+'Comparar con progenitor</button>':'<div class="muted note">Este individuo comienza un linaje con una receta aleatoria.</div>')+
 '<div class="footnote">'+(p?('<span class="dot changed"></span>'+changed+(changed===1?' cambio':' cambios')+' respecto a '+tag(p)):'Sin instrucciones heredadas')+'</div>'
 $('inspect').querySelector('.individual').onclick=()=>openPicker('A')
 if($('compareParent'))$('compareParent').onclick=()=>{unlive();load(A,p,{mode:'compare',time})}
 $('allGenes').onclick=genesModal
 drawGenes()
}
function compareInspector(){
 const a=details(A),b=details(B),p=parent(A)
 const chosen=p&&p.data===B.data&&p.id===B.id&&p.gen===B.gen
 const sameTrial=A.data===B.data
 $('inspect').innerHTML='<div class="row"><h3>Comparación</h3><button class="slim" id="swap">Intercambiar ⇄</button></div><div class="twins">'+[A,B].map((r,i)=>{
  const rec=details(r)
  return '<div>'+individualBtn(r,i?'B':'A')+'<div class="tiny">'+label(r)+' · G'+pad(r.gen)+'</div><strong>'+outcome(rec)+'</strong></div>'
 }).join('')+'</div><div class="choices">'+(p?'<button id="cp" aria-pressed="'+!!chosen+'">Progenitor</button>':'')+'<button id="c0" aria-pressed="'+(sameTrial&&B.gen===0&&B.id===data.records[0].id)+'">Inicial</button><button id="cTrial">Otro ensayo</button></div>'+
 '<div class="row dnaTop"><h3>'+icon('dna')+'ADN digital</h3><button class="slim" id="allGenes">Hélice 3D'+icon('right')+'</button></div>'+
 '<div id="genePanel"></div><p class="note">'+(chosen?'B es el progenitor directo de A.':'La comparación usa el mismo reloj para los dos cuerpos.')+' Al terminar su recorrido, cada cuerpo queda quieto.</p>'
 all('[data-which]').forEach(el=>el.onclick=()=>openPicker(el.dataset.which))
 $('swap').onclick=()=>{unlive();load(B,A,{time})}
 if(p)$('cp').onclick=()=>load(A,p,{time})
 $('c0').onclick=()=>load(A,reference(data,0),{time})
 $('cTrial').onclick=()=>trials('B')
 $('allGenes').onclick=genesModal;drawGenes()
}
function drawGenes(){
 if(!$('genePanel'))return
 const a=details(A),baseline=B||parent(A),b=baseline&&details(baseline)
 const k=selectedGene,changed=b&&a.g[k]!==b.g[k]
 const values=a.g.map((v,i)=>({kind:i<6?'control':'form',changed:b&&v!==b.g[i]}))
 let curves='',rungs='',handles=''
 for(let i=0;i<10;i++){
   const x=15+30*i,v=values[i],z=i*.72+.65,y=Math.sin(z)*22
   const c=k===i?'#fbfff4':v.changed?'#f8b776':'#89decc'
   rungs+='<path stroke="'+c+'" opacity="'+(i===k?1:v.changed?.82:.55)+'" stroke-width="'+(i===k?3:2)+'" stroke-linecap="round" d="M'+x+' '+(34-y)+'V'+(34+y)+'"/>'
   for(let j of [-1,1])handles+='<circle fill="'+c+'" cx="'+x+'" cy="'+(34+j*y)+'" r="'+(i===k?4:v.changed?3.5:2.1)+'"/>'
 }
 for(let j of [-1,1]){
   let d=''
   for(let x=0;x<=300;x++){
     const y=34+j*22*Math.sin((x-15)/30*.72+.65)
     d+=(x?'L':'M')+x+' '+y.toFixed(2)
   }
   curves+='<path fill="none" stroke="'+(j===1?'#8af5c9':'#5796a7')+'" d="'+d+'" stroke-width="2.6"/>'
 }
 $('genePanel').innerHTML='<div class="helix"><svg aria-hidden="true" viewBox="0 0 300 68" preserveAspectRatio="none">'+rungs+curves+handles+'</svg>'+
 values.map((v,i)=>'<button data-gene="'+i+'" title="'+dna[i][0]+' · '+units(i,a.g[i])+'" aria-pressed="'+(i===k)+'" aria-label="'+dna[i][0]+'"></button>').join('')+'</div>'+
 '<div class="geneCard"><div class="row"><b>'+dna[k][0]+'</b><span class="number">'+units(k,a.g[k])+'</span></div>'+
 '<p>'+dna[k][2]+'</p>'+(b?'<div class="delta '+(changed?'mutated':'')+'">'+(changed?(B?'B · ':'Progenitor · ')+units(k,b.g[k]):(B?'Sin diferencia':'Sin cambio respecto al progenitor'))+'</div>':'')+'</div>'
 all('[data-gene]').forEach(el=>el.onclick=()=>{segment=-1;selectedGene=+el.dataset.gene;drawGenes()})
}
function genesModal(){
 const a=details(A),ref=B||parent(A),b=ref&&details(ref)
 const changed=a.g.map((v,i)=>!!b&&v!==b.g[i])
 modal('ADN digital · '+tag(A),'<p>Arrastra la hélice para girarla y pulsa una instrucción para leerla. El ámbar señala las diferencias. Las seis primeras regulan el movimiento y las cuatro últimas, la forma.</p>'+
 '<canvas id="doubleHelix" aria-label="Diez instrucciones del organismo"></canvas><div class="loci">'+dna.map(([name],i)=>'<button data-locus="'+i+'" title="'+name+'" class="'+(changed[i]?'mutated':'')+'">'+pad(i+1)+'</button>').join('')+'</div><div class="callout" id="instruction"></div>'+
 '<table class="dataTable"><thead><tr><th>Instrucción</th><th>'+tag(A)+'</th><th>'+(B?'B · '+tag(B):b?'Progenitor':'Origen')+'</th></tr></thead><tbody>'+
 a.g.map((v,i)=>'<tr class="'+(b&&v!==b.g[i]?'mutated':'')+'"><td><button data-readgene="'+i+'">'+dna[i][0]+icon('right')+'</button></td><td>'+units(i,v)+'</td><td>'+(b?units(i,b.g[i]):'—')+'</td></tr>').join('')+'</tbody></table><p>El modelo usa osciladores y seis segmentos fijos. No simula ADN molecular. Los valores de anchura y longitud se muestran completos, aunque el archivo guarda semianchos y semilongitudes.</p>',true)
 const canvas=$('doubleHelix')
 let widget
 function select(i){
   selectedGene=i;segment=-1;drawGenes()
   widget?.select(i)
   buttons('[data-locus]','locus',i)
   all('[data-readgene]').forEach(el=>el.closest('tr').classList.toggle('highlight',+el.dataset.readgene===i))
   $('instruction').innerHTML='<b>'+pad(i+1)+' · '+dna[i][0]+' · '+units(i,a.g[i])+'</b><p>'+dna[i][2]+'</p>'
 }
 if(scene){
   try{widget=helice(T,canvas,changed,selectedGene,select)}
   catch{canvas.hidden=true}
 }else canvas.hidden=true
 all('[data-readgene],[data-locus]').forEach(el=>el.onclick=()=>select(+(el.dataset.readgene??el.dataset.locus)))
 select(selectedGene)
 dialog.addEventListener('close',()=>{canvas.remove();widget?.dispose()},{once:true})
}

function drawTimeline(){
 const [lo,hi]=limits()
 $('current').textContent=pad(A.gen);$('total').textContent=' / '+pad(hi)
 $('prev').disabled=A.gen<=lo;$('next').disabled=A.gen>=hi
 const family=mode==='lineage'
 const cols=hi-lo+1,rows=family?line:data.history
 const step=Math.ceil(cols/19)
 const words=family?['Herencia directa','Cambio genético']:['Salieron del agua','Llegaron a la comida']
 $('legend').innerHTML=words.map(w=>'<span>'+w+'</span>').join('')
 const plot=$('plot');plot.className=family?'family':''
 const describe=i=>{
  const g=lo+i,group=data.history[g]
  const dry=group.filter(r=>r.dryAt!==null&&!r.broken).length,eat=group.filter(r=>r.success).length
  if(!family)return {text:'G'+pad(g)+' · '+dry+' en tierra · '+eat+' llegaron',dry:dry/group.length,eat:eat/group.length}
  const a=details(line[i]),b=i&&details(line[i-1])
  const mutations=b?a.g.filter((v,j)=>v!==b.g[j]).length:0
  return {text:tag(line[i])+' · '+(i?mutations+' cambios':'Origen')+' · '+outcome(a),mutations}
 }
 plot.innerHTML=rows.map((entry,i)=>{
  const t=describe(i),g=i+lo,isNow=A.gen===g
  let label=cols<21||g===lo||g===hi||i%step===0&&i<cols-step+1?pad(g):''
  let graph=family?'<span class="branch '+(t.mutations?'different':'')+'"><b>'+(cols>27?'':i===0?'•':t.mutations||'')+'</b></span>':
  '<div class="columns"><i style="height:'+100*t.dry+'%"></i><b style="height:'+100*t.eat+'%"></b></div>'
  return '<button class="col" data-gen="'+g+'" aria-pressed="'+isNow+'" aria-label="'+t.text+'">'+graph+'<small>'+label+'</small></button>'
 }).join('')
 const tip=$('graphTip');tip.hidden=true
 all('.col',plot).forEach((el,i)=>{
  el.onclick=()=>chooseGen(i+lo,{time,play:playing})
  el.onpointerenter=el.onfocus=()=>{tip.textContent=describe(i).text;tip.hidden=false;tip.style.left=clamp(el.offsetLeft+el.offsetWidth/2,tip.offsetWidth/2,plot.offsetWidth-tip.offsetWidth/2)+'px'}
  el.onpointerleave=el.onblur=()=>tip.hidden=true
 })
}
const dialog=$('dialog')
function modal(title,body,wide=false){
 startPlay(false);hidePopups()
 $('modalHeading').textContent=title
 $('content').innerHTML=body;dialog.classList.toggle('big',wide)
 if(!dialog.open)dialog.showModal()
 dialog.scrollTop=0
}
function closeModal(){dialog.close()}
$('close').onclick=closeModal
dialog.onclick=e=>{
 if(e.target!==dialog)return
 const b=dialog.getBoundingClientRect()
 if(e.clientX<b.left||e.clientX>b.right||e.clientY<b.top||e.clientY>b.bottom)closeModal()
}
function openPicker(side='A'){
 const ref=side==='A'?A:B;let g=ref.gen
 unlive()
 modal('Explorar la población '+(B?'· '+side:''),'<div class="row"><label>Generación <select id="generationPicker">'+ref.data.history.map((v,i)=>'<option value="'+i+'" '+(i===g?'selected':'')+'>G'+pad(i)+'</option>').join('')+'</select></label><span class="muted">'+label(ref)+'</span></div><p>Elige cualquier individuo para ver su movimiento. La tabla está ordenada por resultado.</p><div id="members"></div>',true)
 function grid(){
   const row=ref.data.history[g]
   $('members').innerHTML='<table class="dataTable"><thead><tr><th>Individuo</th><th>Progenitor</th><th>Salida</th><th>Resultado</th><th></th></tr></thead><tbody>'+
    row.map((r,i)=>'<tr data-pick="'+r.id+'" '+(g===ref.gen&&r.id===ref.id?'class="highlight"':'')+'><td><button>N.º '+pad(r.id+1)+(i===0?' · 1.º':'')+'</button></td><td>'+(r.parent==null?'Origen':'N.º '+pad(r.parent+1))+'</td><td>'+(r.dryAt!=null?fmt(r.dryAt)+' s':'—')+'</td><td class="'+(r.success?'ok':'')+'">'+outcome(r)+'</td><td>'+icon('right')+'</td></tr>').join('')+'</tbody></table>'
   all('[data-pick]').forEach(el=>el.onclick=()=>{
     const r=reference(ref.data,g,+el.dataset.pick)
     closeModal();load(side==='A'?r:A,side==='A'?B:r,{time:0,play:true})
   })
 }
 $('generationPicker').onchange=e=>{g=+e.target.value;grid()}
 grid()
}
function saveAs(filename,data,type='application/json'){
 const url=URL.createObjectURL(new Blob([data],{type})),a=document.createElement('a')
 a.download=filename;a.href=url;a.click();setTimeout(()=>URL.revokeObjectURL(url),2000)
}
function trials(side='A'){
 modal(side==='A'?'Ensayos':'Elegir referencia B',
 '<p>Cada par usa la misma población inicial de 24 individuos durante 18 generaciones. Por tarea, se favorece el acceso al alimento. Al azar, se sortean los progenitores.</p>'+
 '<table class="dataTable"><thead><tr><th>Semilla</th><th>Por tarea</th><th>Al azar</th></tr></thead><tbody>'+
 [2017,2018,2019,2020].map((seed,i)=>'<tr><th>'+seed+'</th>'+
 [false,true].map(n=>'<td><button class="trialChoice" data-archive="'+seed+'" data-kind="'+Number(n)+'">'+(n?'0':[17,16,0,20][i])+' / 24 '+icon('right')+'</button></td>').join('')+'</tr>').join('')+
 '</tbody></table><p>Las cifras indican las llegadas en la última generación.</p>'+
 (historyLocal.length?'<h3>De esta sesión</h3>'+historyLocal.map((d,i)=>'<button data-archive="local" data-index="'+i+'" class="localChoice">'+d.seed+' · '+(d.neutral?'Azar':'Tarea')+' · '+d.history.length+' generaciones '+icon('right')+'</button>').join(''):'')+
 '<div class="callout"><h3>Ensayo A · '+label(A)+'</h3><div class="row"><button id="export" class="outline">'+icon('download')+'Datos JSON</button><button id="code" class="outline">'+icon('download')+'Código MJS</button></div><p>El código descargable usa Node y MuJoCo 4.2.0. El visor funciona sin instalación.</p></div>')
 const file='DNAi-'+data.seed+(data.neutral?'-azar':'-tarea')
 $('export').onclick=()=>saveAs(file+'.json',JSON.stringify(data))
 $('code').onclick=()=>saveAs(file+'.mjs',codigo(data),'text/javascript')
 all('[data-archive]').forEach(el=>el.onclick=async()=>{
  unlive();closeModal()
  const t=++serial
  busy('Cargando ensayo…')
  try{
    const d=el.dataset.archive==='local'?historyLocal[+el.dataset.index]:await cargar(+el.dataset.archive,!!+el.dataset.kind)
    if(t!==serial)return
    const ref=reference(d,last(d))
    await load(side==='A'?ref:A,side==='A'?null:ref,{mode:side==='A'?'single':'compare',time:4.75})
  }catch(e){if(t===serial){busy();toast('No se pudo abrir el ensayo.')}}
 })
}
function showProgress(){
 let panel=$('job')
 if(!job){panel?.remove();$('new').innerHTML=icon('plus')+'Nuevo ensayo';return}
 if(!panel){panel=document.createElement('div');panel.id='job';panel.className='glass';$('stage').append(panel)}
 const n=newest?.history.length||0
 $('new').textContent='Calculando '+n+' / '+job.total
 panel.innerHTML='<span class="liveDot"></span><span>G'+pad(n? n-1:0)+' · '+n+' / '+job.total+'</span><progress max="'+job.total+'" value="'+n+'"></progress><button id="watch">'+(live?'Pausar vista':'Ver en vivo')+'</button><button id="abort" title="Detener cálculo" aria-label="Detener cálculo">'+icon('stop')+'</button>'
 $('watch').onclick=()=>{
  live=!live
  if(!live)startPlay(false)
  if(live&&newest)showLive(newest)
  showProgress()
 }
 $('abort').onclick=()=>{job.cancel();endJob(newest,'Cálculo detenido')}
}
function showLive(d){
 // Solo el visor adelanta la reproducción. El motor mantiene el paso de 2,5 ms.
 const ref=reference(d,last(d))
 load(ref,null,{mode:'single',time:0,play:true})
}
function endJob(d,msg){
 const show=live
 job=null;live=false;showProgress()
 if(d){
   historyLocal.unshift(d)
   if(show)load(reference(d,last(d)),null,{mode:'single',play:true})
 }
 newest=null;toast(msg)
}
function newTrial(){
 if(job){modal('Ensayo en curso','<p>El motor sigue calculando sin depender de la cámara. Puedes observar la última generación disponible o detener el cálculo y conservar las generaciones completas.</p><button class="outline" id="stopRunning">Detener y conservar</button>');$('stopRunning').onclick=()=>{closeModal();job.cancel();endJob(newest,'Cálculo detenido')};return}
 const options=(values,current)=>values.map(v=>'<option '+(v===current?'selected':'')+'>'+v+'</option>').join('')
 modal('Nuevo ensayo','<p>La población parte del agua y dispone de 9 s para alcanzar la comida. Elige cómo se reproducirá. No se asignan puntos por el aspecto.</p><form id="form">'+
 '<label>Semilla aleatoria<input type="number" step="1" min="0" max="4294967295" id="newSeed" value="'+((data.seed+1)>>>0)+'" required></label>'+
 '<div class="row"><label>Individuos<select id="popSize">'+options([12,24,48,96],24)+'</select></label><label>Generaciones<select id="genSize">'+options([6,18,36,72],18)+'</select></label></div>'+
 '<label>Selección de progenitores<select id="reproduction"><option value="task">Por tarea</option><option value="random">Al azar</option></select></label>'+
 '<div class="callout"><h3 id="newCount"></h3><p>El cálculo avanza a máxima velocidad en segundo plano. Verás a los mejores individuos mientras llegan los datos. Los resultados nuevos permanecen en esta sesión. Para conservarlos, descarga el JSON desde Ensayos.</p></div>'+
 '<button type="submit" class="primary">'+icon('play')+'Iniciar ensayo</button></form>')
 const counts=()=>$('newCount').textContent=fmt($('popSize').value*$('genSize').value,0)+' evaluaciones de población'
 $('genSize').onchange=$('popSize').onchange=counts;counts()
 $('form').onsubmit=e=>{
   e.preventDefault()
   const args={seed:+$('newSeed').value,neutral:$('reproduction').value==='random',pilotSize:+$('popSize').value,generations:+$('genSize').value}
   closeModal();sequence(false);live=true;newest=null
   job={total:args.generations,cancel:simular(args,
      d=>{newest=d;showProgress();if(live)showLive(d)},
      d=>endJob(d,'Ensayo completo · '+fmt(d.ms/1000,1)+' s de cálculo'),
      e=>{console.error(e);endJob(newest,'El motor no pudo terminar este ensayo')})}
   showProgress()
 }
}
function guide(){
 modal('Cómo explorar DNAi','<p>El alimento está en tierra. Cada individuo dispone de nueve segundos. Gana quien lo toca antes o, si no llega, quien se queda más cerca. Un individuo puede comer sin salir del agua por completo.</p>'+
 '<h3>Dos formas de recorrer la evolución</h3><p><b>Simulación</b> muestra al mejor de cada generación. <b>Linaje</b> reconstruye los progenitores del individuo elegido. La cifra de cada nodo indica cuántas instrucciones cambiaron. <b>Comparar</b> reproduce dos recorridos con el mismo reloj y la misma cámara.</p>'+
 '<h3>La piel y el cuerpo físico</h3><p>La cubierta orgánica es una interpretación visual. En <b>Física</b> verás las doce esferas de contacto y sus uniones. La orilla es una rampa. Las rocas, las plantas y las olas visibles son decorativas. Las marcas de inicio y final de la ilustración no afectan al resultado.</p>'+
 '<p>La genética de este piloto varía diez instrucciones en seis módulos fijos. No puede generar miembros nuevos todavía. En el atlas, las alturas de cada generación indican la proporción que salió del agua y la que llegó al alimento, independientemente de su parentesco.</p>'+
 '<h3>Controles</h3><p>Arrastra para orbitar y usa la rueda para acercarte. Pulsa una pieza para inspeccionarla. El trazo representa la media de los centros de las doce esferas. La marca ámbar del reproductor señala la primera salida completa de A, si existe.</p>'+
 '<div class="shortcuts"><span>Espacio · Reproducir</span><span>← → · Generación</span><span>G · Ver evolución</span><span>1–4 · Cámara</span><span>T · Trayectoria</span><span>F · Ampliar</span></div>'+
 '<a class="outline" href="Estudio-DNAi.html" target="_blank" rel="noopener">'+icon('book')+'Abrir estudio y fuentes '+icon('external')+'</a>')
}

let pendingPlay=false
function runAll(){
 unlive()
 if(chain){sequence(false);startPlay(false);return}
 sequence(true)
 chooseGen(limits()[0],{keep:true,play:true})
}
function playPause(){
 unlive();startPlay(!playing)
}
function hidePopups(){
 for(const [menu,b] of [['skins','skin'],['rates','speed']]){
   $(menu).hidden=true;$(b).setAttribute('aria-expanded','false')
 }
}
for(const [menu,b] of [['skins','skin'],['rates','speed']]){
 $(b).onclick=()=>{const show=$(menu).hidden;hidePopups();$(menu).hidden=!show;$(b).setAttribute('aria-expanded',show)}
}
function rate(x){
 speed=x;$('rate').textContent=String(x).replace('.',',')+'×'
 buttons('[data-rate]','rate',x);hidePopups()
}
$('rates').innerHTML=[.25,.5,1,2,4,8,16].map(x=>'<button data-rate="'+x+'">'+(x===1?'Tiempo real · ':'')+String(x).replace('.',',')+'×</button>').join('')
all('[data-rate]').forEach(el=>el.onclick=()=>rate(+el.dataset.rate))
all('[data-camera]').forEach(el=>el.onclick=()=>setCamera(el.dataset.camera))
all('[data-tab]').forEach(el=>el.onclick=()=>chooseMode(el.dataset.tab))
all('[data-skin]').forEach(el=>el.onclick=()=>changeSkin(el.dataset.skin))
$('prev').onclick=()=>chooseGen(A.gen-1,{time,play:playing})
$('next').onclick=()=>chooseGen(A.gen+1,{time,play:playing})
$('sequence').onclick=runAll;$('new').onclick=newTrial;$('about').onclick=guide
$('trial').onclick=()=>trials();$('play').onclick=playPause
$('reset').onclick=()=>{unlive();sequence(false);startPlay(false);time=0}
$('seek').oninput=e=>{unlive();startPlay(false);time=+e.target.value}
$('seek').onpointermove=e=>{
 const b=e.target.getBoundingClientRect(),v=clamp((e.clientX-b.left)/b.width,0,1)
 $('scrubHint').textContent=fmt(v*maxTime())+' s';$('scrubHint').style.left=v*100+'%'
}
$('trail').onclick=()=>{path=!path;$('trail').setAttribute('aria-pressed',path)}
$('snapshot').onclick=()=>{scene?.save('DNAi-'+data.seed+'-G'+pad(A.gen)+'-I'+pad(A.id+1));toast('Captura 3D guardada')}
function fullscreen(){
 const enabled=document.body.classList.toggle('focus')
 $('full').innerHTML=icon(enabled?'collapse':'full')
 $('full').setAttribute('aria-label',enabled?'Volver al laboratorio':'Ampliar visor')
 $('full').title=enabled?'Volver al laboratorio (Esc)':'Ampliar visor (F)'
}
$('full').onclick=fullscreen
document.addEventListener('click',e=>{if(!e.target.closest('.styles,.speedbox'))hidePopups()})
document.addEventListener('keydown',e=>{
 if(dialog.open||e.altKey||e.ctrlKey||e.metaKey||e.target.matches('select,input[type=number]'))return
 if(e.key==='Escape'){
  if(!$('skins').hidden||!$('rates').hidden)hidePopups()
  else if(document.body.classList.contains('focus'))fullscreen()
  else segment=-1
  return
 }
 if(e.key===' '&&e.target.matches('button:focus-visible'))return
 if(e.target.matches('input[type=range]')&&e.key.startsWith('Arrow'))return
 const action={' ':playPause,ArrowLeft:()=>$('prev').click(),ArrowRight:()=>$('next').click(),r:()=>$('reset').click(),g:runAll,t:()=>$('trail').click(),f:fullscreen,'1':()=>setCamera('wide'),'2':()=>setCamera('follow'),'3':()=>setCamera('close'),'4':()=>setCamera('top'),'?':guide}[e.key]
 if(action){e.preventDefault();action()}
})
document.addEventListener('visibilitychange',()=>{lastTick=performance.now();if(document.hidden)startPlay(false)})
function animateFrame(){
 if(!loaded||!recA?.frames)return
 const ratio=clamp(time/Math.max(.00001,maxTime()),0,1)
 $('elapsed').textContent=fmt(time);$('seek').value=time;$('scrub').style.setProperty('--pos',ratio*100+'%')
 const one=r=>({r,t:Math.min(time,r.frames.at(-1)[0])})
 scene?.draw({items:recB?[one(recA),one(recB)]:[one(recA)],mode:skin,segment,path})
}
let lastFrame=0
function tick(now){
 if(document.hidden||dialog.open)return requestAnimationFrame(tick)
 if(playing&&loaded){
   time=Math.max(0,Math.min(maxTime(),time+Math.max(0,now-lastTick)*.001*speed));lastTick=now
   if(time>=maxTime()){
     startPlay(false)
     if(chain&&A.gen<limits()[1])chooseGen(A.gen+1,{keep:true,play:true})
     else sequence(false)
   }
 }
 if(playing||now-lastFrame>=33){animateFrame();lastFrame=now}
 requestAnimationFrame(tick)
}
async function boot(){
 try{
  scene=montar(selectSegment)
 }catch(e){console.error(e);$('noGL').hidden=false}
 changeSkin('skin');rate(1)
 await load(A,null,{time:4.75})
 requestAnimationFrame(tick)
}
boot()
