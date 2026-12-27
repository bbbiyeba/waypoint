import test from 'node:test'
import assert from 'node:assert/strict'
import {term, estimate, commuteHours} from './model.js'
const p = {start:'2028-02-28', end:'2028-03-03', hours:40, rate:20, percent:75,
  stipend:500, cash:100, daily:10, timing:'Before move-in'}
const h = {rent:840, utilities:60, fee:50, deposit:200, fare:4}
test('inclusive leap week and take-home', () =>
  assert.deepEqual(term(p), {days:5, weekdays:5, gross:800, net:600}))
test('weekend has housing but no pay or travel', () => {
  const weekend = {...p,start:'2028-03-04',end:'2028-03-05'}
  assert.equal(term(weekend).net, 0)
  assert.equal(estimate(weekend,h).cost,130)
})
test('invalid and reversed dates', () => {
  for (const end of ['', '2027-01-01']) assert.throws(()=>term({...p,end}))
})
test('partial month, deposit returned and late stipend', () => {
  const early = estimate(p,h)
  const late = estimate({...p,timing:'After internship'},h)
  assert.equal(early.move,200)
  assert.equal(late.move,-300)
  assert.equal(late.closing,230)
  assert.equal(early.savings,830)
  assert.equal(late.savings,early.savings)
})
test('only first month due and negative savings allowed', () => {
  const result = estimate({...p,end:'2028-04-01',percent:0},h)
  assert.equal(result.due,1150)
  assert.ok(result.savings < 0)
})

test('inclusive UTC bounds across month, leap, DST and weekend boundaries', () => {
  for (const [start,end,days,weekdays] of [
    ['2024-02-29','2024-02-29',1,1], ['2024-02-01','2024-02-29',29,21],
    ['2024-03-09','2024-03-11',3,1], ['2024-03-29','2024-03-31',3,1],
    ['2023-12-31','2024-01-01',2,1], ['2024-11-03','2024-11-03',1,0]
  ]) {
    const plan = {...p,start,end}
    assert.deepEqual(term(plan),{days,weekdays,gross:160*weekdays,net:120*weekdays})
    assert.equal(estimate(plan,h).housing,30*days)
  }
  for (const start of ['2023-02-29','2028-04-31','2027-13-01','0000-01-01',null,'junk'])
    assert.throws(()=>term({...p,start}),/Invalid date/)
})

test('zero values, fractional proration and stipend timing', () => {
  for (const [timing,move,closing] of [
    ['Before move-in',200,730],['First paycheck',-300,730],['After internship',-300,230]
  ]) assert.deepEqual(estimate({...p,timing},h),
    {housing:150,travel:20,living:50,cost:270,savings:830,due:400,move,closing})
  const zero = {...p,rate:0,percent:0,daily:0,cash:0,stipend:0}
  const free = {rent:0,utilities:0,fee:0,fare:0,deposit:0}
  assert.ok(Object.values(estimate(zero,free)).every(v=>v===0))
  assert.equal(estimate(zero,{...free,rent:1}).cost,1/6)
})

test('estimated round trips exclude delay and distinguish unknown from zero', () => {
  for (const [days,minutes,total] of [
    [60,42,84],[60,26,52],[60,13,26],[1,15,0.5],[0,15,0],[60,0,0],[60,null,null],[60,undefined,null]
  ]) assert.equal(commuteHours(days,minutes),total)
})

test('a larger refundable deposit reduces both cash balances but leaves savings unchanged', () => {
  const base = estimate(p,h)
  const higher = estimate(p,{...h,deposit:h.deposit+325})
  assert.equal(higher.move,base.move-325)
  assert.equal(higher.closing,base.closing-325)
  assert.equal(higher.savings,base.savings)
  assert.equal(higher.cost,base.cost)
})
