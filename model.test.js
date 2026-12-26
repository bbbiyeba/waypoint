const test = require('node:test')
const assert = require('node:assert/strict')
const {term, estimate} = require('./model')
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
