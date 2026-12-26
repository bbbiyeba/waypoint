const storageKey = 'waypoint-v1'
let writable = true

function validate(data) {
  const fail = () => { throw Error('Invalid Waypoint data') }
  const object = value => value && typeof value === 'object' && !Array.isArray(value)
  if (!object(data) || !object(data.plan) || !Array.isArray(data.homes)) fail()
  const check = (row, fields, required) => {
    if (!object(row) || Object.keys(row).some(k => !Object.hasOwn(fields,k))) fail()
    for (const [key,[,type='number',max=9999999]] of Object.entries(fields)) {
      const value = row[key]
      if (value == null && !required && key !== 'name') continue
      if (Array.isArray(type)) {
        if (!type.includes(value)) fail()
      } else if (type === 'number') {
        if (!Number.isFinite(value) || value < 0 || value > max) fail()
        if (Number(value.toFixed(2)) !== value) fail()
        if (key === 'transfers' && !Number.isInteger(value)) fail()
      } else if (typeof value !== 'string' || !value.trim()) fail()
      else if (type === 'url') {
        if (!value.startsWith('http://') && !value.startsWith('https://')) fail()
        listingURL(value)
      }
    }
  }
  check(data.plan, planFields, true)
  term(data.plan)
  for (const home of data.homes) {
    check(home, homeFields, false)
    if (home.minutes != null && home.walk > home.minutes) fail()
  }
  return data
}

function load(fallback) {
  try {
    const raw = localStorage.getItem(storageKey)
    return raw === null ? fallback : validate(JSON.parse(raw))
  } catch {
    writable = false
    $('#status').textContent = 'Session only · saved data unavailable'
    return fallback
  }
}

function persist(data) {
  if (!writable) return
  try {
    localStorage.setItem(storageKey, JSON.stringify(data))
    $('#status').textContent = 'Saved in this browser'
  } catch {
    $('#status').textContent = 'Changes could not be saved'
  }
}
