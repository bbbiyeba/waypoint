import {planFields} from './state.js'

// No draft is written to storage. Re-check the original record on submit in
// case a different tab saved a plan while the wizard was open.
export function setup(getState, commit) {
  const bar = document.createElement('aside')
  bar.className = 'welcome row'
  bar.innerHTML = `<div><strong></strong><p></p></div><div class="actions">
    <button id="explore">Explore demo</button><button id="startPlan">Set up my plan</button></div>`
  document.querySelector('.overview').before(bar)
  const start = bar.querySelector('#startPlan')
  const explore = bar.querySelector('#explore')
  let exploring = false
  explore.onclick = () => { exploring = true; refresh(); start.focus() }
  const read = () => localStorage.getItem('waypoint-v1')
  function refresh() {
    const {profile,homes} = getState()
    let fresh
    try { fresh = read() === null } catch { fresh = false }
    bar.hidden = !fresh && !profile
    explore.hidden = !fresh || exploring
    start.textContent = profile ? 'Update setup' : 'Set up my plan'
    bar.querySelector('strong').textContent = profile ? profile.city || 'Your plan' : exploring ? 'Exploring the demo' : 'Planning your move?'
    bar.querySelector('p').textContent = profile
      ? homes.length ? 'Your plan and shortlist are saved in this browser.' : 'Add your first listing to compare costs.'
      : 'The numbers below are fictional. Start with your own budget or try the demo.'
  }
  start.onclick = () => {
    let original
    try { original = read() } catch { return }
    const {profile,plan} = getState()
    const fresh = original === null
    const dialog = document.createElement('dialog')
    dialog.className = 'cash setup'
    dialog.setAttribute('aria-labelledby','setupTitle')
    dialog.innerHTML = `<div class="row"><small></small><button>Cancel</button></div>
      <h2 tabindex="-1" id="setupTitle"></h2><p></p>
      <form><div class="row"><button type="button">Back</button><button>Continue</button></div></form>
      <p role="alert"></p>`
    const form = dialog.querySelector('form')
    const [cancel,back,next] = dialog.querySelectorAll('button')
    const title = dialog.querySelector('h2')
    const steps = [
      ['Your internship','City is optional and stays in your plan.',['city','start','end']],
      ['Your paycheck','Use estimated take-home pay after taxes and deductions.',['rate','hours','percent']],
      ['Your budget','Enter zero if you have no stipend. Daily living excludes housing and commuting.',['stipend','timing','cash','daily']],
      ['Your housing priority',fresh ? 'Create a new plan with an empty shortlist. The fictional examples will go away.' : 'Update your plan and keep every saved listing.',['priority']]
    ]
    const priority = document.querySelector('#sort').cloneNode(true)
    priority.removeAttribute('id')
    priority.removeAttribute('aria-label')
    const groups = steps.map(([, ,keys]) => {
      const group = document.createElement('div')
      for (const key of keys) {
        const [name,type='number',max=9999999] = planFields[key] || (key==='city' ? ['City (optional)','text'] : ['Sort homes by',[]])
        const label = document.createElement('label')
        label.textContent = name
        const field = key==='priority' ? priority : document.createElement(Array.isArray(type)?'select':'input')
        if (Array.isArray(type)) type.forEach(value=>field.add(new Option(value)))
        else field.type = type
        if (type==='number') Object.assign(field,{min:0,max,step:'0.01'})
        if (type==='date') Object.assign(field,{min:'1000-01-01',max:'9999-12-31'})
        if (key==='city') field.maxLength = 80
        field.name = key
        field.required = key!=='city'
        if (profile) field.value = profile[key] ?? plan[key]
        label.append(field)
        group.append(label)
      }
      form.insertBefore(group,back.parentNode)
      return group
    })
    let step = 0
    function show(index) {
      step = index
      groups.forEach((group,i)=>{
        group.hidden = i!==step
        for (const input of group.querySelectorAll('input,select')) input.disabled = group.hidden
      })
      dialog.querySelector('small').textContent = 'Step '+(step+1)+' of '+steps.length
      title.textContent = steps[step][0]
      dialog.querySelector('p').textContent = steps[step][1]
      next.textContent = step===steps.length-1 ? fresh ? 'Create plan' : 'Update plan' : 'Continue'
      back.hidden = !step
      title.focus()
    }
    cancel.onclick = () => dialog.close()
    back.onclick = () => show(step-1)
    form.oninput = () => form.elements.end.setCustomValidity('')
    form.onsubmit = event => {
      event.preventDefault()
      const fields = form.elements
      if (!step && fields.start.value>fields.end.value) {
        fields.end.setCustomValidity('Choose an end date on or after the start.')
        fields.end.reportValidity()
        return
      }
      if (step<steps.length-1) return show(step+1)
      const values = {}
      for (const key of Object.keys(planFields)) {
        const input = fields[key]
        values[key] = input.type==='number' ? input.valueAsNumber : input.value
      }
      const alert = dialog.querySelector('[role=alert]')
      try {
        if (read()!==original || (fresh && !isDemo()) || (!fresh && !profile)) {
          alert.textContent = 'The plan changed. Reload before starting setup again.'
          return
        }
        if (!commit(values,{city:fields.city.value.trim(),priority:priority.value},fresh)) throw Error()
      } catch {
        alert.textContent = 'Could not save. Check browser storage and try again.'
        return
      }
      dialog.close()
      document.querySelector(fresh?'#add':'#configure').focus()
    }
    dialog.onclose = () => dialog.remove()
    document.body.append(dialog)
    dialog.showModal()
    show(0)
  }
  const initial = JSON.stringify(getState())
  const isDemo = () => JSON.stringify(getState())===initial
  return refresh
}
