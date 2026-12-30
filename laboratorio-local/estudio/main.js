'use strict';
const q=(sel,root=document)=>root.querySelector(sel);
const all=(sel,root=document)=>[...root.querySelectorAll(sel)];
const listen=(sel,ev,fn)=>q(sel).addEventListener(ev,fn);
const clamp=(v,b,c)=>Math.max(b,Math.min(v,c));
const number=(n,p=0)=>n.toLocaleString('es-ES',{minimumFractionDigits:p,maximumFractionDigits:p});
const icon=(sel,id)=>q(sel+' use').setAttribute('href','#'+id);
const reduce=matchMedia('(prefers-reduced-motion: reduce)').matches;
const pairs=(attr,fn)=>all('[data-'+attr+']').forEach(b=>b.onclick=()=>{
  all('[data-'+attr+']').forEach(t=>t.setAttribute('aria-pressed',String(t===b)));
  fn(+b.dataset[attr])
});
function scrollProgress(){
  const y=scrollY, length=document.documentElement.scrollHeight-innerHeight;
  q('.progress').style.transform='scaleX('+clamp(y/length,0,1)+')';
  const curr=all('main section').filter(s=>s.getBoundingClientRect().top<=innerHeight*.28).pop();
  all('nav a').forEach(a=>{if(curr&&a.hash==='#'+curr.id)a.setAttribute('aria-current','location');else a.removeAttribute('aria-current')});
}
window.addEventListener('scroll',scrollProgress,{passive:true});
function showMenu(v){q('nav').classList.toggle('open',v);q('.burger').setAttribute('aria-expanded',v);icon('.burger',v?'close':'menu')}
listen('.burger','click',()=>showMenu(!q('nav').classList.contains('open')));
document.addEventListener('click',e=>{if(!e.target.closest('.burger'))showMenu(false);if(!e.target.closest('#point,#spot'))spot(false)});
document.addEventListener('keydown',e=>{if(e.key==='Escape'){spot(false);showMenu(false)}});
const anatomy=[
[42,46,'Una célula de partida','La imagen sugiere un origen. El primer modelo usará una unidad digital que interpreta reglas de crecimiento.'],
[71,65,'¿Una superficie de impulso?','Una membrana ancha podría desplazar agua. Para comprobarlo habría que medir las fuerzas al moverla y al dejarla quieta.'],
[43,59,'¿Un punto de apoyo?','El contacto con el suelo puede sostener el cuerpo o frenarlo. Mediríamos el impulso durante cada apoyo.']];
function spot(v){q('#spot').hidden=!v;q('#point').setAttribute('aria-expanded',v)}
function selectArt(i){
  all('.stage img').forEach((img,j)=>{img.classList.toggle('shown',j===i);img.setAttribute('aria-hidden',j!==i)});
  q('#figno').textContent='Fig. 0'+(i+1);
  const [x,y,t,p]=anatomy[i];
  Object.assign(q('#point').style,{left:x+'%',top:y+'%'});
  q('#spot').innerHTML='<strong>'+t+'</strong>'+p;spot(false);
}
pairs('art',selectArt);selectArt(1);
listen('#point','click',()=>spot(q('#spot').hidden));
function canvasSize(canvas){
  const w=canvas.clientWidth,h=canvas.clientHeight,r=Math.min(devicePixelRatio||1,2);
  if(!w||!h)return null;
  if(canvas.width!==Math.round(w*r)||canvas.height!==Math.round(h*r)){canvas.width=Math.round(w*r);canvas.height=Math.round(h*r)}
  const ctx=canvas.getContext('2d');ctx.setTransform(r,0,0,r,0,0);ctx.clearRect(0,0,w,h);
  return [ctx,w,h]
}
function randgen(seed){return()=>{seed=(seed*1664525+1013904223)>>>0;return seed/4294967296}}
function stars(){
  const c=canvasSize(q('#dust'));if(!c)return;
  const [g,w,h]=c,r=randgen(3917);
  for(let i=0;i<Math.round(w*h/2100);i++){
   const x=w*r(),y=h*r(),k=r();
   g.fillStyle='rgba(157,239,214,'+(.07+k*.38)*(x<w*.38?.43:.88)+')';
   g.beginPath();g.arc(x,y,.23+r()**4*1.15,0,7);g.fill()
  }
}
function reef(){
  const r=randgen(229);let str='';
  function branch(x,y,a,s,d){
    const u=x+Math.sin(a)*s,v=y-Math.cos(a)*s;
    str+='<path d="M'+x+' '+y+' L'+u+' '+v+'" stroke-width="'+(d*.59+.8)+'"/>';
    if(!d){str+='<circle cx="'+u+'" cy="'+v+'" r="1.3"/>';return}
    const spread=.24+r()*.49;
    branch(u,v,a-spread,s*(.63+r()*.25),d-1);
    branch(u,v,a+spread,s*(.65+r()*.19),d-1)
  }
  branch(95,150,-.12,35,6);branch(94,147,-.91,31,5);branch(95,147,.86,37,5);
  q('#reef').innerHTML=str
}
reef();
const links=q('#list');
for(const [id,n,t,d,url] of REFS){
  const article=document.createElement('article');
  article.id='src'+id;
  article.innerHTML='<div class="refid">'+id+'</div><div><div class="label">'+n+'</div><a class="out" href="'+url+'">'+t+'</a><p>'+d+'</p></div>';links.append(article)
}
all('a[href^="https:"]').forEach(a=>{a.rel='noopener noreferrer';a.target='_blank'});
const dialog=q('#sources');
function sources(id){
  q('#filter').value='';filter();
  all('#list article').forEach(a=>a.classList.toggle('highlight',a.id==='src'+id));
  dialog.showModal();
  dialog.scrollTop=id?q('#src'+id).offsetTop-q('.dhead').offsetHeight-6:0
}
all('[data-sources]').forEach(b=>b.onclick=()=>sources());
all('[data-ref]').forEach(t=>t.dataset.ref.split(',').forEach(n=>{
  const id=n.padStart(2,'0'),b=document.createElement('button');b.textContent='['+id+']';
  b.className='cite';b.title=REFS[+n-1][2];b.setAttribute('aria-label','Fuente '+n+'. '+b.title);
  b.onclick=()=>sources(id);t.append(b)
}));
const norm=s=>s.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g,'').trim();
function filter(){
  q('#noresults')?.remove();
  all('#list article').forEach(a=>a.hidden=!norm(a.innerText||a.textContent).includes(norm(q('#filter').value)));
  if(!q('#list article:not([hidden])'))links.insertAdjacentHTML('beforeend','<p id="noresults">No se encontraron fuentes. Prueba otro término.</p>')
}
listen('#filter','input',filter);
listen('#closeSources','click',()=>dialog.close());
dialog.onclick=e=>{if(e.target===dialog){const b=dialog.getBoundingClientRect();if(e.clientX<b.left||e.clientX>b.right||e.clientY<b.top||e.clientY>b.bottom)dialog.close()}};
const levels=[
 ['Una receta que se repite','Lleva el control a cero para ver la primera célula. Al avanzar, cada extremo lee la misma instrucción y crece. La hélice de la izquierda simboliza la receta compartida.'],
 ['Un cambio, muchos efectos','Prueba a abrir el ángulo o a cambiar la escala de las nuevas piezas. Una sola instrucción se lee en muchas zonas del cuerpo. Al variar la receta cambian todas a la vez.'],
 ['¿De dónde sale la simetría?','Cambia la regla de división. Si obligamos a crear dos ramas iguales en cada paso, el parecido está en la receta antes de que exista selección. Esta sería una forma de detectar el sesgo.']
];
let turning=!reduce,theta=-.36,stage=0,drag=null,spin=0,growTimer=null;
const growth=q('#grow'),PI=Math.PI;
function growthPanel(i){
  stage=i;q('#genes').hidden=i<1;q('#rule').hidden=i<2;
  const [title,p]=levels[i];q('#levelcopy').innerHTML='<h3>'+title+'</h3><p>'+p+'</p>';drawGrowth()
}
function rotateState(b){turning=b;icon('#rotate',b?'pause':'play');q('#rotate').setAttribute('aria-label',b?'Pausar giro':'Iniciar giro')}
rotateState(turning);listen('#rotate','click',()=>rotateState(!turning));
growth.onpointerdown=e=>{drag=[e.clientX,theta];growth.setPointerCapture(e.pointerId);rotateState(false)};
growth.onpointermove=e=>{if(drag){theta=drag[1]+(e.clientX-drag[0])*.016;drawGrowth()}};
growth.onpointercancel=growth.onpointerup=()=>drag=null;
const val=id=>+q('#'+id).value;
function drawGrowth(){
  const c=canvasSize(growth);if(!c)return;
  const [g,w,h]=c,N=val('n'),deg=val('a'),scale=val('s')/100,rule=q('#branch').value;
  q('#nOut').textContent=N+' / 5';q('#aOut').textContent=deg+'°';q('#sOut').textContent=Math.round(scale*100)+' %';
  const S=Math.min(w*.74,h-90),cx=w*.63,cy=h*.5;
  const pts=[],links=[];
  function sphere(x,y,z,r,warm=false){
    const t=g.createRadialGradient(x-.26*r,y-.32*r,.05*r,x,y,r);
    t.addColorStop(0,warm?'#ffebc5':'#d0fff2');t.addColorStop(.22,warm?'#f7b264':'#83d6be');
    t.addColorStop(.63,warm?'#924625':'#194a44');t.addColorStop(.9,warm?'#733620':'#113632');t.addColorStop(1,warm?'#ffcc7b':'#95f7cf');
    g.beginPath();g.arc(x,y,r,0,2*PI);g.fillStyle=t;g.fill();g.strokeStyle=warm?'#fdb462':'#a7fce1';g.lineWidth=.6;g.stroke()
  }
  const dh=Math.min(h*.63,w*.6),hw=Math.min(w*.067,38),x0=w*.14;
  for(let strand=0;strand<2;strand++){
    for(let i=0;i<=36;i++){
      const a=i/36*PI*4.6+theta+strand*PI,x=x0+hw*Math.cos(a),y=cy+dh*(i/36-.5);
      const b=2*x0-x,rad=1.6+Math.sin(a)*.5;
      if(!strand&&!(i%2)){g.lineWidth=1.2;g.strokeStyle=i===N*4+8?'#ffd19d':'#83ccb469';g.beginPath();g.moveTo(x,y);g.lineTo(b,y);g.stroke()}
      if(i){
        const x1=x0+hw*Math.cos(a-PI*4.6/36);
        g.beginPath();g.lineWidth=rad*1.25;g.strokeStyle=strand?'#eeb47eaa':'#76e4c4c7';g.moveTo(x1,y-dh/36);g.lineTo(x,y);g.stroke()
      }
      sphere(x,y,0,rad*1.5,!!strand)
    }
  }
  g.strokeStyle='#a9f4d94c';g.lineWidth=1;g.setLineDash([2,5]);g.beginPath();g.moveTo(w*.22,cy);g.lineTo(cx,cy);g.stroke();g.setLineDash([]);
  const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
  const start=[0,0,0];
  function limb(pos,dir,normal,depth){
    const radius=.20*Math.pow(scale,depth);
    pts.push([pos,radius,depth]);
    if(depth===N)return;
    const multi=rule==='two'||(rule==='mixed'&&depth%2===1);
    for(const sign of multi?[-1,1]:[0]){
      const angle=sign*deg*PI/360;
      const next=dir.map((v,k)=>v*Math.cos(angle)+normal[k]*Math.sin(angle));
      const across=cross(dir,normal),tilt=depth%2===0?.97:-1.12;
      const up=cross(across,next).map((v,k)=>v*Math.cos(tilt)+across[k]*Math.sin(tilt));
      const dest=pos.map((v,k)=>v+next[k]*Math.pow(scale,depth));
      links.push([pos,dest,radius]);limb(dest,next,up,depth+1)
    }
  }
  limb(start,[0,1,0],[1,0,0],0);
  q('#count').textContent=pts.length+(pts.length===1?' célula':' módulos');
  const center=pts[0][0].map((_,k)=>{const axis=pts.map(p=>p[0][k]);return (Math.min(...axis)+Math.max(...axis))/2});
  const project=p=>{
    const [x,y,z]=p.map((v,i)=>v-center[i]),X=x*Math.cos(theta)-z*Math.sin(theta),Z=z*Math.cos(theta)+x*Math.sin(theta);
    const m=S/6.4,zoom=1/(1-Z*.05);
    return [cx+X*m*zoom,cy-(y*.94-Z*.32)*m*zoom,Z,zoom*m]
  };
  const ops=[];
  for(const [a,b,r] of links){
    const A=project(a),B=project(b);
    ops.push([(A[2]+B[2])/2,()=>{
      g.beginPath();g.moveTo(A[0],A[1]);g.lineTo(B[0],B[1]);g.lineCap='round';
      for(const [weight,color] of [[1.45,'#70ccaf90'],[1.23,'#1a6258'],[.47,'#9be9cd98']]){
        g.strokeStyle=color;g.lineWidth=Math.max(.6,A[3]*r*weight);g.stroke()
      }
    }])
  }
  for(const [v,r,d] of pts){
    const [x,y,z,m]=project(v);
    ops.push([z+.02,()=>sphere(x,y,z,Math.max(3,r*m*(d?1.15:1.55)),!d)])
  }
  ops.sort((a,b)=>a[0]-b[0]).forEach(op=>op[1]());
}
pairs('level',growthPanel);growthPanel(0);
for(const id of ['a','s','branch','n'])listen('#'+id,'input',()=>{clearInterval(growTimer);drawGrowth()});
listen('#restart','click',()=>{
  clearInterval(growTimer);q('#n').value=0;drawGrowth();
  growTimer=setInterval(()=>{q('#n').value=val('n')+1;drawGrowth();if(val('n')>=5)clearInterval(growTimer)},620)
});
listen('#reset','click',()=>{
  clearInterval(growTimer);
  for(const id of ['n','a','s'])q('#'+id).value=q('#'+id).defaultValue;
  q('#branch').selectedIndex=0;theta=-.36;rotateState(!reduce);drawGrowth()
});
let visible=false;
function rotate(now){
  if(!visible)return;
  if(turning&&now-spin>42){theta+=Math.min(.04,(now-spin)*.00026);spin=now;drawGrowth()}
  requestAnimationFrame(rotate)
}
new IntersectionObserver(es=>{for(const entry of es)if(entry.isIntersecting!==visible){
  visible=entry.isIntersecting;if(visible)requestAnimationFrame(rotate)
}}).observe(growth);
const data=PHYS.tests;
function displacement(coords){
  const center=axis=>coords.reduce((acc,x,i)=>acc+(i%3===axis?x*(i<3||i>=15?.1:.2):0),0);
  return [center(0),center(1)]
}
function renderTrack(index,step){
  const water=index===1,canvas=q(water?'#waterTrace':'#soilTrace'),c=canvasSize(canvas);if(!c)return;
  const [g,w,h]=c,f=data[index].frames[step],scale=Math.min(w/1.26,h/.26),x=v=>w/2+(v-.05)*scale,y=v=>h/2-v*scale;
  const [cx,cy]=displacement(f),color=water?'#91f7d1':'#ffc28b';
  q(water?'#seaOut':'#landOut').textContent=number(Math.hypot(cx-.3,cy)*100,1)+' cm';
  g.save();g.strokeStyle='#b9cec023';g.lineWidth=.85;
  for(let i=-6;i<=7;i++){g.beginPath();g.moveTo(x(i/10),0);g.lineTo(x(i/10),h);g.stroke()}
  g.strokeStyle='#e3f2e7a5';g.lineWidth=1.3;g.setLineDash([3,5]);
  g.beginPath();g.moveTo(x(.3),0);g.lineTo(x(.3),h);g.stroke();g.setLineDash([]);
  g.beginPath();g.moveTo(x(.3),y(0));
  for(let j=1;j<=step;j++){const [a,b]=displacement(data[index].frames[j]);g.lineTo(x(a),y(b))}
  g.lineWidth=2;g.strokeStyle=color;g.globalAlpha=.7;g.stroke();g.restore();
  for(let j=0;j<5;j++){
    const i=3*j,dx=f[i+3]-f[i],dy=f[i+4]-f[i+1];
    g.save();g.translate(x(f[i]+dx/2),y(f[i+1]+dy/2));g.rotate(-Math.atan2(dy,dx));
    const r=scale*.034;
    const gradient=g.createLinearGradient(0,-r,0,r);
    gradient.addColorStop(0,color);gradient.addColorStop(.38,water?'#33786d':'#99613e');gradient.addColorStop(.86,water?'#102f30':'#472c22');gradient.addColorStop(1,color);
    g.beginPath();g.ellipse(0,0,.06*scale,r,0,0,2*PI);g.fillStyle=gradient;g.fill();g.strokeStyle=color;g.lineWidth=1;g.stroke();
    if(j){g.beginPath();g.arc(-.06*scale,0,scale*.006,0,2*PI);g.fillStyle='#f9fbec';g.fill()}
    g.restore()
  }
  g.beginPath();g.arc(x(cx),y(cy),4,0,2*PI);g.fillStyle='white';g.strokeStyle='#142822';g.lineWidth=2;g.fill();g.stroke();
}
let playing=false,startAt,raf;
function drawFrame(){
  const s=val('timebar');q('#clock').textContent=number(s*.04,2)+' / 4 s';
  renderTrack(0,s);renderTrack(1,s)
}
function playback(on){
  playing=on;cancelAnimationFrame(raf);
  icon('#toggle',on?'pause':'play');q('#toggle span').textContent=on?'Pausar':val('timebar')>=100?'Repetir':'Reproducir';
  if(!on)return;
  if(val('timebar')===100)q('#timebar').value=0;
  startAt=performance.now()-val('timebar')*40;
  function tick(now){
    q('#timebar').value=clamp(Math.round((now-startAt)/40),0,100);drawFrame();
    if(val('timebar')<100)raf=requestAnimationFrame(tick);else playback(false)
  }
  raf=requestAnimationFrame(tick)
}
listen('#toggle','click',()=>playback(!playing));
listen('#timebar','input',()=>{playback(false);drawFrame()});
listen('#rewind','click',()=>{q('#timebar').value=0;playback(false);drawFrame()});
listen('#download','click',()=>{
  const doc={descripcion:'Prueba mecánica de DNAi. Sin evolución. Unidades SI. Cada fila de frames contiene seis ternas XYZ, una por extremo de la cadena y cuatro por las uniones. Tiempo = índice × 0,04 s. end, off y fine son el centro de masa final con paso de 2 ms, sin actuación y con paso de 1 ms. steps contiene cinco medias de diez ensayos en ms por episodio. wall incluye construir, integrar, calcular el centro y liberar.',equipo:'Apple M4 Pro, Chromium sin interfaz. WebAssembly monohilo.',pasos:2000,control:'Para paso i de 0 a 1999, t = i * 0.002. Para actuador j de 0 a 3, ctrl[j] = 0.58 * min(3*t, 1) * sin(2*pi*1.25*t - 1.16*j). Avanzar con mj_step, sin adelantar la señal. Para fine usar 4000 pasos a 0.001 s.',...PHYS};
  const url=URL.createObjectURL(new Blob([JSON.stringify(doc,null,2)],{type:'application/json'}));
  const el=document.createElement('a');el.href=url;el.download='DNAi-prueba-01.json';el.click();setTimeout(()=>URL.revokeObjectURL(url),2000)
});
const routeText=[
  ['Suelo y gravedad','Empezamos en un plano con fricción uniforme. Después se reservan pendientes y obstáculos para verificar si el movimiento resiste un cambio de escenario. Rodar, reptar y saltar pueden ganar.','Qué mirar después','¿Qué zonas sostienen peso y cuáles generan impulso? Repetir con otra fricción y sin la caída inicial. Una protuberancia larga puede ser una palanca, un lastre o ambas cosas.'],
  ['Inmersión y resistencia','El mismo cuerpo recibe flotación y fuerzas que dependen de la velocidad y la orientación de sus superficies. Se prueba en un volumen sin suelo al que agarrarse.','Qué mirar después','¿Qué pieza empuja el agua y qué parte solo estabiliza? Comparar ondulación, aleteo u otras soluciones con un segundo modelo de fluido antes de generalizar.'],
  ['Azar con las mismas reglas','Los padres se eligen al azar entre los individuos viables, con igual número de nacimientos y los mismos operadores de variación. Se anotan por separado los rechazos del constructor.','Qué mirar después','Si aquí abundan las formas simétricas, habría que averiguar cuánto se debe a las instrucciones iniciales. También mediríamos la primera generación, antes de cualquier competencia.']
];
function route(i){
  const a=routeText[i];q('#routecopy').innerHTML='<div><h3>'+a[0]+'</h3><p>'+a[1]+'</p></div><div><h3>'+a[2]+'</h3><p>'+a[3]+'</p></div>'
}
pairs('route',route);route(0);
const goalText=[
  ['Alcanzar un recurso','Hay una unidad de alimento en un lugar variable. El individuo dispone de un tiempo y una reserva de energía limitados.','Fracción de escenarios en los que consigue el recurso. Puede rodar, arrastrarse, nadar o extender parte del cuerpo.'],
  ['Sacar alimento de una grieta','La recompensa está dentro de una cavidad. Variamos la abertura, la profundidad y la orientación, sin cambiar las reglas de herencia.','Cantidad de alimento que cruza la salida hacia fuera en el tiempo disponible. Empujar, tirar o entrar entero son soluciones válidas.'],
  ['Llevar un objeto a refugio','Un objeto separado del cuerpo debe llegar a una zona segura. Se reservan masas, posiciones y tamaños inéditos para la prueba final.','Cantidad depositada y retenida en destino. No se dan puntos por tocar el objeto, por rodearlo ni por imitar un agarre humano.'],
  ['Dejar descendencia','En un espacio compartido, los recursos se agotan y vuelven a aparecer. Moverse, mantenerse y reproducirse consumen energía.','Aquí no hay una tabla de puntos. Cada nacimiento requiere reservas. Contamos después los descendientes que llegan a reproducirse.']
];
function task(i){
  const [a,b,c]=goalText[i];q('#taskcopy').innerHTML='<h3>'+a+'</h3><p>'+b+'</p><p><strong>Criterio de éxito. </strong>'+c+'</p>';
  const labels=(x,y,s)=>'<text x="'+x+'" y="'+y+'">'+s+'</text>';
  const dot=(x,y,r=12)=>'<circle cx="'+x+'" cy="'+y+'" r="'+(r+7)+'" fill="#ffbc8122" stroke="none"/><circle cx="'+x+'" cy="'+y+'" r="'+r+'" fill="#ffb57d" stroke="#ffe0a9"/>';
  const start=(x,y)=>'<circle cx="'+x+'" cy="'+y+'" r="20" stroke="#8df1ca" stroke-dasharray="3 4"/><circle cx="'+x+'" cy="'+y+'" r="4" fill="#8df1ca" stroke="none"/>';
  const lines='<path d="M92 106 H205" stroke="#7eecc4" stroke-dasharray="4 7"/>';
  const maps=[
    start(66,106)+labels(66,156,'INICIO')+dot(343,106)+labels(343,156,'RECURSO')+lines+'<path d="M205 106H305m-9 -7 9 7-9 7" stroke="#83e7c2"/>',
    start(66,106)+labels(66,156,'INICIO')+'<path d="M213 72V24H397V188H213V140H344V72Z" fill="#1b3634" stroke="#597972"/><path d="M213 72v68" stroke="#9ef3ce" stroke-dasharray="3 5"/>'+dot(305,106)+labels(304,53,'CAVIDAD')+labels(250,168,'SALIDA')+'<path d="M273 106H164m9 -7-9 7 9 7" stroke="#ffba84"/>',
    start(55,106)+labels(55,156,'INICIO')+dot(175,106,16)+labels(175,156,'OBJETO')+'<rect x="304" y="58" width="91" height="96" rx="14" stroke="#8df1ca" fill="#8df1ca18"/><path d="M207 106H283m-9 -7 9 7-9 7" stroke="#8df1ca"/>'+labels(349,110,'META'),
    start(62,107)+start(197,134)+start(327,64)+dot(150,68,9)+dot(266,116,8)+dot(338,159,9)+dot(220,43,7)+labels(184,197,'RECURSOS LIMITADOS')
  ];
  q('#map').innerHTML='<defs><pattern id="grid" width="18" height="18" patternUnits="userSpaceOnUse"><circle cx="3" cy="3" r="1" stroke="none" fill="#547c7066"/></pattern></defs><rect width="430" height="214" rx="18" fill="#081715" stroke="none"/><rect width="430" height="214" fill="url(#grid)" stroke="none"/>'+maps[i];
  q('#map').setAttribute('aria-label',a+'. '+b);
}
pairs('task',task);task(1);
function duration(ms){
  const s=ms/1000;
  return s<60?number(s,1)+' s':s<3600?number(s/60,1)+' min':number(s/3600,1)+' h'
}
function estimate(){
  const n=['pop','gen','runs','maps'].reduce((t,id)=>{q('output[for="'+id+'"]').textContent=number(val(id));return t*val(id)},1);
  q('#episodes').textContent=number(2*n)+' episodios entre los dos medios';
  q('#cost').textContent='≈ '+duration(35.78*n);
  q('#landCost').textContent=duration(10.23*n);q('#seaCost').textContent=duration(25.55*n)
}
all('.estimate input').forEach(el=>el.oninput=estimate);estimate();
function resize(){stars();drawGrowth();drawFrame();scrollProgress()}
window.addEventListener('resize',resize);document.fonts.ready.then(resize);resize();
