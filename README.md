# Waypoint

[Waypoint](https://waypoint-bryce.vercel.app/) helps interns compare housing by the cash they need on move-in day, the hours they’ll spend commuting and the savings they expect to keep.

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="overview-dark.png">
  <img src="overview-light.png" alt="Waypoint compares Cedar House, Parkside Flats and Juniper Lofts. Juniper has the shortest trip but leaves a $330 move-in shortfall.">
</picture>

## Can you afford the move?

Monthly rent tells you little about what’s left after taxes, fees and travel. A stipend can cover a deposit only if it arrives in time. And the cheapest room might cost you an extra half hour on the bus each day.

## What you can do

- Set internship dates, hourly pay, weekly hours, take-home percentage, starting cash, living costs and stipend timing.
- Add a listing manually or review suggestions from a link or pasted description.
- Filter for a private bath, sort by cost, commute or move-in balance, and expand a listing’s cost breakdown.
- Compare estimated travel hours and savings. Export or restore the plan and shortlist as JSON. Restore accepts files up to 10 MiB.

## One internship, three rentals

The fictional demo runs June 7 through August 27, 2027. At **$25/hour** for **40 hours/week** over **60 weekdays**, gross pay is $12,000. Keeping 78% gives $9,360 in take-home pay. A $1,800 stipend on the first paycheck brings total income to $11,160.

You start with $2,400 and spend $24 per calendar day outside housing and commuting. The table shows typical one-way trips and cash **left** after move-in costs.

| Listing | Rent/mo | Trip | Expenses | Move-in cash | Savings |
|---|---:|---:|---:|---:|---:|
| Cedar House | $950 | 42 min | $5,209 | $720 | $5,951 |
| Parkside Flats | $1,120 | 26 min | $5,641 | $450 | $5,519 |
| Juniper Lofts | $1,450 | 13 min | $6,250 | −$330 | $4,910 |

Choosing Parkside over Cedar saves 32 hours over 60 round trips. The displayed expenses differ by $432 because Waypoint rounds each total separately. Juniper is a 13-minute walk, yet its deposit, fees and first 30 days of housing total $2,730. You need another $330 before payday.

[Try the planner](https://waypoint-bryce.vercel.app/app.html). Under **Edit plan**, change **Stipend arrival** to **Before move-in** and select **Save changes**. Juniper’s move-in balance rises to $1,470 while projected savings stay at $4,910. The [golden test](golden.test.js) checks the original figures.

## Run locally

The live demo is public. Cloning requires access to this private GitHub repository. With Git and Python 3 installed, run these commands in a terminal with GitHub credentials configured.

```sh
git clone https://github.com/bbbiyeba/waypoint.git
cd waypoint
python3 -m http.server 8000 --bind 127.0.0.1
```

If you use GitHub in a browser, select `main`, choose **Code → Download ZIP**, extract it and run the same server command inside the extracted folder.

Open [the landing page](http://127.0.0.1:8000/) and select **Open Waypoint**, or go [straight to the planner](http://127.0.0.1:8000/app.html). Use the server so the browser can load native JavaScript modules.

## Run the tests

Leave the server running. In a second terminal at the repository root, use Node.js 24 for the unit tests covering projections, parsing and saved data.

```sh
node --test
```

For the Chromium smoke tests, use Python 3.12 with virtual environment support. On macOS or Linux, run the following from the same directory.

```sh
python3 -m venv .venv
. .venv/bin/activate
python -m pip install playwright==1.56.0
python -m playwright install chromium
python smoke.py
```

On Linux, use `python -m playwright install --with-deps chromium` if system libraries are missing. To use an existing compatible Chromium instead of downloading one, skip the browser install and run `CHROMIUM_PATH=/path/to/chromium python smoke.py`.

The suite checks edits, validation, persistence, filtering and sorting at 390 and 1280 pixels, then exercises listing imports in both color schemes. [GitHub Actions](.github/workflows/checks.yml) runs the unit and smoke suites on pushes and pull requests.

## How it works

```text
Link or text → import.js → review form
Manual input ────────────→ review form
Save → app.js → storage.js → localStorage
              → render.js ↔ model.js
```

- `index.html` introduces the planner. `app.html` hosts the dashboard and forms. Both use `style.css`.
- `state.js` provides the demo listings and form field definitions. `app.js` handles edits and events.
- `import.js` suggests fields. `storage.js` validates backups and migrates older records.
- `render.js` displays the shortlist using the date, income, cost and commute functions in `model.js`.

See [DESIGN.md](DESIGN.md) for the visual system and [AUDIT.md](AUDIT.md) for measurements and tradeoffs.

## Design decisions

**No compilation.** Native modules, HTML dialogs and CSS Grid let a static server run the app without a framework or package installation.

**Local storage.** Plans stay in this browser profile on this site. Anyone sharing that profile can see them. Export a backup before clearing site data or changing devices. Keep listing links and backup files private.

**Money.** The model keeps fractional values during calculations and rounds displayed USD to whole dollars. It prorates monthly housing over 30 days. Expenses include housing, fees, round-trip fares and daily living costs. Savings assume a full deposit refund. End cash treats the deposit as still held and excludes any stipend due after the internship.

**Listing sources.** For supported NYC Housing Connect links, only the numeric lottery ID goes to [NYC Open Data](https://data.cityofnewyork.us/d/vy5i-a666). A lottery deadline does not establish lease availability. Other URLs are parsed locally. Waypoint does not scrape Airbnb or Furnished Finder. Paste a description and choose **Extract text locally**, or enter details manually. Verify suggestions before saving.

## Screenshot import

Choose Add listing, then select a screenshot. Review the recognized English text, correct any errors and select Extract text locally to refresh suggestions. Only saved fields enter the plan. Clear, cropped text works best. Recognition can miss digits or misread labels. Manual entry remains available.

The first scan loads a same-origin Tesseract.js 6.0.1 worker, the 6.1.2 LSTM core and English data from @tesseract.js-data/eng 1.0.0. See [OCR notices](OCR-NOTICES.txt). The adapter uses the pinned worker protocol directly so cancellation can terminate startup. Rerun smoke.py when upgrading those assets.

## Cash flow

Choose **Cash flow** on a listing to see the running balance. Choose **Edit payment dates and amounts**, select one payment type, adjust the dates or split the total across rows, then save that category. **Use estimates** immediately resets the selected category. Leave an unknown date blank. The editor is per listing. It saves in this browser and travels with JSON backups.

Estimates assume move-in on the first internship day, rent and utilities every 30 days, deposit and fees once, pay every 14 days with the remainder on the final day, and daily living and weekday travel costs. Earlier stipends are estimated one day before move-in. A first-paycheck stipend follows the earliest paycheck. After-internship stipends stay outside the term unless explicitly dated. Same-day expenses clear first. A deposit remains held. The timeline rounds cumulative earnings and housing to cents. It leaves the original comparison card calculations unchanged.

Schedules replace estimates for a category. If totals change later, review the flagged categories. Missing dates or costs and mismatched totals produce a partial projection. The end balance is unavailable until resolved. The timeline supports stays up to 1,096 days and 120 payments per category.

## Local photos

Save a listing and choose Edit to add or delete up to four photos. Re-encoded JPEGs stay in IndexedDB on this browser profile. Photo changes take effect immediately. JSON backups exclude images. Removing a listing, replacing the plan or clearing site data removes its photos. Anyone using the same browser profile can view them.

## Limits

- Each weekday counts as a workday and a round trip. The model does not adjust for holidays, remote days or overtime premiums. Take-home pay is your estimate.
- Commute times are manual. Total hours include walking and exclude possible delays. There is no live route lookup.
- A missing rent, recurring cost, fee, deposit or fare leaves financial projections blank. Enter zero only for confirmed zero costs.
- The timeline models estimated cash movements. It does not verify bank transactions or predict the order of same-day transfers.

## Roadmap

Ideas for future work include separate lease dates and optional transit timetable imports. None are implemented.

## License

[MIT License](LICENSE) © 2026 Bryce Biyeba.
