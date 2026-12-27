function calendarDay(value) {
  if (typeof value !== 'string' || !/^\d{4,}-\d{2}-\d{2}$/.test(value)) throw Error('Invalid date.')
  const [year, month, day] = value.split('-').map(Number)
  const date = new Date(0)
  date.setUTCFullYear(year, month - 1, day)
  if (!year || date.getUTCFullYear() !== year || date.getUTCMonth() !== month - 1 ||
      date.getUTCDate() !== day) throw Error('Invalid date.')
  return date.getTime()
}

function term(plan) {
  const start = calendarDay(plan.start), end = calendarDay(plan.end)
  if (!(end >= start)) throw Error('End date must be on or after start.')
  const days = 1 + (end - start) / 86400000
  let weekdays = Math.floor(days / 7) * 5
  for (let i = 0; i < days % 7; i++) {
    const day = (new Date(start).getUTCDay() + i) % 7
    if (day > 0 && day < 6) weekdays++
  }
  const gross = weekdays * plan.hours / 5 * plan.rate
  return {days, weekdays, gross, net: gross * plan.percent / 100}
}

function estimate(plan, home) {
  const {days, weekdays, net} = term(plan)
  const housing = (home.rent + home.utilities) * days / 30
  const travel = weekdays * home.fare
  const living = days * plan.daily
  const cost = housing + travel + living + home.fee
  const savings = net + plan.stipend - cost
  const due = Math.min(home.rent + home.utilities, housing) + home.fee + home.deposit
  const move = plan.cash - due + (plan.timing === 'Before move-in' ? plan.stipend : 0)
  const closing = plan.cash + savings - home.deposit -
    (plan.timing === 'After internship' ? plan.stipend : 0)
  return {housing, travel, living, cost, savings, due, move, closing}
}
export { term, estimate }

// Typical round trips. Walking is included in one-way minutes.
export function commuteHours(weekdays, minutes) {
  return minutes == null ? null : weekdays * 2 * minutes / 60
}
