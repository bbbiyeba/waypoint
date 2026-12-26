// Only the public NYC lottery ID can leave the browser. Never fetch pasted URLs.
function listingURL(raw) {
  if (!/^https?:\/\/[^\s]+$/i.test(raw)) throw Error('Paste a complete http or https listing link.')
  const url = new URL(raw)
  if (url.username || url.password) throw Error('Remove credentials from the link.')
  return url
}

function fromDescription(text) {
  const result = {}
  const lines = text.slice(0,12000).split(/[\n|•;]+/).map(x=>x.trim()).filter(Boolean)
  const title = lines[0] || ''
  if (/^(title|name|listing):/i.test(title)) result.name = title.replace(/^[^:]*:\s*/,'')
  else if (lines.length>1 && title.length<=90 && /[a-z]/i.test(title) &&
    !/[$:@]|^\d+\s*(br|bed|bath)|^(rent|available|deposit|amenities|utilities|no |contact)/i.test(title)) result.name = title
  const found = new Map()
  function suggest(key,value) {
    if (!found.has(key)) found.set(key,new Set())
    found.get(key).add(value)
  }
  for (const line of lines) {
    if (/^(availability|available|move[- ]?in date)\b/i.test(line)) suggest('availability',line)
    if (/^amenities\s*:/i.test(line) && !/\b(no|not|without|unavailable|excluded)\b/i.test(line)) suggest('amenities',line.replace(/^amenities:\s*/i,''))
    if (/\b(no|not|without|excluded|unavailable|optional|extra|nearby|offsite|doesn.t|isn.t)\b/i.test(line)) continue
    if (/\d\s*[-–—]\s*\d+\s*(?:br|bed|ba)/i.test(line)) continue
    for (const match of line.matchAll(/\b(?<!\.)(\d{1,2})\s*[- ]?(?:br|beds?|bedrooms?|bdrms?)\b/gi)) suggest('beds',match[1])
    for (const match of line.matchAll(/\b(?<!\.)(\d{1,2}(?:\.5)?)\s*[- ]?(?:ba|baths?|bathrooms?)\b/gi)) suggest('baths',match[1])
    for (const match of line.matchAll(/\b(private|shared)\s+bath(?:room)?\b/gi)) suggest('bath',/^private/i.test(match[1])?'Private':'Shared')
    if (/\b(from|between|starting|minimum|up to|weekly|nightly|per night|per week|to\s*\$)\b|\d\s*[-–—+]\s*\$?\d/i.test(line)) continue
    for (const part of line.split(/,\s+(?!\d{3}\b)/)) {
      if ((part.match(/\$/g)||[]).length !== 1) continue
      const amount = part.match(/\$\s*(\d{1,3}(?:,\d{3})+|\d+)(\.\d{1,2})?(?!\d|[,.]\d|[a-z])/i)
      if (/\b(?:CAD|AUD|NZD|HKD|SGD|MXN)\b/i.test(part) || !amount || /\d\s*[-–—+]\s*\$?\d|\d\s*\+/.test(part)) continue
      const value = Number(amount[0].replace(/[$,\s]/g,''))
      if (/^(security |refundable )?deposit\s*[:=-]?\s*\$/i.test(part)) suggest('deposit',value)
      else if (/^(one[- ]time|application|cleaning) fees?\s*[:=-]?\s*\$/i.test(part)) suggest('fee',value)
      else if (/^(monthly utilities|utilities per month)\s*[:=-]?\s*\$/i.test(part)) suggest('utilities',value)
      else if (!/deposit|fee|utilities|insurance|discount|parking|\/(?:wk|day|night)|per day/i.test(part) &&
        (/^(monthly rent|rent per month)\s*[:=-]?\s*\$/i.test(part) ||
         /\$\s*[\d,.]+\s*(?:\/\s*mo(?:nth)?|per month|monthly)\b/i.test(part))) suggest('rent',value)
    }
  }
  if (!found.has('amenities')) {
    const list = lines.filter(l=>!/\b(no|not|without|excluded|nearby|offsite|extra|optional|unavailable|isn.t|doesn.t)\b/i.test(l))
      .flatMap(l=>l.match(/\b(?:wi-?fi|in-unit laundry|furnished|dishwasher|air conditioning|gym|parking|washer and dryer|pool)\b/gi)||[])
    if (list.length) suggest('amenities',[...new Set(list)].join(', '))
  }
  for (const [key,values] of found) if (values.size===1) result[key]=[...values][0]
  return result
}

async function fromLink(raw, request=fetch) {
  const url=listingURL(raw)
  const id=url.origin==='https://housingconnect.nyc.gov' && url.pathname.match(/^\/PublicWeb\/details\/(\d{1,9})\/?$/i)?.[1]
  if (id) {
    const source='https://data.cityofnewyork.us/resource/vy5i-a666.json?lottery_id='+id
    return cachedRental(id, source, request)
  }
  let slug=''
  try { slug=decodeURIComponent(url.pathname.split('/').filter(Boolean).pop()||'').replace(/\.html?$/i,'') } catch {}
  const fields={}
  if (/^[a-z0-9]+(?:[-_][a-z0-9]+){2,12}$/i.test(slug) && /[a-z]{3}/i.test(slug)) {
    fields.name=slug.replace(/[-_]/g,' ')
    const hints=fromDescription(fields.name)
    for (const key of ['beds','baths','bath']) if (hints[key]) fields[key]=hints[key]
  }
  return {fields,note:Object.keys(fields).length?'Suggestions from the URL wording only. Paste the listing text for more.':'Link kept. No direct feed for this site. Paste the description below.'}
}
async function rental(id, source, request) {
    const response=await request(source,{credentials:'omit',referrerPolicy:'no-referrer',redirect:'error',signal:AbortSignal.timeout(8500)})
    if (!response.ok) throw Error('NYC Open Data is unavailable.')
    const record=(await response.json()).find(r=>String(r.lottery_id)===id && r.development_type==='Rental')
    if (!record?.lottery_name) throw Error('No matching rental record.')
    return {fields:{name:record.lottery_name},source,note:['NYC Open Data',record.lottery_status,
      'Application deadline '+(record.lottery_end_date?.slice(0,10)||'unknown'),'Unit availability unknown.'].join(' · ')}
}

// Cache only successful public records, never pasted URLs or error responses.
const feeds = new WeakMap()
async function cachedRental(id, source, request) {
  if (!feeds.has(request)) feeds.set(request,new Map())
  const cache = feeds.get(request)
  const entry = cache.get(id)
  if (entry && Date.now() < entry.until) return entry.result
  if (cache.size >= 32) cache.delete(cache.keys().next().value)
  const result = rental(id,source,request)
  cache.set(id,{result,until:Date.now()+60000})
  try {
    return await result
  } catch (error) {
    if (cache.get(id)?.result === result) cache.delete(id)
    throw error
  }
}

export { listingURL, fromDescription, fromLink }
