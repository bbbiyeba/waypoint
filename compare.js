import {estimate, term} from './model.js'

const money = value => value == null ? 'Unknown' : value.toLocaleString('en-US',{style:'currency',currency:'USD',maximumFractionDigits:0})
const complete = home => ['rent','utilities','fee','deposit','fare'].every(k=>Number.isFinite(home[k]))

export function compare(getState) {
  const button = document.createElement('button')
  button.id = 'compare'
  button.textContent = 'Compare'
  document.querySelector('.toolbar').insertBefore(button,document.querySelector('#add'))
  const panel = document.createElement('dialog')
  panel.className = 'cash'
  panel.setAttribute('aria-labelledby','compare-title')
  panel.innerHTML = `
    <div class="row"><h2 id="compare-title">Compare</h2><button>Close</button></div>
    <p>Choose two to four listings. Best costs, times and balances are marked among known values. Scroll across for more columns.</p>
    <div class="slots" style="display:grid;grid-template-columns:repeat(auto-fit,minmax(min(100%,240px),1fr));gap:12px"></div>
    <p role="status"></p>
    <div tabindex="0" aria-label="Comparison columns" role="region" style="overflow:auto">
      <div role="table" aria-label="Side by side"></div>
    </div>`
  const find = selector => panel.querySelector(selector)
  find('button').onclick = () => panel.close()
  panel.onclose = () => panel.remove()
  const slots = find('.slots')
  const table = find('[role=table]')
  function draw() {
    const {plan,homes} = getState()
    const selected = [...slots.querySelectorAll('select')].map(s=>s.value).filter(Boolean)
    const status = find('[role=status]')
    table.replaceChildren()
    if (new Set(selected).size !== selected.length) {
      status.textContent = 'Choose different listings in each column.'
      return
    }
    if (selected.length < 2) {
      status.textContent = homes.length < 2 ? 'Add at least two listings to compare.' : 'Select at least two listings.'
      return
    }
    status.textContent = 'Standard estimates for '+selected.length+' listings. Custom payment dates are excluded.'
    const rows = selected.map(index=>column(plan,homes[index]))
    for (const [key,label,direction,unit] of metrics) {
      const line = document.createElement('div')
      line.setAttribute('role','row')
      line.style.cssText = 'min-width:'+(100+130*rows.length)+'px;display:grid;grid-template-columns:100px repeat('+rows.length+',minmax(130px,1fr));border-bottom:var(--rule);font-size:var(--small)'
      const values = rows.map(row=>row[key])
      const winner = best(values,direction)
      for (const [i,value] of [label,...values].entries()) {
        const cell = document.createElement('div')
        cell.setAttribute('role',i===0?'rowheader':key==='name'?'columnheader':'cell')
        cell.style.padding = '10px 6px'
        if (i===0) cell.style.cssText += ';position:sticky;left:0;background:var(--surface)'
        else cell.style.textAlign = 'right'
        cell.textContent = !i ? label : value == null || value === '' ? 'Unknown' :
          unit === '$' ? money(value) : value+(unit || '')
        if (i && winner != null && value === winner) {
          const tag = document.createElement('strong')
          tag.style.cssText = 'display:block;color:var(--accent)'
          tag.textContent = 'Best'
          cell.append(tag)
        }
        line.append(cell)
      }
      table.append(line)
    }
  }
  slots.onchange = draw
  button.onclick = () => {
    const {homes} = getState()
    slots.replaceChildren()
    for (let i=0;i<Math.min(4,homes.length);i++) {
      const label = document.createElement('label')
      label.textContent = 'Listing '+(i+1)
      const select = document.createElement('select')
      select.add(new Option('Choose listing',''))
      homes.forEach((h,index)=>select.add(new Option((index+1)+'. '+h.name,index)))
      if (i<2) select.value = String(i)
      label.append(select)
      slots.append(label)
    }
    document.body.append(panel)
    draw()
    panel.showModal()
  }
}

const metrics = [
  ['name','Listing'],['rent','Rent / mo',-1,'$'],['utilities','Other / mo',-1,'$'],
  ['deposit','Deposit',-1,'$'],['fee','Fees',-1,'$'],['move','Move-in cash',1,'$'],
  ['cost','Total cost',-1,'$'],['closing','End cash',1,'$'],['savings','Savings',1,'$'],
  ['mode','Travel'],['minutes','One way',-1,' min'],['delay','Delay',0,' min'],
  ['hours','Total travel',-1,' h'],['bath','Bath'],['amenities','Amenities'],['availability','Availability']
]
export function column(plan,home) {
  const hours = home.minutes == null ? null : +(term(plan).weekdays*home.minutes/30).toFixed(2)
  return {...home,hours,...(complete(home)?estimate(plan,home):{})}
}
export function best(values,direction) {
  const known = values.filter(Number.isFinite)
  if (!direction || new Set(known).size < 2) return null
  return direction > 0 ? Math.max(...known) : Math.min(...known)
}
