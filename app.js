import {openTimeline} from './cash-view.js'
import {showPhotos,forgetPhotos} from './photos.js'
import {demo, planFields, homeFields} from './state.js'
import {render as draw} from './render.js'
import {load, persist, readBackup, maxBackupBytes} from './storage.js'
import {listingURL, fromLink, fromDescription} from './import.js'

const $ = selector => document.querySelector(selector)
const reportStatus = message => { $('#status').textContent = message }
let state = load(demo, reportStatus)
import {setup} from './setup.js'
const refreshSetup = setup(() => state, (plan,profile,fresh) => {
  const next = {...state,plan,profile,homes:fresh ? [] : state.homes}
  if (!persist(next,reportStatus)) return false
  state = next
  applyPriority()
  render()
  return true
})
function applyPriority() {
  $('#sort').value = state.profile?.priority || 'cost'
  $('#filter').checked = false
}
applyPriority()
const render = index => {
  refreshSetup()
  draw(state, edit, remove, index)
}

$('#cards').addEventListener('click', event=>{
  const button=event.target.closest('.timeline')
  if (!button) return
  const home=state.homes[Number(button.closest('article').dataset.index)]
  openTimeline(state.plan,home,schedule=>{
    if (Object.keys(schedule).length) home.schedule=schedule
    else delete home.schedule
    return persist(state,reportStatus)
  })
})

import { matches } from './matches.js'
matches(() => state)

function remove(index) {
  if (!confirm('Remove this listing?')) return
  const actions = () => [...document.querySelectorAll('article .actions button:first-child')]
  const position = actions().findIndex(button => Number(button.closest('article').dataset.index) === index)
  const removed = state.homes.splice(index,1)
  if (save()) forgetPhotos(removed)
  const remaining = actions()
  const destination = remaining[position] || remaining.at(-1) || $('#add')
  destination.focus()
}

function edit(index) {
  const planning = index === undefined
  showPhotos(planning ? null : state.homes[index], () => persist(state,reportStatus))
  const data = planning ? state.plan : state.homes[index] || {}
  const fields = planning ? planFields : homeFields
  $('#title').textContent = planning ? 'Internship plan' : 'Housing details'
  $('#fields').replaceChildren()
  $('#hint').hidden = planning
  $('#importer').hidden = planning || !!state.homes[index]
  $('#pasteLink').setCustomValidity('')
  $('#pasteLink').value = $('#description').value = $('#notice').textContent = ''
  $('#proof').hidden = true
  lookupVersion++
  for (const [name,[label,type='number',max=9999999]] of Object.entries(fields)) {
    if (name === 'rating') {
      const heading = document.createElement('h3')
      heading.style.gridColumn = '1 / -1'
      heading.textContent = 'My rating · 1 (poor) to 5 (excellent)'
      $('#fields').append(heading)
    }
    const wrapper = document.createElement('label')
    wrapper.textContent = label
    const input = document.createElement(Array.isArray(type) ? 'select' : 'input')
    if (Array.isArray(type)) type.forEach(value => input.add(new Option(value,value)))
    else {
      input.type = type
      if (type === 'number') {
        input.min = 0
        input.max = max
        input.step = name === 'transfers' ? 1 : 0.01
      }
      if (type === 'text') input.pattern = '.*\\S.*'
      if (type === 'url') input.pattern = 'https?://.+'
    }
    input.name = name
    input.required = planning || name === 'name'
    input.value = data[name] ?? input.value
    if (!input.required && !input.options) input.placeholder='Unknown'
    if (name==='url' && !$('#importer').hidden) wrapper.hidden=true
    wrapper.append(input)
    $('#fields').append(wrapper)
  }
  // A single edit clears the previous cross-field errors. Nothing to debounce
  // on subsequent keystrokes until the next submit.
  const clearErrors = () => {
    for (const input of $('#fields').querySelectorAll('input')) input.setCustomValidity('')
  }
  $('#fields').oninput = null
  $('form').onsubmit = event => {
    event.preventDefault()
    const form = event.currentTarget
    const values = Object.fromEntries([...new FormData(form)].map(([k,v]) =>
      [k,v === '' ? null : form.elements[k].type === 'number' ? Number(v) : v.trim()]))
    if (planning && values.end < values.start) form.elements.end.setCustomValidity('Choose a later end date.')
    if (!planning && values.url) {
      try { listingURL(values.url) } catch { form.elements.url.setCustomValidity('Use a public HTTP(S) link without credentials.') }
    }
    if (!planning && values.minutes != null && values.walk > values.minutes) form.elements.walk.setCustomValidity('Walking cannot exceed the total.')
    if (!form.reportValidity()) {
      $('#fields').oninput = () => {
        clearErrors()
        $('#fields').oninput = null
      }
      return
    }
    if (!planning && data.schedule) values.schedule = data.schedule
    if (!planning && data.album) values.album = data.album
    if (planning) state.plan = values
    else state.homes[index] = values
    $('dialog').close()
    save(index)
    if (!planning) {
      const action = document.querySelector(`article[data-index="${index}"] button`)
      const destination = action || $('#filter')
      destination.focus()
      destination.scrollIntoView({block:'nearest'})
    }
  }
  $('dialog').showModal()
  $('dialog').scrollTop = 0
}

