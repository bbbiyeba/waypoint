import test from 'node:test'
import assert from 'node:assert/strict'
import {demo} from './state.js'
import {decode,readBackup,maxBackupBytes} from './storage.js'

test('legacy backup migration is lossless and idempotent', () => {
  const {plan,homes} = structuredClone(demo)
  homes[0].url = 'https:///example.com'
  homes.push({name:'Incomplete',rent:null})
  const migrated = decode(JSON.stringify({plan,homes}))
  assert.deepEqual(migrated,{version:1,plan,homes})
  assert.deepEqual(decode(JSON.stringify(migrated)),migrated)
})

test('reject invalid data before replacing the current plan', () => {
  for (const data of [null,{}, {...demo,version:2}, {...demo,plan:{...demo.plan,rate:1.123}},
    ...[{url:'HTTPS://example.com'},{url:'javascript:void(0)'},{minutes:'<img>'},
      {minutes:2,walk:5},{transfers:1.5}].map(fields=>({...demo,homes:[{name:'Bad',...fields}]}))
  ]) assert.throws(()=>decode(JSON.stringify(data)))
})

test('check the byte limit before reading a backup', async () => {
  let reads = 0
  const text = async () => { reads++; return JSON.stringify(demo) }
  await assert.rejects(readBackup({size:maxBackupBytes+1,text}),RangeError)
  assert.equal(reads,0)
  assert.deepEqual(await readBackup({size:maxBackupBytes,text}),demo)
  assert.equal(reads,1)
})

function useStorage(t, storage) {
  const previous = Object.getOwnPropertyDescriptor(globalThis,'localStorage')
  Object.defineProperty(globalThis,'localStorage',{configurable:true,value:storage})
  t.after(() => {
    if (previous) Object.defineProperty(globalThis,'localStorage',previous)
    else delete globalThis.localStorage
  })
}

test('load parses once and only rewrites legacy plans', async t => {
  const {load} = await import('./storage.js?migration')
  let raw = JSON.stringify({plan:demo.plan,homes:demo.homes})
  let writes = 0
  useStorage(t,{getItem:()=>raw,setItem:(_,value)=>{raw=value; writes++}})
  const parse = t.mock.method(JSON,'parse')
  for (let i=1;i<=2;i++) {
    assert.deepEqual(load(null,()=>{}),demo)
    assert.equal(parse.mock.callCount(),i)
    assert.equal(writes,1)
  }
})

test('corrupt saves stay untouched during session-only edits', async t => {
  const {load,persist} = await import('./storage.js?corrupt')
  let writes = 0
  useStorage(t,{getItem:()=>'{',setItem:()=>writes++})
  const messages = []
  assert.equal(load(demo,msg=>messages.push(msg)),demo)
  persist(demo,msg=>messages.push(msg))
  assert.equal(writes,0)
  assert.match(messages[0],/Session only/)
})

test('a quota failure reports an unsaved edit and permits retry', async t => {
  const {persist} = await import('./storage.js?quota')
  let attempts = 0
  useStorage(t,{setItem:()=>{if (++attempts===1) throw Error('quota')}})
  const messages = []
  for (let i=0;i<2;i++) persist(demo,msg=>messages.push(msg))
  assert.deepEqual(messages,['Changes could not be saved','Saved in this browser'])
})

test('restoring a plan cannot attach an existing local album', () => {
  const copy = structuredClone(demo)
  copy.homes[0].album = 'a'.repeat(36)
  assert.deepEqual(decode(JSON.stringify(copy)),demo)
  copy.homes[0].album = {}
  assert.throws(()=>decode(JSON.stringify(copy)))
})

test('setup profile round trips and rejects invalid priorities', async () => {
  const {demo} = await import('./state.js')
  const {decode} = await import('./storage.js')
  const data = {...demo, profile:{city:'Portland',priority:'minutes'}}
  assert.deepEqual(decode(JSON.stringify(data)),data)
  data.profile.priority = 'invalid'
  assert.throws(()=>decode(JSON.stringify(data)))
})
