# Waypoint audit

Baseline d3b40f3 on review/design-import. Line references below use that revision.

## Findings in impact order

1. **High — storage and rendering.** app.js 16–17 accepts any parsed value. A corrupt record can crash startup. Lines 126–139 interpolate supposedly numeric data into HTML before replacing it. Names, notes and amenities already use textContent. Validate the whole record before use, remove redundant interpolation, and preserve unreadable data. Lines 92–96 already catch quota errors. Keep edits in memory, report failures and allow backup.
2. **High — recovery.** app.js 3,16,93 uses a key suffix without a payload version. Add a schema marker, migrate the existing plan and homes without filling unknowns, and validate JSON before confirmed replacement. Never overwrite a newer schema.
3. **Medium — date and money contracts.** model.js 1–12 works in UTC, counts inclusive weekdays and handles weekends and leap days. Date.parse silently rolls some impossible dates forward. Validate calendar inputs. Lines 15–25 prorate by 30 even across month boundaries. Only the early stipend affects move-in, late stipend affects closing and all stipends count toward savings. Fractional cents occur in both wages and housing. Rounding intermediate values or changing operation order can change sorting and displayed dollars. Keep existing arithmetic until a rounding policy is approved. Zero is valid. Missing costs must stay outside estimate (app.js 115).
4. **Medium — repeated work.** app.js 66,92–178 combines forms, persistence, DOM construction and listeners. Typing clears all validation messages but does not render the dashboard. A listing save replaces even unchanged cards and income. Separate modules, reuse unchanged projections and nodes, and coalesce redundant validation without delaying form submission.
5. **Medium — link handling.** import.js 2–6,51–75 rejects credentials and non-web URLs. Only exact NYC origins and numeric rental IDs reach the fixed endpoint. There is already an 8.5s timeout and redirect protection. Preserve URL parser normalization for legacy links, cache successful lookups briefly and deduplicate pending requests. Keep retry explicitly user-triggered via Read link. Unsupported sites must remain local.
6. **Low — delivery.** index.html 22–88 already has dimensions, responsive sources and five lazy images. Optimize PNGs losslessly. No retired theme files or switches remain. app.js 126–129 still writes placeholder route and bath markup twice. Remove it. Keep responsive, print-independent and state-specific rules unless proven unused.
7. **Coverage.** model.js term and estimate and import.js listingURL, fromDescription and fromLink each have direct tests. Nested suggest has indirect tests only. Missing cases include rollover dates, same-day pay, month ends, fees, utilities, conflicting hints, malformed escapes, missing records, retries, storage and the full demo. Add tables and run tests in CI.

## Baseline measurements

11 unit tests and all six smoke cases passed. Added a golden scenario and ran 12 tests successfully before editing production files. Playwright captured 16 states at each combination of 390/1440px and light/dark. Editing one rent field rebuilt nothing during input. Saving once replaced four of four articles and five income values in the four-listing fixture.

Local Chromium, Lighthouse 12 default mobile and desktop preset, one run per page and device, performance / accessibility / best practices. All four runs scored 100 / 100 / 100. These are lab observations, not a guarantee of field performance.

Bytes before compression over HTTP: index.html 8389, app.html 3392, style.css 12468, app.js 11947, model.js 1240, import.js 5047, 14 PNGs 901317.

## Final measurements

Same Lighthouse setup. Each entry is performance / accessibility / best practices.

| Page | Desktop before | Desktop after | Mobile before | Mobile after |
|---|---|---|---|---|
| index.html | 100/100/100 | 100/100/100 | 100/100/100 | 100/100/100 |
| app.html | 100/100/100 | 100/100/100 | 100/100/100 | 100/100/100 |

The first module build showed 0.363 desktop layout shift and performance 83. Loading the entry module from the head with render blocking removed that regression in Chromium. Validate on other browsers before drawing broader conclusions.

Final bytes: index.html 8389, app.html 3561, style.css 12429, app.js 6839, model.js 1812, import.js 5732, render.js 5844, storage.js 2429, state.js 1650. The 14 losslessly compressed PNGs total 644242 bytes (28.5% smaller). These are disk sizes, not the amount downloaded on first paint. Recompress regenerated images with ZopfliPNG and compare decoded pixels.

21 tests pass. Node reports 100% line, branch and function coverage for model.js and import.js. All six browser smoke cases pass. Typing still causes zero dashboard renders. Saving a rent edit calls render once but replaces only the edited article and zero income values, measured by tracking connected DOM nodes. Validation is cleared once after an error instead of scanning fields on every input. No timer is needed on the save path.

No change to the money rounding policy, weekend rules, deposit refund or stipend formulas. Manual trips count twice per working day, without adding the optional delay or double-counting walking. The two backup controls in the footer and trip totals are the intentional additions.