function save(index) {
  const saved = persist(state, reportStatus)
  render(index)
  return saved
}

$('#configure').onclick = ()=>edit()
$('#cancel').onclick = ()=>$('dialog').close()
$('#add').onclick = ()=>edit(state.homes.length)
$('#sort').onchange = $('#filter').onchange = () => render()
render()

import { scenario } from './scenario.js'
scenario(() => state)

let lookupVersion = 0
const field = name => $('form').elements.namedItem(name)
function suggestFields(fields,note) {
  const applied=[]
  for (const [key,value] of Object.entries(fields)) {
    const el=field(key)
    if (el.value && el.value!=='Unknown' && el.dataset.suggestion!==el.value) continue
    el.value=value
    el.dataset.suggestion=el.value
    el.dataset.origin=note.startsWith('Local text')?'description':'link'
    applied.push(homeFields[key][0])
  }
  $('#notice').textContent=note+' '+(applied.length?'Review '+applied.join(', ')+'.':'No new fields filled.')
}
async function readLink() {
  stopReading()
  const version=++lookupVersion
  const raw=$('#pasteLink').value.trim()
  $('#proof').hidden=true
  try {
    field('url').value=listingURL(raw).href
    $('#notice').textContent='Checking source…'
    const result=await fromLink(raw)
    if(version!==lookupVersion) return
    suggestFields(result.fields,result.note)
    if(result.source) {
      $('#proof').href=result.source
      $('#proof').hidden=false
    }
  } catch (e) {
    if(version===lookupVersion) $('#notice').textContent='Could not read this link. Check the URL or paste the listing description.'
  }
}
$('#lookup').onclick=readLink
$('#pasteLink').oninput=()=>{
  stopReading()
  lookupVersion++
  $('#proof').hidden=true
  $('#notice').textContent=''
  for (const el of $('#fields').querySelectorAll('[data-suggestion]')) {
    if (el.dataset.suggestion===el.value) el.value=el.name==='bath'?'Unknown':''
    delete el.dataset.suggestion
  }
  const raw=$('#pasteLink').value.trim()
  try { field('url').value=raw ? listingURL(raw).href : '' }
  catch { field('url').value='' }
  $('#pasteLink').setCustomValidity(raw&&!field('url').value?'Enter a public HTTP(S) URL or clear this field.':'')
}
$('#pasteLink').onpaste=()=>setTimeout(readLink,0)
$('#pasteLink').onkeydown=e=>{if(e.key==='Enter'){e.preventDefault();readLink()}}
$('#manual').onclick=()=>{stopReading();lookupVersion++;$('#pasteLink').value='';$('#pasteLink').setCustomValidity('');$('#importer').hidden=true;field('url').parentNode.hidden=false;field('name').focus()}
$('#description').oninput=()=>{
  lookupVersion++
  if (recognition && document.activeElement === $('#description')) { stopReading(); $('#notice').textContent = '' }
  for (const el of $('#fields').querySelectorAll('[data-origin="description"]')) {
    if (el.dataset.suggestion===el.value) el.value=el.name==='bath'?'Unknown':''
    delete el.dataset.suggestion
    delete el.dataset.origin
  }
}
$('#extract').onclick=()=>{
  stopReading()
  lookupVersion++
  suggestFields(fromDescription($('#description').value),'Local text suggestions only. Check against the original.')
}

