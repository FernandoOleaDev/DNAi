// Adaptador del piloto de la orilla. El HTML contiene recursos locales y toda
// la simulación se evalúa en workers clásicos, compatibles incluso con file://.
function text(id) {
  const script = document.getElementById('motor-' + id)
  if (!script) throw new Error('No se encontró el recurso local ' + id)
  return script.textContent
}

let pilot
export function inicial() {
  pilot ??= { ...JSON.parse(text('pilot')), neutral: false }
  return pilot
}

let workerSource
function createWorker(onData, onError) {
  workerSource ??= new Blob([text('worker')], {type: 'text/javascript'})
  const url = URL.createObjectURL(workerSource)
  let worker
  try {
    worker = new Worker(url)
  } catch (error) {
    URL.revokeObjectURL(url)
    throw error
  }
  let alive = true
  const stop = () => {
    if (!alive) return
    alive = false
    worker.terminate()
    URL.revokeObjectURL(url)
  }
  worker.onmessage = event => {
    if (alive) onData(event.data)
  }
  worker.onerror = event => {
    if (alive) onError(new Error(event.message || 'No se pudo iniciar el motor de física'))
  }
  worker.onmessageerror = () => {
    if (alive) onError(new Error('No se pudo leer el resultado del ensayo'))
  }
  return {stop, post: message => worker.postMessage(message)}
}

// Cada petición conserva su identificador. Se reutiliza un único motor para
// inspeccionar rápidamente varios individuos sin interrumpir una simulación.
let inspector, nextToken = 0, engineSent = false
const pending = new Map()
const recent = new Map()
function closeInspector(error) {
  inspector?.stop()
  inspector = undefined
  engineSent = false
  for (const {reject} of pending.values()) reject(error)
  pending.clear()
}
function answer(message) {
  const request = pending.get(message.token)
  if (!request) return
  pending.delete(message.token)
  if (message.type === 'error') {
    const error = new Error(message.message)
    request.reject(error)
    if (!pending.size) closeInspector(error)
  } else {
    request.resolve(message.value)
  }
}
function inspect(type, params, payload) {
  return new Promise((resolve, reject) => {
    inspector ??= createWorker(answer, closeInspector)
    const token = ++nextToken
    pending.set(token, {resolve, reject})
    try {
      const binary = type === 'archive' ? payload : engineSent ? undefined : text('wasm')
      inspector.post({token, type, params, binary})
      if (type !== 'archive') engineSent = true
    } catch (error) {
      closeInspector(error)
    }
  })
}

const archives = new Map()
export async function cargar(seed, neutral = false) {
  seed = Number(seed)
  if (![2017, 2018, 2019, 2020].includes(seed)) throw new RangeError('Semilla no archivada')
  if (!neutral && seed === 2017) return inicial()
  const key = (neutral ? 'azar' : 'tarea') + seed
  if (archives.has(key)) return archives.get(key)
  const task = inspect('archive', {}, text(key))
    .then(data => ({...data, neutral: !!neutral}))
    .catch(error => {
      archives.delete(key)
      throw error
    })
  archives.set(key, task)
  return task
}

export async function reproducir(data, gen, id) {
  gen = Number(gen)
  id = Number(id)
  const best = data.records[gen]
  if (best?.id === id && best.frames?.length) return best
  // El índice de clasificación no equivale al ID de nacimiento.
  const individual = data.history[gen]?.find(item => item.id === id)
  if (!individual) throw new RangeError('El individuo no existe en esa generación')
  const gene = individual.g
  const key = JSON.stringify(gene)
  let result = recent.get(key)
  if (!result) {
    result = inspect('replay', {gene}).catch(error => {
      if (recent.get(key) === result) recent.delete(key)
      throw error
    })
  }
  recent.delete(key)
  recent.set(key, result)
  if (recent.size > 64) recent.delete(recent.keys().next().value)
  return {...await result, gen, id, parent: individual.parent}
}

function settings({seed, neutral, pilotSize, generations}) {
  seed = Number(seed)
  pilotSize = Number(pilotSize)
  generations = Number(generations)
  if (!Number.isInteger(seed) || seed < 0 || seed > 4294967295) throw new RangeError('Semilla fuera del intervalo admitido')
  if (!Number.isInteger(pilotSize) || pilotSize < 6) throw new RangeError('La población necesita seis individuos como mínimo')
  if (!Number.isInteger(generations) || generations < 1) throw new RangeError('Se necesita al menos una generación')
  return {seed, neutral: !!neutral, pilotSize, generations}
}

export function simular(params, onGeneration, onFinish, onError) {
  let job, cancelled = false
  function cancel() {
    cancelled = true
    job?.stop()
  }
  function fail(error) {
    if (cancelled) return
    cancel()
    onError?.(error)
  }
  // Entregar cancelar antes de que pueda llegar la primera notificación.
  queueMicrotask(() => {
    if (cancelled) return
    try {
      const options = settings(params)
      const {seed, neutral} = options
      let snapshot = {seed, neutral, history: [], records: []}
      job = createWorker(message => {
        if (cancelled) return
        if (message.type === 'error') return fail(new Error(message.message))
        if (message.type === 'done') {
          cancel()
          onFinish?.({...snapshot, ...message.value})
          return
        }
        const {batch, record, names, food, foodR, slope, version} = message
        // Publicamos una instantánea estable. Evita que una vista pausada
        // cambie de generación al completarse el lote siguiente.
        snapshot = {
          seed, neutral, names, food, foodR, slope, version,
          history: [...snapshot.history, batch],
          records: [...snapshot.records, record]
        }
        onGeneration?.(snapshot)
      }, fail)
      job.post({token: 0, type: 'simulation', binary: text('wasm'), params: options})
    } catch (error) {
      fail(error)
    }
  })
  return cancel
}

export function codigo(data) {
  const options = settings({
    seed: data.seed, neutral: data.neutral,
    pilotSize: data.history[0].length, generations: data.history.length
  })
  return text('code')
    .replace('seed=2017', 'seed=' + options.seed)
    .replace('const neutral=false', 'const neutral=' + options.neutral)
    .replace('pilotSize=24,generations=18', 'pilotSize=' + options.pilotSize + ',generations=' + options.generations)
}
