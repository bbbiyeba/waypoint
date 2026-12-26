const test=require('node:test')
const assert=require('node:assert/strict')
const {fromDescription:parse,fromLink,listingURL}=require('./import')
test('monthly rent, room details and literal availability',()=>{
  assert.deepEqual(parse('Oak House\n$1,450/month\n2 BR 1.5 baths\nPrivate bathroom\nAvailable Jun 2 – Aug 9\nAmenities: WiFi, gym\nDeposit: $500'),{
    name:'Oak House',rent:1450,beds:'2',baths:'1.5',bath:'Private',availability:'Available Jun 2 – Aug 9',amenities:'WiFi, gym',deposit:500})
})
test('ambiguous rates, denied amenities and unknowns',()=>{
  for(const text of ['$99/night','$300 deposit','$950–$1200/mo','$950/mo\n$980/mo','from $950 per month','Deposit: $500/month']) assert.equal(parse(text).rent,undefined,text)
  assert.deepEqual(parse('No private bath or gym'),{})
})
test('reject credentials and non-web schemes',()=>{
  for(const raw of ['file:///etc','javascript:void(0)','https://owner:password@example.org']) assert.throws(()=>listingURL(raw))
})
test('unsupported links never fetched',async()=>{
  for(const site of ['airbnb.com','furnishedfinder.com','housingconnect.nyc.gov.example.org']) {
    const {fields}=await fromLink('https://'+site+'/PublicWeb/details/123',()=>assert.fail())
    assert.deepEqual(fields,{})
  }
  assert.equal((await fromLink('https://example.org/listing/maple-house-2-br')).fields.beds,'2')
})
test('only numeric ID reaches open data, no guessed lease dates',async()=>{
  const {fields}=await fromLink('https://housingconnect.nyc.gov/PublicWeb/details/123?key=x',async(url,opts)=>{
    assert.equal(url,'https://data.cityofnewyork.us/resource/vy5i-a666.json?lottery_id=123')
    assert.equal(opts.credentials,'omit')
    return {ok:true,json:async()=>[{lottery_id:'123',lottery_name:'Oak House',development_type:'Rental'}]}
  })
  assert.deepEqual(fields,{name:'Oak House'})
})
test('failed feed requests remain failures',async()=>{
  await assert.rejects(fromLink('https://housingconnect.nyc.gov/PublicWeb/details/123',async()=>({ok:false})))
})