$('#exportData').onclick = () => {
  const link = document.createElement('a')
  const backup = new Blob([JSON.stringify(state,(key,value)=>key==='album'?undefined:value)],{type:'application/json'})
  if (backup.size > maxBackupBytes) {
    alert('This export exceeds the 10 MiB restore limit. Keep the file and split the listings before restoring.')
  }
  link.href = URL.createObjectURL(backup)
  link.download = 'waypoint.json'
  link.click()
  setTimeout(() => URL.revokeObjectURL(link.href), 30000)
}
$('#importData').onclick = () => $('#backup').click()
$('#backup').onchange = async event => {
  const [file] = event.target.files
  event.target.value = ''
  if (!file) return
  let next
  try {
    next = await readBackup(file)
  } catch (error) {
    alert(error instanceof RangeError
      ? 'Backup exceeds the 10 MiB limit. Nothing changed.'
      : 'Invalid or unsupported Waypoint backup. Nothing changed.')
    return
  }
  if (!confirm('Replace this plan and shortlist and delete their local photos?')) return
  const previous = state.homes
  state = next
  applyPriority()
  if (save()) forgetPhotos(previous)
}

// Screenshot text is a suggestion only. Keep the file out of storage and backups.
import { compare } from './compare.js'
compare(() => state)

let recognition
const screenshot = $('#screenshot')
function stopReading() {
  recognition?.abort()
  recognition = null
  const restoreFocus = document.activeElement === $('#stopReading')
  screenshot.disabled = false
  $('#stopReading').hidden = true
  if (restoreFocus) screenshot.focus()
}
$('dialog').addEventListener('close',()=>{
  stopReading()
  $('#description').value = ''
  lookupVersion++
})
$('#stopReading').onclick = ()=>{
  stopReading()
  $('#notice').textContent = 'Recognition cancelled. Paste text or enter details manually.'
  screenshot.focus()
}
screenshot.onchange = async () => {
  const [file] = screenshot.files
  screenshot.value = ''
  if (!file) return
  if ($('#description').value.trim() && !confirm('Replace the description with recognized text?')) return
  const version = ++lookupVersion
  const controller = recognition = new AbortController()
  screenshot.disabled = true
  $('#stopReading').hidden = false
  $('#notice').textContent = 'Reading screenshot on this device…'
  $('#stopReading').focus()
  try {
    const {recognize} = await import('./ocr.js')
    const text = await recognize(file,controller.signal)
    if (controller.signal.aborted || version !== lookupVersion) return
    $('#description').value = text
    $('#description').dispatchEvent(new Event('input'))
    suggestFields(fromDescription(text),'Local text from screenshot. Unverified. Correct any errors before saving.')
    $('#description').focus()
  } catch {
    if (!controller.signal.aborted && version === lookupVersion)
      $('#notice').textContent = 'Could not read screenshot. Try a clear crop, paste text or enter manually.'
  } finally {
    if (recognition === controller) {
      stopReading()
      if (document.activeElement === document.body) screenshot.focus()
    }
  }
}

// Move existing buttons so each dialog retains its focus return target.
for (const [id, hint] of [
  ['matches','Rank by savings and travel time'],
  ['compare','View up to four homes together'],
  ['scenario','Test a budget without saving']
]) {
  const button = $('#'+id)
  const description = document.createElement('span')
  description.id = id+'-hint'
  description.textContent = hint
  button.setAttribute('aria-label',button.textContent)
  button.setAttribute('aria-describedby',description.id)
  button.append(description)
  $('#tools').append(button)
}
