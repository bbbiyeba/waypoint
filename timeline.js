import {term} from './model.js'

export const categories = {
  housing:'Rent and utilities', deposit:'Deposit', fee:'One-time fees',
  pay:'Take-home pay', stipend:'Stipend'
}
const day = 86400000
const cents = value => value == null ? null : Math.round(value*100)
const shift = (date,n) => new Date(Date.parse(date)+n*day).toISOString().slice(0,10)
const valid = date => typeof date==='string' && /^\d{4}-\d\d-\d\d$/.test(date) &&
  !date.startsWith('0000') && Number.isFinite(Date.parse(date)) && shift(date,0)===date

// Overrides are complete replacement schedules, stored in integer cents.
// An empty date means explicitly unknown, never a request to guess a date.
export function validateSchedule(schedule) {
  const fail = () => {throw Error('Invalid payment schedule')}
  if (!schedule || typeof schedule!=='object' || Array.isArray(schedule)) fail()
  for (const [key,rows] of Object.entries(schedule)) {
    if (!Object.hasOwn(categories,key) || !Array.isArray(rows) || !rows.length || rows.length>120) fail()
    let sum=0
    for (const row of rows) {
      if (!row || Object.keys(row).length!==2 || !Number.isSafeInteger(row.amount) ||
          row.amount<0 || !Number.isSafeInteger(sum+=row.amount) ||
          (row.date!=='' && !valid(row.date))) fail()
    }
  }
}

export function scheduleDefaults(plan,home) {
  const {days,net} = term(plan)
  if (days>1096 || !valid(plan.start) || !valid(plan.end) || plan.start==='0001-01-01')
    throw Error('Timeline supports up to three years within calendar years 0001–9999.')
  const {start,end} = plan
  const monthly = home.rent==null || home.utilities==null ? null : home.rent+home.utilities
  const totals = {housing:cents(monthly==null?null:monthly*days/30),
    deposit:cents(home.deposit),fee:cents(home.fee),pay:cents(net),stipend:cents(plan.stipend)}
  const rows = {housing:[],pay:[],fee:[],deposit:[],stipend:[]}
  for (const key of ['deposit','fee']) if (totals[key]) rows[key].push({date:start,amount:totals[key]})
  for (let i=0;monthly && i<days;i+=30) {
    const amount = cents(monthly*Math.min(i+30,days)/30)-cents(monthly*i/30)
    rows.housing.push({date:shift(start,i),amount})
  }
  let paid=0
  for (let i=0;i<days;i+=14) {
    const date = shift(start,Math.min(days-1,i+13))
    const earned = cents(term({...plan,end:date}).net)
    if (earned>paid) rows.pay.push({date,amount:earned-paid})
    paid=earned
  }
  if (totals.stipend) {
    const date = plan.timing==='Before move-in' ? shift(start,-1) :
      plan.timing==='First paycheck' ? rows.pay[0]?.date || '' : ''
    rows.stipend.push({date,amount:totals.stipend})
  }
  return {totals,rows,days}
}

export function project(plan,home,schedule={}) {
  validateSchedule(schedule)
  const {totals,rows,days} = scheduleDefaults(plan,home)
  const events=[], issues=[], undated=[], mismatches=[]
  const push = (key,label,date,amount,source) => {
    if (!amount) return
    const event={key,label,date,amount,source}
    if (date) events.push(event)
    else undated.push(event)
  }
  const firstPay = (schedule.pay || rows.pay).filter(r=>r.amount).map(r=>r.date).sort()[0]
  if (!schedule.stipend && plan.timing==='First paycheck' && rows.stipend.length)
    rows.stipend[0].date=firstPay || ''
  for (const [key,label] of Object.entries(categories)) {
    const entries=schedule[key] || rows[key]
    const total=totals[key]
    if (total==null) issues.push(label+' unknown')
    if (schedule[key] && entries.reduce((s,r)=>s+r.amount,0)!==total) mismatches.push(key)
    const sign = key==='pay' || key==='stipend' ? 1 : -1
    for (const {date,amount} of entries) {
      const after = key==='stipend' && !schedule.stipend && plan.timing==='After internship'
      push(key,label,date,sign*amount,after?'After internship':schedule[key]?'Entered':'Estimated')
    }
  }
  if (home.fare==null && term(plan).weekdays) issues.push('Round-trip fare unknown')
  for (let i=0;i<days;i++) {
    const date=shift(plan.start,i)
    const weekday=new Date(date).getUTCDay()%6!==0
    const travel=weekday && home.fare!=null ? cents(home.fare) : 0
    push('daily',travel?'Living and travel':'Living',date,-cents(plan.daily)-travel,'Estimated')
  }
  // Conservatively assume bills clear before incoming funds on a shared date.
  events.sort((a,b)=>a.date.localeCompare(b.date) || a.amount-b.amount)
  let balance=cents(plan.cash), low=balance, lowDate='', firstGap, endCash=balance
  const stipend=events.find(e=>e.key==='stipend')
  for (const e of events) {
    balance+=e.amount
    e.balance=balance
    if (balance<low) { low=balance; lowDate=e.date }
    if (balance<0 && !firstGap) firstGap=e
    if (e.date<=plan.end) endCash=balance
  }
  const pending = undated.some(e=>e.source!=='After internship')
  const partial = pending || issues.length>0 || mismatches.length>0
  const beforeStipend = !!firstGap && (stipend ? firstGap.date<=stipend.date :
    undated.some(e=>e.source==='After internship') && firstGap.date<=plan.end)
  return {events,undated,issues,mismatches,partial,low,lowDate,firstGap,beforeStipend,
    endCash:partial?null:endCash,rows,totals}
}
