const test = require('node:test')
const assert = require('node:assert/strict')
const {term, estimate} = require('./model.js')

test('demo income and listing projections', () => {
  const plan = {start:'2027-06-07', end:'2027-08-27', hours:40, rate:25, percent:78,
    daily:24, stipend:1800, timing:'First paycheck', cash:2400}
  const {gross, net, weekdays} = term(plan)
  assert.deepEqual([weekdays,gross,net,net+plan.stipend], [60,12000,9360,11160])
  for (const [name,rent,utilities,fee,deposit,fare,...expected] of [
    ['Cedar House',950,95,85,550,5,5209,720,5951],
    ['Parkside Flats',1120,70,60,700,6,5641,450,5519],
    ['Juniper Lofts',1450,80,100,1100,0,6250,-330,4910]
  ]) {
    const {cost,move,savings} = estimate(plan,{rent,utilities,fee,deposit,fare})
    assert.deepEqual([Math.round(cost),move,Math.round(savings)],expected,name)
  }
})
