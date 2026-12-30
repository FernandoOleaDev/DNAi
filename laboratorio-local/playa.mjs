// DNAi | Piloto de orilla | Node + @mujoco/mujoco 4.2.0
// node playa.mjs -> playa.json. Las distancias se expresan en metros, el tiempo en segundos.
import load from '@mujoco/mujoco'
import fs from 'node:fs'
const M=await load(), seed=2017, PI=Math.PI, slope=.16, food=[.78,0,.78*slope+.055], foodR=.046
const neutral=false
let mix=(seed ^ 0xaaaadead)>>>0
let rng=seed
const rand=()=>((rng=Math.imul(rng,1664525)+1013904223>>>0)/4294967296)
const clamp=(x,a,b)=>Math.max(a,Math.min(x,b)), rr=(a,b)=>a+rand()*(b-a)
const min=[.45,.12,-3.1,-3.14,0,-3.14,0.048,0.048,-.24,.055]
const max=[2.5,1.08,3.1,3.14,.36,3.14,.115,.115,.24,.084]
const names=['frecuencia_Hz','amplitud_vertical_rad','desfase_rad','fase_rad','amplitud_lateral_rad','fase_lateral_rad','semiancho_cola_m','semiancho_cabeza_m','conicidad','semilargo_m']
const randomGene=()=>min.map((a,i)=>rr(a,max[i]))
function mutate(g){
 const amount=rr(.045,.21)
 let a=g.slice(),k=Math.floor(rand()*g.length)
 for(let j=0;j<a.length;j++)if(j===k||rand()<.28){
   a[j]=clamp(a[j]+(rand()+rand()+rand()-1.5)*amount*(max[j]-min[j]),min[j],max[j])
 }
 return a
}
const N=6
function shape(g) {
 const raw=Array.from({length:N},(_,i)=>1+g[8]*(i/2.5-1))
 const norm=(raw.reduce((s,r)=>s+r**3,0)/N)**(1/3)
 return raw.map((k,i)=>({r:.042*k/norm,w:Math.max(.042*k/norm,g[6]+(g[7]-g[6])*i/(N-1)),h:g[9]}))
}
function model(B,dt,friction) {
 let tree='',act=''
 for(let i=0;i<N;i++){
   const {w,h,r}=B[i],a=-Math.atan(slope)
   tree+='<body '+(i?'pos="'+h*2+' 0 0"':'pos="'+(-1-6*h*Math.cos(a))+' 0 '+(-slope+.06+6*h*Math.sin(a))+'" euler="0 '+a+' 0"')+'>'
   if(i===0)tree+='<freejoint/>'
   else for(let j=0;j<2;j++){
    tree+='<joint name="j'+i+'_'+j+'" type="hinge" axis="'+(j?'0 0 1':'0 1 0')+'" range="-1.12 1.12" damping=".016"/>'
    act+='<position joint="j'+i+'_'+j+'" kp="4.3" kv=".12" forcerange="-1.8 1.8"/>'
   }
   for(let sign of [-1,1])tree+='<geom type="sphere" pos="'+h+' '+sign*w+' 0" size="'+r+'" density="1080" friction="'+friction+' .006 .001"/>'
 }
 return '<mujoco><compiler angle="radian"/><option integrator="implicitfast" timestep="'+dt+'" iterations="15" cone="elliptic"/><worldbody><geom type="plane" euler="0 '+(-Math.atan(slope))+' 0" size="0 0 .1" friction="'+friction+' .006 .001"/>'+tree+'</body>'.repeat(N)+'</worldbody><actuator>'+act+'</actuator></mujoco>'
}
const test=(g,record=false,dt=.0025,active=true,friction=.86)=>{
 const B=shape(g),m=M.MjModel.from_xml_string(model(B,dt,friction)),d=new M.MjData(m)
 M.mj_forward(m,d)
 const X=d.geom_xpos,U=d.ctrl,F=d.xfrc_applied,C=d.xipos,prev=X.slice(),frames=[]
 let best=99,at=0,dryAt=null,success=false,endX=-1,minDepth=99,peak=0,broken=false
 const steps=Math.round(9/dt)
 for(let k=0;k<=steps;k++){
   M.mj_step1(m,d)
   let t=k*dt,dist=100,wet=false
   F.fill(0)
   for(let i=0;i<N;i++) {
     const bi=i+1,r=B[i].r;
     for(let l=0;l<2;l++){
       const j=3*(1+i*2+l), x=X[j],y=X[j+1],z=X[j+2]
       dist=Math.min(dist,Math.sqrt((x-food[0])**2+y*y+(z-food[2])**2)-r-foodR)
       peak=Math.max(peak,Math.abs(y));minDepth=Math.min(minDepth,z-r)
       if(z<r){
         wet=true
         const h=Math.min(r-z,2*r),volume=PI*h*h*(r-h/3),part=volume/(4/3*PI*r**3)
         const vx=(x-prev[j])/dt,vy=(y-prev[j+1])/dt,vz=(z-prev[j+2])/dt
         const factor=-.5*1000*.62*PI*r*r*part*Math.sqrt(vx*vx+vy*vy+vz*vz)
         const fx=factor*vx,fy=factor*vy,fz=1000*9.81*volume+factor*vz
         const u=x-C[bi*3],v=y-C[bi*3+1],w=z-C[bi*3+2],f=6*bi
         F[f]+=fx;F[f+1]+=fy;F[f+2]+=fz
         F[f+3]+=v*fz-w*fy;F[f+4]+=w*fx-u*fz;F[f+5]+=u*fy-v*fx
       }
     }
   }
   const endX0=X[3]
   if(!Number.isFinite(dist)||!Number.isFinite(endX0)||Math.abs(d.time-t)>.001||Math.abs(d.subtree_com[3])>1.99||Math.abs(d.subtree_com[4])>1.04){broken=true;break}
   if(dist<best){best=dist;at=t}
   if(!wet&&dryAt===null)dryAt=t
   endX=d.subtree_com[3]
   if(record&&(k%Math.round(.025/dt)===0||k===steps||dist<=0)){
      frames.push([+t.toFixed(5),...Array.from(X.subarray(3),x=>+x.toFixed(5))])
   }
   if(dist<=0){success=true;break}
   if(k===steps)break
   const p=2*Math.PI*g[0]*t+g[3],gain=active?clamp((t-.25)*3,0,1):0
   for(let i=0;i<N-1;i++){
     U[2*i]=gain*g[1]*Math.sin(p+i*g[2])
     U[2*i+1]=gain*g[4]*Math.sin(p+i*g[2]+g[5])
   }
   prev.set(X)
   M.mj_step2(m,d)
 }
 const score=success?1+(9-at)/9:broken?-10:-best
 d.delete();m.delete()
 return {g,score,best,at,dryAt,success,endX,minDepth,peak,broken,...(record?{frames,B}:{})}
}
const pilotSize=24,generations=18
const history=[],records=[]
const start=performance.now()
let pop=Array.from({length:pilotSize},randomGene)
let parents=pop.map(()=>null)
for(let gen=0;gen<generations;gen++){
 const batch=pop.map((g,id)=>({...test(g),id,parent:parents[id]})).sort((a,b)=>b.score-a.score)
 const first=batch[0]
 history.push(batch)
 {
   const rep=test(first.g,true)
   records.push({...rep,gen,id:first.id,parent:first.parent})
 }
 console.log(gen,'gap',first.best.toFixed(3),'reached',batch.filter(p=>p.success).length,'dry',batch.filter(p=>p.dryAt!==null).length,'at',first.at,'x',first.endX.toFixed(2),'peak',first.peak.toFixed(3),Math.round(performance.now()-start))
 const draw=neutral?batch.slice().sort((a,b)=>a.id-b.id):batch
 if(neutral)for(let n=draw.length-1;n>0;n--){
   mix=(Math.imul(mix,1664525)+1013904223)>>>0
   const k=Math.floor((mix/4294967296)*(n+1))
   ;[draw[k],draw[n]]=[draw[n],draw[k]]
 }
 pop=draw.slice(0,3).map(p=>p.g)
 parents=draw.slice(0,3).map(p=>p.id)
 while(pop.length<pilotSize){
   if(rand()<.08){pop.push(randomGene());parents.push(null)}
   else {const parent=draw[Math.floor(rand()*6)];pop.push(mutate(parent.g));parents.push(parent.id)}
 }
}
const final=records.at(-1),control={fino:test(final.g,false,.00125),sinMotores:test(final.g,false,.0025,false),friccionBaja:test(final.g,false,.0025,true,.68),friccionAlta:test(final.g,false,.0025,true,1.04)}
const out={seed,neutral,names,history,records,control,food,foodR,slope,version:M.mj_versionString(),ms:performance.now()-start}
console.log('controls',JSON.stringify(control))
fs.writeFileSync('playa.json',JSON.stringify(out))
