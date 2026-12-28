import {imageCanvas} from './photos.js'

// Pinned Tesseract.js 6.0.1 browser worker protocol. A dedicated, short-lived
// worker lets us cancel initialization as well as recognition. Never use CDN defaults.
export async function recognize(file, signal) {
  const canvas = await imageCanvas(file,2200)
  const png = await new Promise(resolve=>canvas.toBlob(resolve))
  const image = new Uint8Array(await png.arrayBuffer())
  signal.throwIfAborted()
  const worker = new Worker(new URL('./worker.min.js',import.meta.url))
  const timeout = AbortSignal.timeout(45000)
  let jobId = 0
  function run(action, payload) {
    signal.throwIfAborted()
    timeout.throwIfAborted()
    return new Promise((resolve,reject)=>{
      const cancel = () => reject(Error('Recognition interrupted'))
      signal.onabort = timeout.onabort = worker.onerror = worker.onmessageerror = cancel
      worker.onmessage = ({data:result}) => {
        if (result.jobId !== jobId) return
        if (result.status === 'reject') cancel()
        if (result.status === 'resolve') resolve(result.data)
      }
      worker.postMessage({workerId:'listing',jobId:++jobId,action,payload})
    })
  }
  try {
    const corePath = new URL('./tesseract-core-lstm.wasm.js',import.meta.url).href
    const langPath = new URL('.',import.meta.url).href
    await run('load',{options:{corePath,lstmOnly:true,logging:false}})
    await run('loadLanguage',{langs:['eng'],options:{langPath,lstmOnly:true,cacheMethod:'none',gzip:false}})
    await run('initialize',{langs:['eng'],oem:1,config:{}})
    const result = await run('recognize',{image,options:{},output:{text:true}})
    const text = result.text.trim()
    if (!text || text.length > 12000) throw Error('Try a smaller crop')
    return text
  } finally {
    worker.terminate()
    signal.onabort = timeout.onabort = null
  }
}
