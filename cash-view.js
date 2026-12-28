import {categories,project} from './timeline.js'

const currency = new Intl.NumberFormat('en-US',{style:'currency',currency:'USD'})
const money = n => n==null?'Unknown':currency.format(n/100)
const dateFormat = new Intl.DateTimeFormat('en-US',{month:'short',day:'numeric',year:'numeric',timeZone:'UTC'})
const when = date => dateFormat.format(new Date(date))

export function openTimeline(plan,home,onSave) {
  const dialog=document.createElement('dialog')
  dialog.className='cash'
  dialog.setAttribute('aria-labelledby','cash-title')
  dialog.innerHTML=`
    <div class="row"><h2 id="cash-title">Cash flow</h2><button id="done">Close</button></div>
    <h3></h3><p id="period"></p>
    <div id="warning" role="status"></div>
    <details><summary>How dates and balances work</summary>
    <p>Starting cash precedes every payment. Move-in is the internship start. Housing is due every 30 days, with a prorated final period. Fees and deposit fall on move-in. The deposit stays held.</p>
    <p>Pay is estimated every 14 days including weekends, with a final payment on the last day. An early stipend arrives the day before move-in. A first-paycheck stipend tracks the earliest pay date. A later stipend stays undated until entered.</p>
    <p>Living costs apply daily and travel on weekdays. Bills clear before income on the same day. Balances use cents. The comparison cards keep their original timing assumptions.</p></details>
    <details id="editor"><summary>Edit payment dates and amounts</summary>
    <p>Changes apply to this listing only. Replace estimates with your own dates and amounts. Leave a date blank if unknown. Split a payment by adding rows that sum to the plan total.</p>
    <form><label>Payment type<select id="kind"></select></label>
    <p id="target"></p><div id="entries"></div>
    <div class="row"><button type="button" id="more">Add payment</button><button type="button" id="reset">Use estimates</button></div>
    <p id="remainder" role="status"></p>
    <button id="apply">Save schedule</button></form></details>
    <h3>Running balance</h3><p id="opening"></p><div id="ledger"></div>`
  const get=selector=>dialog.querySelector(selector)
  const kind=get('#kind'), entries=get('#entries'), form=get('form')
  const schedule=structuredClone(home.schedule || {})
  let current
  try { current=project(plan,home,schedule) }
  catch(error) { alert(error.message);return }
  get('h3').textContent=home.name
  get('#period').textContent=when(plan.start)+' – '+when(plan.end)
  get('#opening').textContent='Starting cash '+money(Math.round(plan.cash*100))
  get('#done').onclick=()=>dialog.close()
  dialog.onclose=()=>dialog.remove()
  for (const [key,label] of Object.entries(categories)) kind.add(new Option(label,key))

  function draw() {
    const {partial,issues,undated,mismatches,firstGap,beforeStipend,low,lowDate,endCash,events}=current
    const lines=[]
    if (partial) lines.push('Partial projection · only dated amounts shown. End balance unknown.')
    if (issues.length) lines.push(issues.join(' · ')+'. Edit the listing to fill gaps.')
    for (const key of mismatches) lines.push(categories[key]+': saved payments no longer match the plan. Review or reset this schedule.')
    for (const e of undated) lines.push(e.label+' '+money(e.amount)+' · '+(e.source==='After internship'?'after internship, date unknown':'date unknown'))
    if (firstGap) lines.push('Shortfall'+(beforeStipend?' before stipend':'')+' on '+when(firstGap.date)+': '+money(firstGap.balance)+'.')
    lines.push('Lowest dated balance '+money(low)+(lowDate?' on '+when(lowDate):' at opening')+' · Internship end '+money(endCash))
    get('#warning').replaceChildren(...lines.map(line=>Object.assign(document.createElement('p'),{textContent:line})))
    const ledger=get('#ledger')
    ledger.replaceChildren()
    for (const e of events) {
      const row=document.createElement('div')
      row.innerHTML='<span><b></b><small></small></span><span></span><strong></strong>'
      row.querySelector('b').textContent=e.label
      row.querySelector('small').textContent=when(e.date)+' · '+e.source
      row.children[1].textContent=(e.amount>0?'+':'')+money(e.amount)
      row.lastChild.textContent=(e.balance<0?'Shortfall ':'Balance ')+money(e.balance)
      ledger.append(row)
    }
  }

  function read() {
    return [...entries.children].map(row=>({
      date:row.children[0].value,amount:Math.round(row.children[1].valueAsNumber*100)
    }))
  }
  function check() {
    const total=current.totals[kind.value]
    const delta=total-read().reduce((sum,row)=>sum+row.amount,0)
    get('#remainder').textContent=total==null?'Enter the missing cost on the listing first.':
      !Number.isFinite(delta)?'Enter each amount.':delta===0?'Matches the plan total.':
      money(Math.abs(delta))+(delta>0?' left to schedule.':' over the plan total.')
    get('#apply').disabled=total==null || delta!==0 || !entries.children.length
    get('#more').disabled=total==null || entries.children.length>=120
  }
  function add({date='',amount=null}={}) {
    const row=document.createElement('div')
    row.innerHTML='<input type="date" min="0001-01-01" max="9999-12-31" aria-label="Payment date"><input type="number" required min="0" step="0.01" aria-label="Amount in dollars" placeholder="USD"><button type="button">Remove</button>'
    row.firstChild.value=date
    if (amount!=null) row.children[1].value=(amount/100).toFixed(2)
    row.lastChild.onclick=()=>{row.remove();check();get('#more').focus()}
    entries.append(row)
    return row
  }
  function load() {
    const key=kind.value
    get('#target').textContent=(schedule[key]?'Entered':'Estimated')+' · Plan total '+money(current.totals[key])
    entries.replaceChildren()
    for (const row of schedule[key] || current.rows[key]) add(row)
    check()
  }
  function commit() {
    current=project(plan,home,schedule)
    const saved=onSave(structuredClone(schedule))
    draw()
    if (!saved) get('#warning').prepend('Session only. Export your plan before leaving.')
    load()
    get('#editor').open=false
    get('#editor summary').focus()
    dialog.scrollTop=0
  }
  kind.onchange=load
  entries.oninput=check
  get('#more').onclick=()=>{add().firstChild.focus();check()}
  get('#reset').onclick=()=>{delete schedule[kind.value];commit()}
  form.onsubmit=event=>{
    event.preventDefault()
    check()
    if (get('#apply').disabled) return
    schedule[kind.value]=read()
    commit()
  }
  draw()
  load()
  document.body.append(dialog)
  dialog.showModal()
}
