module.exports=function(){
 const fs=require('node:fs'),z=require('node:zlib'),read=p=>fs.readFileSync(p,'utf8')
 const raw=read('../playa.mjs')
 const calc=raw.slice(raw.indexOf('PI=Math.PI')).split("console.log('controls'")[0].replace('const pilotSize=24,generations=18','').replace('const neutral=false','').replace('console.log(gen,','void(gen,').replace(' const draw=neutral',' postMessage({gen,record:records.at(-1),batch,names,food,foodR,slope,version:M.mj_versionString()})\n const draw=neutral')
 const worker=read('../node_modules/@mujoco/mujoco/mujoco.js').replaceAll('import.meta.url','self.location.href').replace('export default loadMujoco;','')+
 '\nself.onmessage=async e=>{try{const {seed,pilotSize,generations,wasmBinary,neutral}=e.data;const M=await loadMujoco({wasmBinary,locateFile:()=>"mujoco.wasm"}), '+calc+
 '\npostMessage({done:true,ms:out.ms,control})}catch(err){postMessage({error:String(err)})}}'
 const payload=z.gzipSync(fs.readFileSync('../node_modules/@mujoco/mujoco/mujoco.wasm'),{level:9}).toString('base64')
 const app=require('esbuild').buildSync({entryPoints:['visor.js'],write:false,format:'iife',minify:true,target:'es2022',bundle:true}).outputFiles[0].text
 const json=read('../datos/playa.json')
 const archive=['azar2017','azar2018','tarea2018','azar2019','tarea2019','azar2020','tarea2020'].map(name=>'<script id="archive-'+name+'" type="text/plain">'+z.gzipSync(fs.readFileSync('../datos/'+name+'.json'),{level:6}).toString('base64')+'</script>').join('\n')
 return archive+'<script id="workerCode" type="text/plain">'+worker+'</script>\n<script type="text/plain" id="wasm">'+payload+'</script>\n<script id="sourcePilot" type="text/plain">'+raw+'</script>\n<script type="application/json" id="dataPilot">'+json+'</script>\n<script>'+app.replace(/<\/script/ig,'<\\/script')+'</script>\n<!--\n'+[read('../node_modules/three/LICENSE'),'MuJoCo WASM, Google DeepMind. Apache License 2.0. Bindings adapted for classic worker loading. WASM unchanged.',read('../license-mj.txt')].join('\n').replaceAll('--','—')+'\n-->'
}
