const fs=require('node:fs'),path=require('node:path')
const read=(p,encoding='utf8')=>fs.readFileSync(path.join(__dirname,p),encoding)
const motor=require('./motor-build.cjs')
const fonts=[
 ['Manrope','@fontsource-variable/manrope','manrope-latin-wght-normal','200 800','normal'],
 ['Plex','@fontsource/ibm-plex-mono','ibm-plex-mono-latin-500-normal','500','normal']
]
const css=fonts.map(([family,p,name,weight,style])=>'@font-face{font-family:'+family+';font-weight:'+weight+';font-style:'+style+';font-display:swap;src:url(data:font/woff2;base64,'+read('node_modules/'+p+'/files/'+name+'.woff2','base64')+') format("woff2")}').join('\n')
const code=require('esbuild').buildSync({absWorkingDir:__dirname,entryPoints:['src/app.js'],bundle:true,format:'iife',target:'es2022',write:false,minify:true,legalComments:'inline'}).outputFiles[0].text
const licenses=['three',...fonts.map(f=>f[1])].map(p=>'<!-- '+p+'\n'+read('node_modules/'+p+'/LICENSE').replaceAll('--','—')+' -->').join('\n')
const html=read('src/index.html')
 .replace('/*STYLE*/',()=>css+read('src/style.css'))
 .replace('<!--PAYLOAD-->',()=>motor())
 .replace('/*APP*/',()=>code.replace(/<\/script/ig,'<\\/script'))
 .replace('<!--LICENSE-->',()=>licenses)
fs.writeFileSync(path.join(__dirname,'..','DNAi-3D.html'),html)
console.log('DNAi-3D.html · '+(Buffer.byteLength(html)/1048576).toFixed(2)+' MiB')
