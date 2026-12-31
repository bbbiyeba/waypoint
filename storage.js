import {validateSchedule} from './timeline.js'
import {term} from './model.js'
import {listingURL} from './import.js'
import {planFields,homeFields} from './state.js'

const storageKey = 'waypoint-v1'
let writable = true

export const maxBackupBytes = 10 * 1024 * 1024

export async function readBackup(file) {
  if (file.size > maxBackupBytes) throw new RangeError('Backup exceeds 10 MiB')
  return decode(await file.text())
}

function decode(raw) {
  const data = normalize(JSON.parse(raw))
  // A backup must never link to private images in this browser.
  for (const home of data.homes) delete home.album
  return data
}

function normalize(data) {
  if (data?.version === 1) return validate(data)
  if (!data || typeof data !== 'object' || 'version' in data) throw Error('Unsupported backup version')
  return validate({...data,version:1})
}

function validate(data) {
  const fail = () => { throw Error('Invalid Waypoint data') }
  const object = value => value && typeof value === 'object' && !Array.isArray(value)
  if (!object(data) || !object(data.plan) || !Array.isArray(data.homes)) fail()
  if (Object.keys(data).some(k => !['version','plan','homes','profile'].includes(k))) fail()
  if ('profile' in data) {
    const profile = data.profile
    if (!object(profile) || Object.keys(profile).length!==2 ||
        typeof profile.city!=='string' || profile.city.length>80 ||
        !['cost','minutes','move'].includes(profile.priority)) fail()
  }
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
    const {album,schedule,...fields} = home
    if (schedule!==undefined) validateSchedule(schedule)
    if (album !== undefined && (typeof album !== 'string' || !/^[a-f0-9-]{36}$/.test(album))) fail()
    check(fields, homeFields, false)
    if (home.minutes != null && home.walk > home.minutes) fail()
  }
  return data
}

function load(fallback, reportStatus) {
  try {
    const raw = localStorage.getItem(storageKey)
    if (raw === null) return fallback
    const parsed = JSON.parse(raw)
    const data = normalize(parsed)
    if (!Object.hasOwn(parsed,'version')) persist(data, reportStatus)
    return data
  } catch {
    writable = false
    reportStatus('Session only · saved data unavailable')
    return fallback
  }
}

function persist(data, reportStatus) {
  if (!writable) return false
  try {
    localStorage.setItem(storageKey, JSON.stringify(data))
    reportStatus('Saved in this browser')
    return true
  } catch {
    reportStatus('Changes could not be saved')
    return false
  }
}

export {load, persist, decode}
