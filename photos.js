// Each saved home owns one local album. No filenames or original metadata persist.
export async function imageCanvas(file, edge = 1280) {
  if (!['image/jpeg','image/png','image/webp'].includes(file.type) || file.size > 10*1024*1024)
    throw Error('Choose a PNG, JPEG or WebP up to 10 MiB.')
  const bitmap = await createImageBitmap(file)
  try {
    if (bitmap.width * bitmap.height > 24000000) throw Error('Choose an image under 24 megapixels.')
    const scale = Math.min(1, edge / Math.max(bitmap.width,bitmap.height))
    const canvas = document.createElement('canvas')
    canvas.width = Math.max(1,Math.round(bitmap.width*scale))
    canvas.height = Math.max(1,Math.round(bitmap.height*scale))
    const ctx = canvas.getContext('2d')
    ctx.fillStyle = 'white'
    ctx.fillRect(0,0,canvas.width,canvas.height)
    ctx.drawImage(bitmap,0,0,canvas.width,canvas.height)
    return canvas
  } finally {
    bitmap.close()
  }
}

function album(id, change) {
  return new Promise((resolve,reject) => {
    const request = indexedDB.open('waypoint-photos',1)
    request.onupgradeneeded = () => request.result.createObjectStore('albums')
    request.onerror = () => reject(request.error)
    request.onsuccess = () => {
      const db = request.result
      const tx = db.transaction('albums',change?'readwrite':'readonly')
      db.close()
      const store = tx.objectStore('albums')
      const read = store.get(id)
      let photos
      read.onsuccess = () => {
        photos = read.result || []
        if (!change) return
        photos = change(photos)
        if (photos.length > 4) return tx.abort()
        if (photos.length) store.put(photos,id)
        else store.delete(id)
      }
      tx.oncomplete = () => resolve(photos)
      tx.onabort = () => reject(tx.error)
    }
  })
}

export async function forgetPhotos(homes) {
  const ids = homes.map(home=>home.album).filter(Boolean)
  try {
    for (const id of ids) await album(id,()=>[])
  } catch {
    alert('Some photos could not be deleted. Clear site data to remove them after exporting your plan.')
  }
}

const panel = document.querySelector('#photos')
const gallery = panel.querySelector('ol')
const picker = panel.querySelector('input')
const message = panel.querySelector('[role=status]')
let urls = []
let generation = 0
function clear() {
  urls.forEach(url=>URL.revokeObjectURL(url))
  urls = []
  gallery.replaceChildren()
  picker.value = ''
  message.textContent = ''
}
document.querySelector('dialog').addEventListener('close',()=>{
  generation++
  clear()
})

export function showPhotos(home, persistPlan) {
  const token = ++generation
  clear()
  panel.hidden = !home
  if (!home) return
  const current = () => token === generation && document.querySelector('dialog').open
  function paint(photos) {
    clear()
    picker.disabled = photos.length >= 4
    message.textContent = photos.length + ' of 4 photos'
    for (const [index,photo] of photos.entries()) {
      const item = document.createElement('li')
      const image = new Image()
      image.alt = home.name + ' photo ' + (index+1)
      image.src = URL.createObjectURL(photo.blob)
      urls.push(image.src)
      const button = document.createElement('button')
      button.type = 'button'
      button.textContent = 'Delete photo ' + (index+1)
      button.onclick = async () => {
        if (!confirm('Delete this local photo?')) return
        try {
          const next = await album(home.album,items=>items.filter(item=>item.id!==photo.id))
          if (current()) {
            paint(next)
            picker.focus()
          }
        } catch { if (current()) message.textContent = 'Could not delete photo. Try again.' }
      }
      item.append(image,button)
      gallery.append(item)
    }
  }
  picker.disabled = true
  if (home.album) {
    message.textContent = 'Loading photos…'
    album(home.album).then(items=>{ if (current()) paint(items) })
      .catch(()=>{ if (current()) message.textContent = 'Photos unavailable. Check browser storage permissions.' })
  } else paint([])
  picker.onchange = async () => {
    const [file] = picker.files
    if (!file) return
    picker.disabled = true
    message.textContent = 'Preparing photo…'
    try {
      const canvas = await imageCanvas(file)
      const blob = await new Promise(resolve=>canvas.toBlob(resolve,'image/jpeg',0.82))
      if (!blob || blob.size > 2*1024*1024) throw Error()
      if (!current()) return
      if (!home.album) {
        home.album = crypto.randomUUID()
        if (!persistPlan()) {
          delete home.album
          throw Error()
        }
      }
      const photo = {id:crypto.randomUUID(),blob}
      const items = await album(home.album,previous=>[...previous,photo])
      if (current()) {
        paint(items)
        const target = picker.disabled ? gallery.lastElementChild.lastElementChild : picker
        target.focus()
      }
    } catch {
      if (!current()) return
      picker.disabled = false
      picker.value = ''
      message.textContent = 'Photo not saved. Check image format, size and browser storage.'
    }
  }
}
