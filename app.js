const $ = selector => document.querySelector(selector)
const money = amount => amount == null ? '—' : amount.toLocaleString('en-US', {style:'currency', currency:'USD', maximumFractionDigits:0})
const demo = {
  version:1,
  plan: {start:'2027-06-07', end:'2027-08-27', rate:25, hours:40, percent:78,
    stipend:1800, timing:'First paycheck', cash:2400, daily:24},
  homes: [
    {name:'Cedar House', rent:950, utilities:95, fee:85, deposit:550, bath:'Shared',
      mode:'Bus', minutes:42, delay:15, walk:9, transfers:1, fare:5},
    {name:'Juniper Lofts', rent:1450, utilities:80, fee:100, deposit:1100, bath:'Private',
      mode:'Walk', minutes:13, delay:4, walk:13, transfers:0, fare:0},
    {name:'Parkside Flats', rent:1120, utilities:70, fee:60, deposit:700, bath:'Private',
      mode:'Rail', minutes:26, delay:8, walk:6, transfers:0, fare:6}
  ]
}
const planFields = {
  start:['Start date','date'], end:['End date','date'], rate:['Hourly pay ($)'],
  hours:['Hours / week','number',168], percent:['Take-home (%)','number',100],
  stipend:['Net stipend ($)'], timing:['Stipend arrival',['Before move-in','First paycheck','After internship']],
  cash:['Starting cash ($)'], daily:['Living / day ($)']
}
const homeFields = {
  name:['Listing name','text'], url:['Link (optional)','url'], rent:['Rent / month ($)'],
  utilities:['Other monthly costs ($)'], fee:['One-time fees ($)'], deposit:['Refundable deposit ($)'],
  bath:['Bathroom',['Unknown','Private','Shared']], mode:['Travel mode','text'],
  minutes:['One way (min)'], delay:['Possible delay (min)'], walk:['Walk included (min)'],
  transfers:['Transfers'], fare:['Round trip ($)'],
  beds:['Bedrooms','number',100], baths:['Bathrooms','number',100],
  amenities:['Amenities','text'], availability:['Availability (as listed)','text']
}

let state = load(demo)

function edit(index) {
  const planning = index === undefined
  const data = planning ? state.plan : state.homes[index] || {}
  const fields = planning ? planFields : homeFields
  $('#title').textContent = planning ? 'Internship plan' : 'Housing details'
  $('#fields').replaceChildren()
  $('#hint').hidden = planning
  $('#importer').hidden = planning || !!state.homes[index]
  $('#pasteLink').setCustomValidity('')
  $('#pasteLink').value = $('#description').value = $('#notice').textContent = ''
  $('#proof').hidden = true
  $('#manual').hidden = false
  lookupVersion++
  for (const [name,[label,type='number',max=9999999]] of Object.entries(fields)) {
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
    input.oninput = () => $('#fields').querySelectorAll('input').forEach(el => el.setCustomValidity(''))
    if (name==='url' && !$('#importer').hidden) wrapper.hidden=true
    wrapper.append(input)
    $('#fields').append(wrapper)
  }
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
    if (!form.reportValidity()) return
    if (planning) state.plan = values
    else state.homes[index] = values
    $('dialog').close()
    save()
  }
  $('dialog').showModal()
  $('dialog').scrollTop = 0
}

function save() {
  persist(state)
  render()
}

