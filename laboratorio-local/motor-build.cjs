'use strict'

// El código de física se toma del piloto original para que visor y ensayo
// descargable ejecuten exactamente las mismas reglas de crecimiento y selección.
const fs = require('node:fs')
const path = require('node:path')
const { gzipSync } = require('node:zlib')
const read = file => fs.readFileSync(path.join(__dirname, file), 'utf8')
const packed = file => gzipSync(fs.readFileSync(path.join(__dirname, file)), { level: 7 }).toString('base64')

function tag(id, value, type = 'text/plain') {
  if (/<\/script/i.test(value)) throw new Error('Etiqueta de cierre en ' + id)
  return '<script id="' + id + '" type="' + type + '">' + value + '</script>'
}

// Fallar al compilar si se modifica una zona del piloto que usamos para enlazar
// los mensajes del worker. No duplicar aquí ninguna ley de física del ensayo.
function replaceOnce(source, marker, replacement) {
  const pos = source.indexOf(marker)
  if (pos < 0 || pos !== source.lastIndexOf(marker)) throw new Error('No se puede localizar ' + marker)
  return source.replace(marker, () => replacement)
}

function wrapPilot(original) {
  const start = original.indexOf('const M=await load(), seed=2017,')
  const end = original.indexOf("console.log('controls'")
  if (start < 0 || end <= start) throw new Error('Formato de playa.mjs desconocido')
  let code = original.slice(start, end)
  code = replaceOnce(code, 'const M=await load(), seed=2017,', 'const ')
  code = replaceOnce(code, 'const neutral=false', '')
  code = replaceOnce(code, 'const pilotSize=24,generations=18', 'if (gene) return test(gene,true)')
  const log = code.match(/^ *console\.log\(gen,.*$/m)
  if (!log) throw new Error('Falta el final de una generación de playa.mjs')
  code = replaceOnce(code, log[0], ' send({type:"generation",gen,batch,record:records.at(-1),names,food,foodR,slope,version:M.mj_versionString()})')
  return 'function evaluatePilot(M,{seed=0,neutral=false,pilotSize,generations,gene},send){\n' +
    code + '\nreturn {control,ms:out.ms}\n}'
}

// La carga, descompresión y evaluación tienen lugar fuera del hilo de dibujo.
const handler = `
let initialized
async function decode(value) {
  const src = atob(value)
  const bytes = new Uint8Array(src.length)
  for (let i = 0; i < src.length; i++) bytes[i] = src.charCodeAt(i)
  // WebKit bloquea la lectura de un segundo blob:null desde un worker file://.
  const input = new ReadableStream({
    start(controller) { controller.enqueue(bytes); controller.close() }
  })
  return new Response(input.pipeThrough(new DecompressionStream('gzip')))
}
self.onmessage = async function({data: {token, type, binary, params}}) {
  const send = value => self.postMessage({token, ...value})
  try {
    if (type === 'archive') {
      const file = await decode(binary)
      send({type: 'done', value: await file.json()})
      return
    }
    initialized ??= decode(binary).then(body => body.arrayBuffer()).then(wasmBinary =>
      loadMujoco({wasmBinary, locateFile: () => 'mujoco.wasm'}))
    const M = await initialized
    send({type: 'done', value: evaluatePilot(M, params, send)})
  } catch (error) {
    send({type: 'error', message: String(error.message || error)})
  }
}
`

module.exports = function motor() {
  const pilot = read('playa.mjs')
  const binding = read('node_modules/@mujoco/mujoco/mujoco.js').replaceAll('import.meta.url', 'self.location.href')
  const worker = [replaceOnce(binding, 'export default loadMujoco;', ''), wrapPilot(pilot), handler].join('\n')
  // La carga inicial no requiere descomprimir ni crear un worker.
  const parts = [
    tag('motor-pilot', read('datos/playa.json'), 'application/json'),
    tag('motor-code', pilot),
    tag('motor-worker', worker),
    tag('motor-wasm', packed('node_modules/@mujoco/mujoco/mujoco.wasm')),
    tag('motor-license', 'MuJoCo WASM, Google DeepMind. Apache License 2.0. JS bindings adapted for classic worker loading. WASM unchanged.\n' + read('license-mj.txt'))
  ]
  for (const mode of ['azar', 'tarea']) for (const seed of [2017, 2018, 2019, 2020]) {
    if (mode === 'tarea' && seed === 2017) continue
    const name = mode + seed
    parts.push(tag('motor-' + name, packed('datos/' + name + '.json')))
  }
  return parts.join('\n')
}
