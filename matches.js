import {estimate, term} from './model.js'

const money = value => value == null ? 'Unknown' : value.toLocaleString('en-US',{style:'currency',currency:'USD',maximumFractionDigits:0})
const complete = home => ['rent','utilities','fee','deposit','fare'].every(k=>Number.isFinite(home[k]))

export function matches(getState) {
  const button = document.createElement('button')
  button.id = 'matches'
  button.textContent = 'Find my fit'
  document.querySelector('.toolbar').insertBefore(button,document.querySelector('#add'))
  const panel = document.createElement('dialog')
  panel.className = 'cash'
  panel.setAttribute('aria-labelledby','matches-title')
  panel.innerHTML = `
    <div class="row"><h2 id="matches-title">Find my fit</h2><button>Close</button></div>
    <p>Rank the full shortlist by savings minus what your commute time is worth to you. This adjustment never changes your budget.</p>
    <form style="display:grid;grid-template-columns:repeat(auto-fit,minmax(min(100%,180px),1fr));gap:12px">
      <label>Commute hour value ($)<input type="number" name="value" required min="0" max="9999" step=".01" value="10"></label>
      <label>Max monthly rent ($)<input type="number" name="rent" min="0" step=".01"></label>
      <label>Max one-way minutes<input type="number" name="minutes" min="0" step="any"></label>
      <label>Min savings ($)<input type="number" name="savings" step=".01"></label>
      <label>Min move-in cash ($)<input type="number" name="move" step=".01" value="0"></label>
      <label>Bathroom<select name="bath"><option>Any</option><option>Private</option></select></label>
      <button>Rank listings</button><button type="reset">Reset</button>
    </form>
    <p role="status"></p><ol></ol>`
  const find = selector => panel.querySelector(selector)
  find('button').onclick = () => panel.close()
  panel.onclose = () => panel.remove()
  const form = find('form')
  function update() {
    const {homes,plan} = getState()
    const list = find('ol')
    list.replaceChildren()
    const status = find('p[role]')
    if (!form.checkValidity()) {
      status.textContent = 'Check your limits and enter a nonnegative value for time.'
      return
    }
    const {ranked,unknown} = rank(plan, homes, Object.fromEntries(new FormData(form)))
    status.textContent = (ranked.length ? ranked.length+' matches' : 'No matches. Try relaxing a limit.') +
      ' · '+unknown+' missing costs or commute time. Top 10 shown. Uses standard move-in estimates.'
    for (const row of ranked.slice(0,10)) {
      const item = document.createElement('li')
      const name = document.createElement('strong')
      name.textContent = row.name+' · '+money(row.score)+' adjusted'
      const detail = document.createElement('p')
      detail.textContent = money(row.savings)+' savings − '+money(row.timeCost)+' for '+row.hours.toFixed(1)+' h commuting · '+money(row.move)+' at move-in'
      item.append(name,detail)
      list.append(item)
    }
  }
  form.oninput = update
  form.onsubmit = event => { event.preventDefault(); update() }
  find("button[type=reset]").onclick = event => { event.preventDefault(); form.reset(); update() }
  button.onclick = () => {
    document.body.append(panel)
    update()
    panel.showModal()
  }
}

export function rank(plan, homes, limits) {
  const ranked = []
  let unknown = 0
  const {weekdays} = term(plan)
  for (const home of homes) {
    if (!complete(home) || home.minutes == null) { unknown++; continue }
    const {move,savings} = estimate(plan,home)
    if ((limits.rent && home.rent > Number(limits.rent)) ||
        (limits.minutes && home.minutes > Number(limits.minutes)) ||
        (limits.savings && savings < Number(limits.savings)) ||
        (limits.move && move < Number(limits.move)) ||
        (limits.bath === 'Private' && home.bath !== 'Private')) continue
    const hours = weekdays * 2 * home.minutes / 60
    const timeCost = hours * Number(limits.value)
    ranked.push({name:home.name,move,savings,hours,timeCost,score:savings-timeCost})
  }
  ranked.sort((a,b)=>b.score-a.score || b.savings-a.savings)
  return {ranked,unknown}
}
