import test from 'node:test'
import assert from 'node:assert/strict'
import {demo} from './state.js'
import {rank} from './matches.js'
test('time value changes the winner without changing savings',()=>{
  const top = value => rank(demo.plan,demo.homes,{value,move:'0'}).ranked[0]
  assert.equal(top(0).name,'Cedar House')
  assert.equal(top(20).name,'Parkside Flats')
  assert.equal(Math.round(top(20).savings),5519)
})
test('unknown inputs, zero caps and strict constraints',()=>{
  const result = rank(demo.plan,[...demo.homes,{...demo.homes[0],minutes:null}],{value:0,rent:'0'})
  assert.equal(result.unknown,1)
  assert.equal(result.ranked.length,0)
  assert.equal(rank(demo.plan,demo.homes,{value:0,bath:'Private',minutes:'20',move:'0'}).ranked.length,0)
})
