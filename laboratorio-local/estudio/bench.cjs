process.chdir(__dirname)
const fs=require('node:fs')
;(async()=>{
 const b=await require('../pruebas/pw.cjs')()
 const p=await b.newPage()
 p.on('console',m=>console.log(m.text().slice(0,250)))
 await p.route('**/*',r=>{
   let path=new URL(r.request().url()).pathname
   return path==='/'?r.fulfill({contentType:'text/html',body:'<script>'+fs.readFileSync('physics.js','utf8')+'</script>'}):r.fulfill({contentType:path.endsWith('wasm')?'application/wasm':'text/javascript',path:'../node_modules/@mujoco/mujoco'+path})
 })
 await p.goto('http://localhost/')
 const data=await p.evaluate(async()=>measure((await import('/mujoco.js')).default))
 data.browser=b.version()
 fs.writeFileSync('data.json',JSON.stringify(data))
 data.tests.forEach(t=>{t.start=t.frames[0];t.last=t.frames.at(-1);delete t.frames;delete t.xml})
 console.log(JSON.stringify(data))
 await b.close()
})().catch(err=>{console.error(err);process.exit(1)})
