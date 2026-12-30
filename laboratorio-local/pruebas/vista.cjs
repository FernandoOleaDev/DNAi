const assert=require('node:assert/strict')
const path=require('node:path')
const url=require('node:url').pathToFileURL(path.resolve(__dirname,'../../DNAi-3D.html')).href
const wk=process.argv.includes('wk')
;(async()=>{
 const b=await require(wk?'./webk.cjs':'./pw.cjs')()
 const p=await b.newPage({viewport:{width:1440,height:900},reducedMotion:'reduce'})
 const issues=[]
 await p.route(/^https?:/,r=>{issues.push('HTTP '+r.request().url());r.abort()})
 p.setDefaultTimeout(16000)
 p.on('pageerror',e=>{issues.push(e.message);console.log(String(e))})
 p.on('console',m=>{if(m.type()==='error'){issues.push(m.text().slice(0,200));console.log(m.text().slice(0,1000))}})
 await p.goto(url,{waitUntil:'load',timeout:20000})
 await p.evaluate(()=>document.fonts.ready)
 const snap=async(name)=>{await p.waitForTimeout(500);await p.screenshot({path:require('node:os').tmpdir()+'/visor-'+(wk?'wk-':'')+name+'.png',timeout:12000})}
 const check=async name=>console.log(name,await p.evaluate(()=>{let a=document.querySelector('aside'),c=document.querySelector('#canvas');return [innerWidth,document.documentElement.scrollWidth,innerHeight,a.scrollHeight,a.clientHeight,c.width,c.height,document.querySelector('#elapsed').textContent]}))
 await snap('main');await check('main')
 if(process.argv.includes('quick')){await b.close();return}
 const clk=async sel=>p.locator(sel).click()
 await clk('#allGenes');await snap('genes');await clk('[data-locus="3"]');await clk('#close')
 await clk('[data-camera=close]');await snap('close')
 await clk('#skin');await clk('[data-skin=xray]');await snap('xray')
 await clk('[data-camera=wide]');await clk('#trail');await snap('wide')
 await clk('[data-camera=follow]');await clk('#skin');await clk('[data-skin=skin]')
 await clk('#compareParent');await snap('compare')
 await clk('[data-tab=lineage]');await snap('family')
 await clk('[data-tab=single]');await clk('#trial');await snap('trials')
 await clk('#close')
 await clk('#new');await snap('new');await clk('#close')
 for(const [w,h] of [[1280,720],[1024,768],[1600,1000],[390,844]]){
   await p.setViewportSize({width:w,height:h});await snap('w'+w);await check(w)
 }
 console.log('Issues',issues)
 await b.close();assert.equal(issues.length,0)
})().catch(err=>{console.error(err);process.exit(1)})
