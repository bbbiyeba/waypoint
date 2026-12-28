import {estimate, term} from './model.js'

const money = value => value == null ? 'Unknown' : value.toLocaleString('en-US',{style:'currency',currency:'USD',maximumFractionDigits:0})
const complete = home => ['rent','utilities','fee','deposit','fare'].every(k=>Number.isFinite(home[k]))

export function scenario(getState) {
  const button = document.createElement('button')
  button.id = 'scenario'
  button.textContent = 'What if?'
  document.querySelector('.toolbar').insertBefore(button,document.querySelector('#add'))
  const panel = document.createElement('dialog')
  panel.className = 'cash'
  panel.setAttribute('aria-labelledby','scenario-title')
  panel.innerHTML = `
    <div class="row"><h2 id="scenario-title">What if?</h2><button>Close</button></div>
    <p>Try a change without saving. These are standard projections, independent of custom payment dates.</p>
    <label>Listing<select></select></label>
    <form style="display:grid;grid-template-columns:repeat(auto-fit,minmax(min(100%,170px),1fr));gap:12px;margin-top:12px">
      <label>Monthly rent ($)<input name="rent"></label>
      <label>Hours per week<input name="hours"></label>
      <label>Hourly pay ($)<input name="rate"></label>
      <label>Daily living ($)<input name="daily"></label>
      <label>Stipend ($)<input name="stipend"></label>
      <label>Stipend arrival<select name="timing"></select></label>
    </form>
    <button class="restore">Reset scenario</button>
    <div role="status"></div>`
  const find = selector => panel.querySelector(selector)
  find('button').onclick = () => panel.close()
  panel.onclose = () => panel.remove()
  const form = find('form')
  const listing = find('select')
  const result = find('[role=status]')
  for (const input of form.querySelectorAll('input')) {
    input.type = 'number'
    input.required = true
    input.min = 0
    input.max = input.name === 'hours' ? 168 : 9999999
    input.step = '.01'
  }
  for (const timing of planFields.timing[1]) form.elements.timing.add(new Option(timing))
  function update() {
    const {plan,homes} = getState()
    const home = homes[listing.value]
    if (!home || !form.checkValidity()) {
      result.textContent = home ? 'Enter valid amounts and 0–168 hours.' : 'Add a listing first.'
      return
    }
    const values = Object.fromEntries(new FormData(form))
    const forecast = simulate(plan,home,values)
    if (!forecast) {
      result.textContent = 'Missing expenses. Check monthly costs, deposit, fees and fare.'
      return
    }
    result.replaceChildren()
    for (const [key,label] of Object.entries({savings:'Savings',move:'Move-in cash',closing:'End cash',cost:'Total cost'})) {
      const row = document.createElement('p')
      const after = document.createElement('strong')
      const delta = forecast.after[key] - forecast.before?.[key]
      after.textContent = money(forecast.after[key])
      row.append(label+' · '+money(forecast.before?.[key])+' → ',after)
      if (Number.isFinite(delta)) row.append(' ('+(delta>0?'+':'')+money(delta)+')')
      if (forecast.after[key]<0) row.append(' · Shortfall')
      result.append(row)
    }
  }
  function reset() {
    const {homes,plan} = getState()
    const home = homes[listing.value]
    for (const input of form.elements) {
      input.disabled = !home
      input.value = input.name === 'rent' ? home?.rent ?? '' : plan[input.name]
    }
    update()
  }
  form.oninput = update
  form.onsubmit = event => event.preventDefault()
  listing.onchange = reset
  find('.restore').onclick = reset
  button.onclick = () => {
    listing.replaceChildren(...getState().homes.map((h,i)=>new Option(h.name,i)))
    document.body.append(panel)
    reset()
    panel.showModal()
  }
}

import {planFields} from './state.js'
export function simulate(plan,home,values) {
  const next = {...home,rent:Number(values.rent)}
  if (!complete(next) || values.rent === '') return null
  const changed = {...plan,timing:values.timing}
  for (const key of ['hours','rate','daily','stipend']) changed[key] = Number(values[key])
  return {before:complete(home)?estimate(plan,home):null,after:estimate(changed,next)}
}
