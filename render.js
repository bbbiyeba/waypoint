import {term, estimate, commuteHours} from './model.js'

const $ = selector => document.querySelector(selector)
const currency = new Intl.NumberFormat('en-US', {style:'currency', currency:'USD', maximumFractionDigits:0})
const duration = new Intl.NumberFormat('en-US', {maximumFractionDigits:2})
const pageSize = 25
let page = 0
let lastView
const money = amount => amount == null ? 'Unknown' : currency.format(amount)
// Form saves replace the edited object. Other listings keep their identity.
let lastPlan
const projections = new WeakMap()
const cards = new WeakMap()

function income(plan, {net, gross, weekdays}) {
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
}

export function render({plan, homes}, edit, remove, revealIndex) {
  const totals = term(plan)
  const {net} = totals
  if (plan !== lastPlan) {
    income(plan, totals)
    lastPlan = plan
  }
  const sort = $('#sort').value
  const privateOnly = $('#filter').checked
  if (lastView?.sort !== sort || lastView.privateOnly !== privateOnly || lastView.homes !== homes) page = 0
  lastView = {sort, privateOnly, homes}
  const matches = homes.map((home,index)=>{
    const cached = projections.get(home)
    if (cached?.plan === plan && cached.index === index) return cached
    const complete = ['rent','utilities','fee','deposit','fare'].every(k=>Number.isFinite(home[k]))
    const row = {...home,index,plan,complete,...(complete ? estimate(plan,home) : {})}
    projections.set(home,row)
    return row
  })
    .filter(h=>!privateOnly || h.bath === 'Private')
    .sort((a,b)=>a[sort]==null ? Number(b[sort]!=null) : b[sort]==null ? -1 : (a[sort]-b[sort]) * (sort === 'move' ? -1 : 1))
  const list = $('#cards')
  const target = revealIndex == null ? -1 : matches.findIndex(row => row.index === revealIndex)
  if (target >= 0) page = Math.floor(target / pageSize)
  const count = matches.length
  page = Math.min(page, Math.max(0, Math.ceil(count / pageSize) - 1))
  const start = page * pageSize
  const rows = matches.slice(start, start + pageSize)
  $('#pages').hidden = count <= pageSize
  $('#range').textContent = (count ? start + 1 : 0) + '–' + (start + rows.length) + ' of ' + count
  $('#previous').disabled = page === 0
  $('#next').disabled = start + rows.length >= count
  function turn(delta) {
    page += delta
    render({plan, homes}, edit, remove)
    list.focus({preventScroll:true})
    list.scrollIntoView({block:'start'})
  }
  $('#previous').onclick = () => turn(-1)
  $('#next').onclick = () => turn(1)
  if (!rows.length) {
    list.textContent = 'No listings to show. Add a listing or clear the private bath filter.'
    return
  }
  if (!list.children.length) list.replaceChildren()
  const visible = new Set(rows.map(row => cards.get(row)))
  for (const child of [...list.children]) if (!visible.has(child)) child.remove()
  rows.forEach((h,position) => {
    let card = cards.get(h)
    if (!card) {
      card = buildCard(h, totals, plan, edit, remove)
      cards.set(h,card)
    }
    const details = card.querySelector('details')
    if (details) details.open = false
    if (list.children[position] !== card) list.insertBefore(card,list.children[position] || null)
  })
}

function buildCard(h, totals, plan, edit, remove) {
  const {net, weekdays} = totals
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
    <div class="actions"><button>Edit</button><button class="timeline">Cash flow</button><button>Remove</button></div>
    <details><summary>Cost breakdown</summary>
    </details>`
  const breakdown = card.querySelector('details')
  breakdown.ontoggle = () => {
    if (!breakdown.open) return
    const costs = document.createElement('p')
    costs.textContent = `Housing ${money(h.housing)} · Fees ${money(h.fee)} · Travel ${money(h.travel)} · Living ${money(h.living)}`
    breakdown.append(costs, `Due at move-in ${money(h.due)} including ${money(h.deposit)} refundable.`)
    breakdown.ontoggle = null
  }
  card.querySelector('h3').textContent = h.name
  const extra = [h.beds!=null && h.beds+' bedrooms',h.baths!=null && h.baths+' baths',h.amenities,h.availability].filter(Boolean)
  const subtitle = card.querySelector('.name span')
  subtitle.textContent = (h.rent==null?'Rent unknown':money(h.rent)+'/mo')+' · '+(!h.bath || h.bath==='Unknown'?'Bath unknown':h.bath+' bath')
  if (extra.length) {
    const info=document.createElement('span')
    info.textContent=extra.join(' · ')
    subtitle.after(info)
  }
  if ((h.rating && h.rating !== 'Unrated') || h.review) {
    const rating = document.createElement('span')
    const score = document.createElement('strong')
    score.textContent = h.rating && h.rating !== 'Unrated' ? 'My rating '+h.rating+'/5' : 'My notes'
    rating.append(score, h.review ? ' · '+h.review : '')
    rating.style.overflowWrap = 'anywhere'
    subtitle.parentElement.append(rating)
  }
  const route=card.querySelector('p')
  const mode=route.querySelector('b')
  mode.textContent=h.mode || 'Mode unknown'
  const timing=h.minutes==null?'Time unknown':h.minutes+(h.delay==null?' min · delay unknown':'–'+(h.minutes+h.delay)+' min')
  const notes=document.createElement('span')
  notes.textContent=(h.walk==null?'Walk unknown':h.walk+' min walk')+' · '+(h.transfers==null?'Transfers unknown':h.transfers+' transfer'+(h.transfers===1?'':'s'))
  route.replaceChildren(mode,' · '+timing,notes)
  const hours = commuteHours(weekdays,h.minutes)
  if (hours != null) {
    const estimate = document.createElement("span")
    estimate.textContent = duration.format(hours) + " h total (est.)"
    route.append(estimate)
  }
  if (!h.complete) {
    card.querySelectorAll('.value').forEach(el=>el.replaceChildren(el.querySelector('span'),'Unknown'))
    card.querySelector('details').replaceWith(Object.assign(document.createElement('small'),{textContent:'Add missing costs to compare'}))
  }
  const link = card.querySelector('a')
  if (/^https?:\/\//.test(h.url)) link.href = h.url
  else link.remove()
  card.querySelector('button').onclick = ()=>edit(h.index)
  card.querySelector('button:last-child').onclick = ()=>remove(h.index)
  card.querySelectorAll('button, summary').forEach(control => {
    control.setAttribute('aria-label', control.textContent + ' for ' + h.name)
  })
  card.dataset.index = h.index
  return card
}
