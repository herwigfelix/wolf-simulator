import { Body } from './wildlife/sculpt.js'
const models = new Map()
function batch(kinds) {
  return new Promise((resolve) => {
    if (typeof Worker === 'undefined') return resolve()
    let worker
    // A stalled module fetch must not leave the title screen locked.
    // The renderer can build any unfinished rigs on the main thread.
    const timer = setTimeout(done, 15000)
    function done() {
      clearTimeout(timer)
      worker?.terminate()
      resolve()
    }
    try {
      worker = new Worker(new URL('./sculpt.worker.js', import.meta.url), {
        type: 'module',
      })
      worker.onmessage = ({ data }) => {
        if (!data) return done()
        data.body.index = Array.from(data.body.index)
        models.set(
          data.kind + data.detail,
          Object.assign(Object.create(Body.prototype), data.body),
        )
      }
      worker.onerror = worker.onmessageerror = done
      worker.postMessage(kinds)
    } catch {
      done()
    }
  })
}

export const modelsReady = Promise.all([
  batch(['Wolf']),
  batch(['Bear', 'Human']),
  batch(['Stag', 'Hare']),
  batch(['Doe', 'Hunter']),
])
export function prepared(kind, detail) {
  const id = kind + detail
  const b = models.get(id)
  models.delete(id)
  return b
}