function render() {
  const {plan, homes} = state
  const {net, gross, weekdays} = term(plan)
  const date = value => new Date(value).toLocaleDateString('en-US',{month:'short', day:'numeric',year:'numeric',timeZone:'UTC'})
  $('#headline').textContent = date(plan.start) + ' – ' + date(plan.end)
  const metrics = [
    ['Workdays', weekdays], ['Gross pay', money(gross)], ['Take-home', money(net)],
    ['Stipend · ' + plan.timing.toLowerCase(), money(plan.stipend)],
    ['Total income', money(net + plan.stipend)]
  ]
  $('#income').replaceChildren(...metrics.map(([label,value]) => {
    const item = document.createElement('div')
    const number = document.createElement('strong')
    number.textContent = value
    item.append(label, number)
    return item
  }))
  const sort = $('#sort').value
  const rows = homes.map((home,index)=>{
    const complete = ['rent','utilities','fee','deposit','fare'].every(k=>Number.isFinite(home[k]))
    return {...home,index,complete,...(complete ? estimate(plan,home) : {})}
  })
    .filter(h=>!$('#filter').checked || h.bath === 'Private')
    .sort((a,b)=>a[sort]==null ? Number(b[sort]!=null) : b[sort]==null ? -1 : (a[sort]-b[sort]) * (sort === 'move' ? -1 : 1))
  $('#cards').textContent = rows.length ? '' : 'No listings to show. Add a listing or clear the private bath filter.'
  for (const h of rows) {
    const card = document.createElement('article')
    card.innerHTML = `
      <div class="name"><h3></h3><a target="_blank" rel="noreferrer">Listing ↗</a>
        <span></span>
      </div>
      <p class="route"><b></b></p>
      <div class="value"><span>Total cost</span>${money(h.cost)}</div>
      <div class="value move ${h.move<0?'negative':''}"><span>Move-in cash left</span>${money(h.move)}${h.move<0?'<em>Shortfall</em>':''}</div>
      <div class="value ${h.closing<0?'negative':''}"><span>End cash</span>${money(h.closing)}${h.closing<0?'<em>Shortfall</em>':''}</div>
      <div class="value savings ${h.savings<0?'negative':''}"><span>Projected savings</span>${money(h.savings)}${h.savings<0?'<em>Loss</em>':''}
        <div class="track" aria-hidden="true"><i style="width:${Math.max(0,100*h.savings/(net+plan.stipend||1))}%"></i></div>
      </div>
      <div class="actions"><button>Edit</button><button>Remove</button></div>
      <details><summary>Cost breakdown</summary>
      <p>Housing ${money(h.housing)} · Fees ${money(h.fee)} · Travel ${money(h.travel)} · Living ${money(h.living)}</p>
      Due at move-in ${money(h.due)} including ${money(h.deposit)} refundable.</details>`
    card.querySelector('h3').textContent = h.name
    const extra = [h.beds!=null && h.beds+' bedrooms',h.baths!=null && h.baths+' baths',h.amenities,h.availability].filter(Boolean)
    const subtitle = card.querySelector('.name span')
    subtitle.textContent = (h.rent==null?'Rent unknown':money(h.rent)+'/mo')+' · '+(!h.bath || h.bath==='Unknown'?'Bath unknown':h.bath+' bath')
    if (extra.length) {
      const info=document.createElement('span')
      info.textContent=extra.join(' · ')
      subtitle.after(info)
    }
    const route=card.querySelector('p')
    const mode=route.querySelector('b')
    mode.textContent=h.mode || 'Mode unknown'
    const timing=h.minutes==null?'Time unknown':h.minutes+(h.delay==null?' min · delay unknown':'–'+(h.minutes+h.delay)+' min')
    const notes=document.createElement('span')
    notes.textContent=(h.walk==null?'Walk unknown':h.walk+' min walk')+' · '+(h.transfers==null?'Transfers unknown':h.transfers+' transfer'+(h.transfers===1?'':'s'))
    route.replaceChildren(mode,' · '+timing,notes)
    if (!h.complete) {
      card.querySelectorAll('.value').forEach(el=>el.replaceChildren(el.querySelector('span'),'—'))
      card.querySelector('details').replaceWith(Object.assign(document.createElement('small'),{textContent:'Add missing costs to compare'}))
    }
    const link = card.querySelector('a')
    if (/^https?:\/\//.test(h.url)) link.href = h.url
    else link.remove()
    card.querySelector('button').onclick = ()=>edit(h.index)
    card.querySelector('button:last-child').onclick = ()=>{
      if (confirm('Remove this listing?')) { homes.splice(h.index,1); save() }
    }
    card.querySelectorAll('button, summary').forEach(control => {
      control.setAttribute('aria-label', control.textContent + ' for ' + h.name)
    })
    $('#cards').append(card)
  }
}
$('#configure').onclick = ()=>edit()
$('#cancel').onclick = ()=>$('dialog').close()
$('#add').onclick = ()=>edit(state.homes.length)
$('#sort').onchange = $('#filter').onchange = render
render()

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
$('#manual').onclick=()=>{lookupVersion++;$('#pasteLink').value='';$('#pasteLink').setCustomValidity('');$('#importer').hidden=true;field('url').parentNode.hidden=false;field('name').focus()}
$('#description').oninput=()=>{
  for (const el of $('#fields').querySelectorAll('[data-origin="description"]')) {
    if (el.dataset.suggestion===el.value) el.value=el.name==='bath'?'Unknown':''
    delete el.dataset.suggestion
    delete el.dataset.origin
  }
}
$('#extract').onclick=()=>{
  lookupVersion++
  suggestFields(fromDescription($('#description').value),'Local text suggestions only. Check against the original.')
}

$('#exportData').onclick = () => {
  const link = document.createElement('a')
  link.href = URL.createObjectURL(new Blob([JSON.stringify(state,null,2)],{type:'application/json'}))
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
    next = decode(await file.text())
  } catch {
    alert('Invalid or unsupported Waypoint backup. Nothing changed.')
    return
  }
  if (!confirm('Replace this plan and shortlist with the backup?')) return
  state = next
  save()
}
