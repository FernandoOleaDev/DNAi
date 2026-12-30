const fs=require('node:fs'),path=require('node:path')
process.chdir(__dirname)
const target=path.resolve(__dirname,'../../Estudio-DNAi.html')
let html=fs.readFileSync('main.html','utf8')
const read=(p,format='utf8')=>fs.readFileSync(p,format)
const fonts=['@fontsource-variable/manrope','@fontsource-variable/newsreader','@fontsource/ibm-plex-mono']
let fontsCss=''
for(let [n,i,f,wt,style] of [
 ['Manrope',0,'manrope-latin-wght-normal','200 800','normal'],
 ['Newsreader',1,'newsreader-latin-standard-italic','200 800','italic'],
 ['Plex',2,'ibm-plex-mono-latin-500-normal','500','normal']]){
 const src=read('../node_modules/'+fonts[i]+'/files/'+f+'.woff2','base64')
 fontsCss+='@font-face{font-family:'+n+';font-weight:'+wt+';font-style:'+style+';font-display:swap;src:url(data:font/woff2;base64,'+src+') format("woff2")}\n'
}
html=html.replace('/*CSS*/',()=>fontsCss+read('style.css')).replace('/*JS*/',()=>read('main.js')).replace('/*DATA*/',()=>read('data.json')).replace('/*SOURCES*/',()=>read('refs.json'))
html=html.replace('<!--LICENSES-->',()=>fonts.map(f=>'<!-- '+f+'\n'+read('../node_modules/'+f+'/LICENSE').replaceAll('--','—')+' -->').join('\n'))
for(let n of ['agua','tierra','origen'])html=html.replace('src="'+n+'.webp"',()=>'src="data:image/webp;base64,'+read(n+'.webp','base64')+'"')
html=html.replace('<!--SHORE-->',()=>require('./bshore.cjs')())
fs.writeFileSync(target,html)
console.log(target,html.length)
