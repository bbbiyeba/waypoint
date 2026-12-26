# Waypoint

A local internship relocation planner. Compare the cash needed to move into a rental with the savings you expect to keep after your internship.

**Live preview:** [waypoint-bryce.vercel.app](https://waypoint-bryce.vercel.app/) (Vercel sign-in required while private).

## Run

From this directory, run `python3 -m http.server 8000 --bind 127.0.0.1` and open http://127.0.0.1:8000 and select **Open Waypoint**, or visit http://127.0.0.1:8000/app.html directly. No build, account or API key required.

1. Choose **Edit plan**. Set inclusive dates, pay, estimated take-home percentage, net stipend and when it arrives. Enter starting funds and daily expenses excluding housing and commuting.
2. Replace the fictional examples or choose **Add listing**. Enter an optional HTTP(S) link, costs and a typical one-way trip including walking and transfers. Possible delay extends the upper estimate.
3. Compare total cost, travel time and move-in cash. Try switching the stipend from first paycheck to before move-in. A negative move-in balance means you need additional money up front.
4. Expand **Cost breakdown** to check the components. Use the private bath filter and sort controls to narrow the shortlist.

## Importing listings

Open **Add listing** and paste a public HTTP(S) link. Paste triggers lookup, or use **Read link**. Review suggestions before saving. Manually corrected values take priority.

- [NYC Housing Connect](https://housingconnect.nyc.gov/PublicWeb/details/3249) rental details links send only a numeric lottery ID to [NYC Open Data](https://data.cityofnewyork.us/d/vy5i-a666). This historical example is closed. The result includes a name, status, application deadline and source link when available. Lottery dates do not establish lease availability.
- Other websites are never fetched. Descriptive URL paths may suggest a name and room counts. Numeric links, including many Airbnb and Furnished Finder links, generally need pasted text.
- Paste a single listing description and choose **Extract text locally**. Try the fictional example below. Verify each field against its source. The parser uses English phrases and monthly dollar amounts. Ambiguous wording can be missed or misclassified. No screenshot processing or external model is involved.

```text
Maple House
$1,250/month
2 bedrooms, 1.5 baths
Private bathroom
Deposit: $500
Amenities: Wi-Fi, dishwasher
Available June 1 to August 31
```

Only the name is required to save. Fill rent, other monthly costs, fees, deposit and round-trip cost for projections. Room details and availability are reference notes. Commute stays manual. The raw description is discarded on reopening. Saved fields and the source URL live in localStorage. Avoid private links.

## Model and limits

- Each Monday through Friday counts as one commute and one fifth of weekly hours. Holidays, remote days, overtime premiums and payroll delays are outside this model.
- Rent and recurring charges are prorated over a 30-day month. Total cost includes these charges, one-time fees, round trips and everyday expenses. Figures display rounded USD.
- Up front you pay up to 30 days of housing plus fees and deposit. End cash assumes wages have cleared and the deposit is still held. Savings are take-home wages plus the full stipend less total cost, assuming a full deposit refund. These snapshots do not track shortfalls between paydays.
- Trips are manual, unverified estimates. Check your local agency's timetable separately. No route API, scraping, location collection or arbitrary listing requests. Opening an optional link visits the external site.
- Edits stay in localStorage on this browser and origin, accessible to anyone using that profile. Clear site data to reset. Avoid shared devices and sensitive URLs.

## Development

Plain JavaScript, native dialogs and CSS Grid keep the app portable. Pure calculations in model.js run unchanged in the browser and Node. Run `node --test` with Node 22+ for model tests.

For optional browser tests, leave the server running. In a Python virtual environment run `python -m pip install playwright`, then `python -m playwright install chromium` and `python smoke.py`. Set CHROMIUM_PATH to use a preinstalled compatible binary. The suite uses disposable browser contexts at 390 and 1280 pixels.

See [DESIGN.md](DESIGN.md) for the visual system. With the local server running, run `python screenshots.py` at the repository root to regenerate both themes of the landing page images from the demo planner. Check image dimensions in index.html after layout changes.

## Roadmap

Consider opt-in AI provider support and morning alerts only after explicit approval. Add separate lease dates, a paycheck calendar and optional timetable imports for agencies that permit GTFS reuse. Keep scheduled times distinct from observed trips and manual estimates.

## License

[MIT License](LICENSE) © 2026 Bryce Biyeba.

## Local backups

Choose **Export JSON** below the shortlist to download the plan and all listings, including filtered listings. Keep this file private. **Import JSON** validates the entire backup before asking to replace the current plan. Existing unversioned records migrate to version 1 under the same waypoint-v1 key. If stored data is unreadable or from an unsupported version, the session stays in memory to protect the original. Export before closing that tab. Quota errors also leave edits in memory.

Commute totals estimate two typical one-way trips per weekday. Walking is already included. Delay is excluded. Unknown one-way time leaves the total blank. See [AUDIT.md](AUDIT.md) for benchmarks and tradeoffs.
