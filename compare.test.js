import test from 'node:test'
import assert from 'node:assert/strict'
import {demo} from './state.js'
import {best,column} from './compare.js'
test('compare known costs without treating unknown as free',()=>{
  const row = column(demo.plan,{...demo.homes[0],rent:null})
  assert.equal(row.cost,undefined)
  assert.equal(row.hours,84)
  assert.equal(best([0,null,20],-1),0)
  assert.equal(best([null,10],1),null)
})
test('negative balances and equal alternatives',()=>{
  assert.equal(best([-330,-20],1),-20)
  assert.equal(best([30,30],-1),null)
  assert.equal(column(demo.plan,demo.homes[1]).move,-330)
})
