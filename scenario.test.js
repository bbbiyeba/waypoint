import test from 'node:test'
import assert from 'node:assert/strict'
import {demo} from './state.js'
import {simulate} from './scenario.js'
test('earlier stipend affects move-in but does not inflate savings or mutate the plan',()=>{
  const original = structuredClone(demo)
  const {before,after} = simulate(demo.plan,demo.homes[0],{...demo.plan,rent:950,timing:'Before move-in'})
  assert.equal(after.savings,before.savings)
  assert.equal(after.move-before.move,1800)
  assert.deepEqual(demo,original)
})
test('a hypothetical rent does not fill missing costs or invent a baseline',()=>{
  const home = {...demo.homes[0],rent:null}
  const values = {...demo.plan,rent:0}
  assert.equal(simulate(demo.plan,home,values).before,null)
  assert.equal(simulate(demo.plan,{...home,fee:null},values),null)
})
