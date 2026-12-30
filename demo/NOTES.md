# Demo notes

How the app behaves, as read from the source and clicked through in Chromium. The app itself is unchanged.

## Screens and controls in the video

| Screen | Control | Selector |
|---|---|---|
| Landing page (`index.html`) | Open Waypoint, hero button | `.hero .cta` |
| Planner (`app.html`) | Date range | `#headline` |
| | Earnings summary: workdays, gross pay, take-home, stipend, total income | `#income` |
| | Edit plan | `#configure` |
| | Shortlist toolbar | `.toolbar` |
| | Sort | `#sort` (`cost`, `minutes`, `move`) |
| | Add listing | `#add` |
| | Listing rows | `#cards article`, name in `h3` |
| | Move-in cash in a row | `article .move` (`.negative` adds "Shortfall") |
| Internship plan dialog | Fields | `#fields [name=start]`, `end`, `rate`, `hours`, `percent`, `stipend`, `timing`, `cash`, `daily` |
| | Save changes | `.form-actions button:last-child`, or Enter |
| Housing details dialog | Enter manually (off camera) | `#manual` |
| | Fields | `#fields [name=name]`, `rent`, `utilities`, `fee`, `deposit`, `bath`, `mode`, `minutes`, `delay`, `walk`, `transfers`, `fare` |
| What if? dialog | Open | `#scenario` |
| | Listing | first `select` in `dialog[open]` |
| | Stipend arrival | `dialog[open] [name=timing]` |
| | Results | `dialog[open] [role=status]` |

## What the app shows for the demo data

Plan: June 14 to August 27, 2027, $30/hour, 35 hours/week, 78% take-home, $1,500 stipend, $2,400 starting cash, $22/day living costs. That gives 55 workdays, $11,550 gross, $9,009 take-home and $10,509 total income.

| Listing | Rent | One way | Total cost | Move-in cash, stipend before move-in | Move-in cash, stipend with first paycheck | Savings |
|---|---:|---:|---:|---:|---:|---:|
| Maple Court Room | $780 | 48 min bus | $4,275 | $1,250 | **-$250, Shortfall** | $6,234 |
| Linden Street Flat | $1,060 | 24 min rail | $4,785 | $2,220 | **$720** | $5,724 |
| Harbor Row Studio | $1,420 | 12 min walk | $5,475 | $1,610 | $110 | $5,034 |

Maple has the lowest rent and total cost, but its $1,560 deposit and $250 fee make it the most expensive on move-in day. `record.py` stops if the app shows anything other than the numbers filmed.

## Which "what if" changes are visible

| Change | Move-in cash | Savings |
|---|---|---|
| Stipend arrival, before move-in to first paycheck | Falls by the whole stipend | No change |
| Stipend amount | Changes only if it arrives before move-in | Changes |
| Monthly rent | Changes | Changes |
| Hourly pay or hours per week | No change | Changes |
| Daily living | No change | Changes |

Stipend arrival is the clearest: one control moves move-in cash by $1,500 and turns the cheapest room into a shortfall.

## What the app does not support

- What if? has no commute field. Commute minutes never affect money anywhere in the app. Only the round-trip fare does. The video shows the commute trade-off by comparing listings.
- What if? handles one listing at a time and goes back to the saved plan when the listing changes, so stipend arrival is picked again for the second listing.
- What if? never saves.
- There is no way to mark a listing as chosen. The video sorts by "Most cash at move-in", which puts Linden first.
- There is no field for employer, city or student name.
- There are no live routes, and no listing data from other sites apart from a lottery name lookup for NYC Housing Connect.
- A first visit shows three sample listings. There is no "start empty" button.

## What happens off camera

- The three sample listings are removed with their own Remove buttons before filming.
- Take-home percentage, starting cash, living costs and "Stipend arrival: Before move-in" are set before scene 3. That scene films dates, pay, hours and stipend being typed.
- The Add listing dialog opens on an import panel that names real services. The recording cuts past it to the manual form with the listing name already filled in.
- Listings 2 and 3 are filled in off camera through the same form. Saving them is filmed.
- Before scene 8, "First paycheck" is saved to the plan so the shortlist matches the what-if result.
- The author credit in the footer is kept out of frame.
- Native dropdown menus are drawn outside the page and cannot be captured. The cursor clicks the dropdown and the value changes in place.
- The cursor and click ring are added by `record.py` in the recording browser only.
