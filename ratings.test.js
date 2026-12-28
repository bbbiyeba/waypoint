import test from 'node:test'
import assert from 'node:assert/strict'
import {demo} from './state.js'
import {readBackup} from './storage.js'
const restore = home => readBackup(new Blob([JSON.stringify({...demo,homes:[home]})]))
test('optional ratings and private notes survive backup restore',async()=>{
  const home = {...demo.homes[0],rating:'5',review:'Quiet'}
  assert.deepEqual((await restore(home)).homes[0],home)
  assert.equal((await restore(demo.homes[0])).homes[0].rating,undefined)
})
test('reject invalid ratings and malformed notes',async()=>{
  for (const fields of [{rating:'6'},{rating:0},{review:{}}])
    await assert.rejects(restore({...demo.homes[0],...fields}))
})
