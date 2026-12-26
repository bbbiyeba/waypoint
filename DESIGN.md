# Waypoint design

## Reference study

Playwright captured full pages with reduced motion at 1440 × 900 and 390 × 900 in both system schemes. Measurements below are CSS pixels. Whitespace estimates describe the first viewport by eye, including margins and spaces between elements. The reference captures stay outside the product.

### [PackApp](https://packapp-site.vercel.app/)

- Heavy, wide Archivo. Desktop hero 104/102 in a 760px block, sections 72/73, text 17/26 and navigation 15/23. At 390 the first two sizes drop to 42 and 36. Short headline lines leave roughly two thirds of the desktop hero open and about half on mobile.
- A roughly 1064px editorial grid pairs a 524px headline column with a few lines of description. The phone has 20px gutters. A 900px introduction leads into sections up to 1351px tall, with around 170px of top breathing room in the first feature.
- One hot accent fills the introduction in both themes, then recurs in small section labels and product details against light or dark neutrals. Phone shots have rounded 43px corners and a distinct cast shadow. Fine rules separate list entries.
- Small links sit between brand and status on desktop and disappear on mobile. A very large wordmark ends the page below a slim row of links.

### [Realm](https://realm.computer/)

- Inter, tighter medium-weight headings. Desktop title 66/70, section heads 48/53, lead 20/28 in a 600px column (about 55 characters). Phone sizes are 40/42, 32/35 and 17/25.
- A 64px navigation bar leads to a centered introduction. Roughly half the first desktop screen and a third on mobile are open space. Wide product images use a 1120px content area. Later alternating rows leave around 140px between sections, often 88px on phones with 16–32px gutters.
- One blue action color on neutral surfaces, with more hues in screenshots. Images sit in subtly rounded panels (roughly 12–20px visually), sometimes cropped, with soft depth around the product rather than strong borders. Dark mode changes the surrounding canvas and imagery together.
- Compact brand, links and a clear primary action. Small footer links wrap below a final call to action on narrow screens.

## Waypoint rules

Use the system sans throughout. Make the question and actual product the first things a visitor sees. Keep paragraphs under 60ch and feature copy near 38ch. Pair each decision with a screenshot that explains it. Stack text before images on mobile. Use a narrow rule and flat matte instead of decorative shadows. Keep amounts aligned and mark shortfalls in words. The app uses a single reading order in both themes.

The following tokens live in style.css. Color pairs are light / dark, selected by prefers-color-scheme.

| Token | Value |
| --- | --- |
| --page | #fafafa / #111111 |
| --surface | #ffffff / #1b1b1b |
| --matte | #eeeeee / #262626 |
| --ink | #181818 / #f7f7f7 |
| --muted | #595959 / #bdbdbd |
| --accent | #5936cc / #bba7ff |
| --on-accent | #ffffff / #171717 |
| --line | #dedede / #404040 for decorative rules |
| --control | #858585 / #858585 for input boundaries |
| --rule | 1px solid var(--line) |
| --caption, --small, --body, --lead | 13, 14, 16, 18–21px |
| --section, --display | 32–52, 48–92px |
| --xs, --sm, --md, --lg, --xl, --space | 4, 8, 16, 24, 40, 64–120px |
| --radius, --frame | 8, 16px |

Use violet for actions, focus, and the numbers that drive decisions. A warning must remain recognizable in grayscale. Use 3px focus outlines with clearance. Core interactive targets have at least 40px height. Tabular figures and right alignment make differences easy to scan. On small screens bring each label back next to its amount. No animation is necessary.
