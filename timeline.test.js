import test from 'node:test'
import assert from 'node:assert/strict'
import {estimate,term} from './model.js'
import {project,validateSchedule} from './timeline.js'
import {demo} from './state.js'
import {decode} from './storage.js'

const {plan,homes:[cedar,loft]}=demo
const payment=(date,amount)=>({date,amount})
const total=(projection,key)=>projection.events.filter(e=>e.key===key).reduce((sum,e)=>sum+e.amount,0)
test('default schedule reconciles all demo stays including the last partial month',()=>{
  for (const h of demo.homes) {
    const p=project(plan,h)
    const expected=estimate(plan,h)
    assert.equal(p.endCash,Math.round(expected.closing*100))
    assert.equal(total(p,'housing'),-Math.round(expected.housing*100))
    assert.equal(total(p,'pay'),term(plan).net*100)
    assert.equal(p.rows.housing.length,3)
    assert.equal(p.rows.housing[2].date,'2027-08-06')
  }
})
test('irregular rent and pre-arrival charges replace defaults exactly once',()=>{
  const schedule={
    housing:[payment('2027-05-01',12345),payment('2027-07-02',273288)],
    fee:[payment('2027-05-03',8500)],deposit:[payment('2027-05-05',55000)]
  }
  const p=project(plan,cedar,schedule)
  assert.equal(p.partial,false)
  assert.equal(total(p,'housing'),-285633)
  assert.equal(total(p,'fee'),-8500)
  assert.equal(total(p,'deposit'),-55000)
  assert.equal(p.endCash,project(plan,cedar).endCash)
  assert.equal(p.events[0].date,'2027-05-01')
})
test('shortfall before first paycheck and early stipend relief',()=>{
  const p=project(plan,loft)
  assert.equal(p.beforeStipend,true)
  assert.equal(p.firstGap.date,plan.start)
  assert.equal(p.low<0,true)
  const early=project({...plan,timing:'Before move-in'},loft)
  assert.equal(early.firstGap,undefined)
  assert.equal(early.endCash,p.endCash)
})
test('post-term stipend stays out of end cash, even when dated',()=>{
  const late={...plan,timing:'After internship'}
  const p=project(late,cedar)
  assert.equal(p.undated[0].date,'')
  assert.equal(p.endCash,project(plan,cedar).endCash-180000)
  const dated=project(late,cedar,{stipend:[payment('2027-09-10',180000)]})
  assert.equal(dated.endCash,p.endCash)
  assert.equal(dated.events.at(-1).balance,p.endCash+180000)
})
test('irregular pay shifts first-paycheck stipend, expenses precede receipts',()=>{
  const p=project(plan,loft,{pay:[payment('2027-09-01',436000),payment(plan.start,500000)]})
  assert.equal(p.events.find(e=>e.key==='stipend').date,plan.start)
  assert.equal(p.beforeStipend,true)
  assert.equal(p.endCash,project(plan,loft).endCash-436000)
})
test('unknowns and stale overrides cannot produce a final balance',()=>{
  for (const projection of [
    project(plan,{...cedar,rent:null}),project(plan,{...cedar,fare:null}),
    project(plan,cedar,{pay:[payment('',936000)]}),
    project(plan,cedar,{fee:[payment(plan.start,99)]})
  ]) {
    assert.equal(projection.partial,true)
    assert.equal(projection.endCash,null)
  }
})
test('a two-day weekend has no pay or trips, and partial rent rounds once',()=>{
  const p=project({...plan,start:'2028-01-01',end:'2028-01-02',stipend:0},cedar)
  assert.equal(p.rows.pay.length,0)
  assert.equal(total(p,'daily'),-4800)
  assert.equal(total(p,'housing'),-6967)
})
test('backup round trip preserves schedules and rejects unsafe input',()=>{
  const schedule={fee:[payment('',8500)]}
  const copy=structuredClone(demo)
  copy.homes[0].schedule=schedule
  assert.deepEqual(decode(JSON.stringify(copy)),copy)
  for (const bad of [null,{other:[]},{fee:[]},{fee:[payment(plan.start,-1)]},
    {pay:[payment('2027-02-29',1)]},{pay:[payment('',1.5)]},{pay:[payment('',Infinity)]}]) {
    assert.throws(()=>validateSchedule(bad))
    copy.homes[0].schedule=bad
    assert.throws(()=>decode(JSON.stringify(copy)))
  }
})
