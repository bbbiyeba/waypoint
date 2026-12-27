import test from 'node:test'
import assert from 'node:assert/strict'
import {fromDescription as parse,fromLink,listingURL} from './import.js'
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

test('description variants and rejection rules',()=>{
  for (const [text,expected] of [
    ['',{}],['Title: Birch',{name:'Birch'}],['2 br | Shared bath',{beds:'2',bath:'Shared'}],
    ['1–2 beds',{}],['1 bath;2 baths',{}],['Parking • wifi • Parking',{name:'Parking',amenities:'Parking, wifi'}],
    ['Monthly utilities: $80, cleaning fee $45.50',{utilities:80,fee:45.5}],
    ['Monthly rent: $0',{rent:0}],['$123 CAD monthly',{}],['$45.123 monthly',{}],
    ['2 bedrooms, 1.5 baths',{beds:'2',baths:'1.5'}],
    ['Move-in date: May',{availability:'Move-in date: May'}],
    ['Amenities: no gym',{}],['$300 + utilities',{}],['$300 $450 monthly',{}]
  ]) assert.deepEqual(parse(text),expected,text)
})

test('reject malformed links and preserve opaque slugs',async()=>{
  for (const raw of ['https://','https://a b','https://%'])
    assert.throws(()=>listingURL(raw))
  for (const path of ['/','/%zz','/123','/1-2-3']) {
    const result=await fromLink('https://example.org'+path,()=>assert.fail())
    assert.deepEqual(result.fields,{})
  }
})

test('NYC requires a matching named rental and reports actual deadline',async()=>{
  const url='https://housingconnect.nyc.gov/PublicWeb/details/7'
  const row={lottery_id:7,development_type:'Rental',lottery_name:'Maple',lottery_end_date:'2028-01-01T12:00'}
  const feed=data=>async()=>({ok:true,json:async()=>data})
  for (const rows of [[],[{...row,lottery_id:8}],[{...row,development_type:'Sale'}],[{...row,lottery_name:''}]])
    await assert.rejects(fromLink(url,feed(rows)),/No matching/)
  assert.match((await fromLink(url,feed([row]))).note,/2028-01-01/)
})

test('feed retries failures, shares pending requests and expires successes',async t=>{
  t.mock.timers.enable({apis:['Date'],now:1})
  let calls=0
  const url='https://housingconnect.nyc.gov/PublicWeb/details/'
  const request=async source=>{
    if (++calls===1) throw Error('offline')
    const lottery_id=new URL(source).searchParams.get('lottery_id')
    return {ok:true,json:async()=>[{lottery_id,development_type:'Rental',lottery_name:'Test'}]}
  }
  await assert.rejects(fromLink(url+1,request))
  await Promise.all([fromLink(url+1,request),fromLink(url+'1?query=ignored',request)])
  assert.equal(calls,2)
  t.mock.timers.tick(60001)
  await fromLink(url+1,request)
  assert.equal(calls,3)
  for(let i=2;i<=33;i++) await fromLink(url+i,request)
  await fromLink(url+1,request)
  assert.equal(calls,36)
})

test('provider lookalikes cannot trigger a remote lookup or supply prices via query strings', async () => {
  const url = 'https://housingconnect.nyc.gov.example.org/PublicWeb/details/123?rent=900'
  const result = await fromLink(url, () => assert.fail('Unexpected network request'))
  assert.deepEqual(result.fields,{})
})
