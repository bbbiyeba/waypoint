import test from 'node:test'
import assert from 'node:assert/strict'
import {demo} from './state.js'
import {decode} from './storage.js'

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
