const demo = {
  version:1,
  plan: {start:'2027-06-07', end:'2027-08-27', rate:25, hours:40, percent:78,
    stipend:1800, timing:'First paycheck', cash:2400, daily:24},
  homes: [
    {name:'Cedar House', rent:950, utilities:95, fee:85, deposit:550, bath:'Shared',
      mode:'Bus', minutes:42, delay:15, walk:9, transfers:1, fare:5},
    {name:'Juniper Lofts', rent:1450, utilities:80, fee:100, deposit:1100, bath:'Private',
      mode:'Walk', minutes:13, delay:4, walk:13, transfers:0, fare:0},
    {name:'Parkside Flats', rent:1120, utilities:70, fee:60, deposit:700, bath:'Private',
      mode:'Rail', minutes:26, delay:8, walk:6, transfers:0, fare:6}
  ]
}
const planFields = {
  start:['Start date','date'], end:['End date','date'], rate:['Hourly pay ($)'],
  hours:['Hours / week','number',168], percent:['Take-home (%)','number',100],
  stipend:['Net stipend ($)'], timing:['Stipend arrival',['Before move-in','First paycheck','After internship']],
  cash:['Starting cash ($)'], daily:['Living / day ($)']
}
const homeFields = {
  name:['Listing name','text'], url:['Link (optional)','url'], rent:['Rent / month ($)'],
  utilities:['Other monthly costs ($)'], fee:['One-time fees ($)'], deposit:['Refundable deposit ($)'],
  bath:['Bathroom',['Unknown','Private','Shared']], mode:['Travel mode','text'],
  minutes:['One way (min)'], delay:['Possible delay (min)'], walk:['Walk included (min)'],
  transfers:['Transfers'], fare:['Round trip ($)'],
  beds:['Bedrooms','number',100], baths:['Bathrooms','number',100],
  amenities:['Amenities','text'], availability:['Availability (as listed)','text'],
  rating:['My rating',['Unrated','1','2','3','4','5']],
  review:['Personal notes','text'],
}


export {demo, planFields, homeFields}
