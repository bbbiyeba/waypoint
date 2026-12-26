const $ = selector => document.querySelector(selector)
const money = amount => amount.toLocaleString('en-US', {style:'currency', currency:'USD', maximumFractionDigits:0})
const key = 'waypoint-v1'
const demo = {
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
let state = demo
try { state = JSON.parse(localStorage.getItem(key)) || demo } catch { $('#status').textContent = 'Session only' }

const planFields = {
  start:['Start date','date'], end:['End date','date'], rate:['Hourly pay ($)'],
  hours:['Hours / week','number',168], percent:['Take-home (%)','number',100],
  stipend:['Net stipend ($)'], timing:['Stipend arrival',['Before move-in','First paycheck','After internship']],
  cash:['Starting cash ($)'], daily:['Living / day ($)']
}
const homeFields = {
  name:['Listing name','text'], url:['Link (optional)','url'], rent:['Rent / month ($)'],
  utilities:['Other monthly costs ($)'], fee:['One-time fees ($)'], deposit:['Refundable deposit ($)'],
  bath:['Bathroom',['Private','Shared']], mode:['Travel mode','text'],
  minutes:['One way (min)'], delay:['Possible delay (min)'], walk:['Walk included (min)'],
  transfers:['Transfers'], fare:['Round trip ($)']
}

function edit(index) {
  const planning = index === undefined
  const data = planning ? state.plan : state.homes[index] || {}
  const fields = planning ? planFields : homeFields
  $('#title').textContent = planning ? 'Internship plan' : 'Housing details'
  $('#fields').replaceChildren()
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
    input.required = name !== 'url'
    input.value = data[name] ?? input.value
    input.oninput = () => $('#fields').querySelectorAll('input').forEach(el => el.setCustomValidity(''))
    wrapper.append(input)
    $('#fields').append(wrapper)
  }
  $('form').onsubmit = event => {
    event.preventDefault()
    const form = event.currentTarget
    const values = Object.fromEntries([...new FormData(form)].map(([k,v]) =>
      [k,form.elements[k].type === 'number' ? Number(v) : v.trim()]))
    if (planning && values.end < values.start) form.elements.end.setCustomValidity('Choose a later end date.')
    if (!planning && values.walk > values.minutes) form.elements.walk.setCustomValidity('Walking cannot exceed the total.')
    if (!form.reportValidity()) return
    if (planning) state.plan = values
    else state.homes[index] = values
    $('dialog').close()
    save()
  }
  $('dialog').showModal()
}

function save() {
  try { localStorage.setItem(key,JSON.stringify(state)) }
  catch { $('#status').textContent = 'Changes could not be saved' }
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
  const rows = homes.map((home,index)=>({...home,index,...estimate(plan,home)}))
    .filter(h=>!$('#filter').checked || h.bath === 'Private')
    .sort((a,b)=>(a[sort]-b[sort]) * (sort === 'move' ? -1 : 1))
  $('#cards').textContent = rows.length ? '' : 'No matches. Add housing or clear the filter.'
  for (const h of rows) {
    const card = document.createElement('article')
    card.innerHTML = `
      <div class="name"><h3></h3><a target="_blank" rel="noreferrer">Listing ↗</a>
        <span>${money(h.rent)}/mo · ${h.bath === 'Private' ? 'Private' : 'Shared'} bath</span>
      </div>
      <p><b></b> · ${h.minutes}–${h.minutes+h.delay} min<span>${h.walk} min walk · ${h.transfers} transfer${h.transfers===1?'':'s'}</span></p>
      <div class="value"><span>Total cost</span>${money(h.cost)}</div>
      <div class="value ${h.move<0?'negative':''}"><span>Move-in cash left</span>${money(h.move)}</div>
      <div class="value"><span>End cash</span>${money(h.closing)}</div>
      <div class="value savings ${h.savings<0?'negative':''}"><span>Projected savings</span>${money(h.savings)}
        <div class="track" aria-hidden="true"><i style="width:${Math.max(0,100*h.savings/(net+plan.stipend||1))}%"></i></div>
      </div>
      <div class="actions"><button>Edit</button><button>Remove</button></div>
      <details><summary>Cost breakdown</summary>
      <p>Housing ${money(h.housing)} · Fees ${money(h.fee)} · Travel ${money(h.travel)} · Living ${money(h.living)}</p>
      Due at move-in ${money(h.due)} including ${money(h.deposit)} refundable.</details>`
    card.querySelector('h3').textContent = h.name
    card.querySelector('p b').textContent = h.mode
    const link = card.querySelector('a')
    if (/^https?:\/\//.test(h.url)) link.href = h.url
    else link.remove()
    card.querySelector('button').onclick = ()=>edit(h.index)
    card.querySelector('button:last-child').onclick = ()=>{
      if (confirm('Remove this listing?')) { homes.splice(h.index,1); save() }
    }
    $('#cards').append(card)
  }
}
$('#configure').onclick = ()=>edit()
$('#cancel').onclick = ()=>$('dialog').close()
$('#add').onclick = ()=>edit(state.homes.length)
$('#sort').onchange = $('#filter').onchange = render
render()

function changeDraft() {
  const draft = location.hash === '#folio' ? 'folio' : 'ledger'
  document.body.className = draft
  for (const link of document.querySelectorAll('nav a')) {
    if (link.hash === '#' + draft) link.setAttribute('aria-current','page')
    else link.removeAttribute('aria-current')
  }
}
window.addEventListener('hashchange', changeDraft)
changeDraft()
