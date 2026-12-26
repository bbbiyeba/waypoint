# Waypoint

A local internship relocation planner. Compare the cash needed to move into a rental with the savings you expect to keep after your internship.

## Run

From this directory, run `python3 -m http.server 8000 --bind 127.0.0.1` and open http://127.0.0.1:8000 in a modern browser. No build, account or API key required.

1. Choose **Edit plan**. Set inclusive dates, pay, estimated take-home percentage, net stipend and when it arrives. Enter starting funds and daily expenses excluding housing and commuting.
2. Replace the fictional examples or choose **Add listing**. Enter an optional HTTP(S) link, costs and a typical one-way trip including walking and transfers. Possible delay extends the upper estimate.
3. Compare total cost, travel time and move-in cash. Try switching the stipend from first paycheck to before move-in. A negative move-in balance means you need additional money up front.
4. Expand **Cost breakdown** to check the components. Use the private bath filter and sort controls to narrow the shortlist.

## Model and limits

- Each Monday through Friday counts as one commute and one fifth of weekly hours. Holidays, remote days, overtime premiums and payroll delays are outside this model.
- Rent and recurring charges are prorated over a 30-day month. Total cost includes these charges, one-time fees, round trips and everyday expenses. Figures display rounded USD.
- Up front you pay up to 30 days of housing plus fees and deposit. End cash assumes wages have cleared and the deposit is still held. Savings are take-home wages plus the full stipend less total cost, assuming a full deposit refund. These snapshots do not track shortfalls between paydays.
- Trips are manual, unverified estimates. Check your local agency's timetable separately. No route API, scraping, location collection or automatic listing requests. Opening an optional link visits the external site.
- Edits stay in localStorage on this browser and origin, accessible to anyone using that profile. Clear site data to reset. Avoid shared devices and sensitive URLs.

## Development

Plain JavaScript, native dialogs and CSS Grid keep the app portable. Pure calculations in model.js run unchanged in the browser and Node. Run `node --test` with Node 20+ for model tests.

For optional browser tests, leave the server running. In a Python virtual environment run `python -m pip install playwright`, then `python -m playwright install chromium` and `python smoke.py`. Set CHROMIUM_PATH to use a preinstalled compatible binary. The suite uses disposable browser contexts at 390 and 1280 pixels.

## Roadmap

Add separate lease dates, a paycheck calendar and optional timetable imports for agencies that permit GTFS reuse. Keep scheduled times distinct from observed trips and manual estimates.

## License

[MIT License](LICENSE) © 2026 Bryce Biyeba.
