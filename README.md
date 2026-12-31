# Rackfirst

Rackfirst fits a metal shop's open parts onto the leftover sheet and plate it already owns, and lists what new sheet is still needed. It is a web app for shops of 3 to 20 people that keep a rack of odd pieces.

1. Put leftovers on the rack: type sizes, paste a list, load a DXF, or take a phone photo with a sheet of paper on the piece.
2. Add jobs: DXF drawings or typed sizes, quantity, material, grain.
3. Press "Plan the week". All open parts are fitted on all matching pieces, then on new sheet.
4. Print cut tickets, labels and the order list. Download a DXF of each layout for the cutting program.
5. Mark a layout as cut. The parts count as done, and the useful leftover goes back on the rack with a new code. Undo puts it all back.

## Run it
With Docker: `docker compose up --build`, then open http://127.0.0.1:5246.

Without Docker, on Node 24:

```sh
npm ci
npm run build
npm start          # http://127.0.0.1:5246
```

Press "Look around a sample shop" for a made-up shop with a finished plan. `npm run seed` makes a sample account and prints how to sign in. Settings are in `.env.example`, and none is needed on your own computer.

- **Usage data:** none is sent. The scripts switch off the web framework's own reporting.
- **Health check:** `GET /api/health`.
- **Database:** one SQLite file in `DATA_DIR`. Migrations run at start, or with `npm run migrate`.
- **Email:** without `SMTP_URL`, messages wait in the outbox. Read them with `npm run outbox`.
- **Payment:** without the Stripe settings no money can be taken, and free trials don't end.

### Backup and restore
`npm run backup` writes a copy of the database and the uploaded files while the app runs. To restore, stop the app, put the copy's contents in an empty `DATA_DIR`, and start it again. Keep copies on another machine, and try a restore before you need one.

## Tests
```sh
npm test                                # engine and API
npx playwright install chromium         # once
npm run test:e2e                        # full journey, laptop and phone, with axe
```
`PW_CHANNEL=chrome npm run test:e2e` uses an installed Chrome instead.

## How well it works
All figures come from the programs in `bench/`. The raw output is in `docs/results/`.

### Does using the rack first save sheet?
Six made-up weeks: about 61 parts each from public shapes, and a made-up rack of 16 pieces (rectangles, L shapes, cut corners, round bites). The shapes in these weeks were set aside before design and scored twice: on 2026-12-31 at 15:44, and again at 18:30 with the final program. The table shows the second run.

| | New sheets | Parts from the rack |
|---|---|---|
| New sheet only | 19 | 0 of 366 |
| By tape: each part as a box, on the largest rectangle in each leftover | 14 | 195 of 366 |
| **Rackfirst** | **11** | **259 of 366** |

It used one sheet less than the tape method in 3 of the 6 weeks and the same number in the other 3. This is a small, made-up test. A real rack will give other numbers. Between the two runs one collision bug was fixed and the choice of which leftover to keep was changed. The first run also needed 11 sheets, with 262 parts from the rack. Nothing in the fitting was changed after the second run.

### How tight are the layouts?
Ten public strip sets, average share of the metal used:

| | Time per set | Metal used |
|---|---|---|
| Deepnest-next, free | 300 s | 73.3% |
| **Rackfirst**, median of 3 runs | 60 s | **85.3%** |
| Lapas | 300 s | 86.1% |

The other two rows are from [Lapas's published benchmark](https://lapas.io/benchmarks/) (version 1.1, CC BY 4.0). The computers differ, so the times can't be compared exactly.

Fifty public puzzles with a known best answer, scored once:

| | Sheets |
|---|---|
| Known best | 289 |
| **Rackfirst** | **375** |
| One pass, largest part first | 425 |
| Each part as a box | 543 |

Rackfirst reached the best answer in 1 of the 50. These puzzles fit with almost no waste, so they are much harder than a normal week.

### How close is a photo?
300 simulated photos for each paper size, pieces from 18 to 61 inches across. The largest error at any corner, in mm:

| | Half under | 9 of 10 under | Worst |
|---|---|---|---|
| Letter paper, taps alone | 18.7 | 64.1 | 167 |
| **Letter paper, edges found** | **0.3** | **2.1** | **8.4** |
| Letter paper, one side by tape | 0.4 | 0.8 | 8.4 |
| Ledger paper, edges found | 0.3 | 1.5 | 10.4 |

**These are simulations. No real photo has been measured yet.** Real plate is rusty, shiny and not quite flat. A zoomed photo without lens data can be off by about 1/8 inch over 36 inches. So the app asks for one side by tape, and won't save while tape and photo disagree by more than 1/4 inch or 1.5%, whichever is larger.

### Drawings
36 public sample DXF files were read without a crash. Binary DXF is refused with a plain message.

## What it doesn't do
Machine code, lead-ins, bevels, common-line cutting, bar and tube. It has not been tried in a real shop, and its DXF files have not been opened in a commercial cutting program. A person must check every layout before cutting.

## How it is built
- `src/engine/`: plain TypeScript with no web code. `dxf` and `contour` read drawings, `nest` and `fill` place parts, `plan` runs the week, `leftover` finds what is worth keeping, `photo` and `camera` measure pieces, and `check` is a separate program that tests every layout.
- `src/product/`: rack, plans, cut and undo, PDFs and lists.
- `src/server/`: accounts, workspaces, files, billing and mail.
- `src/app/`, `src/client/`, `src/ui/`: website and app screens.

The method that lets parts overlap and then pushes them apart follows the idea in Gardeyn, Vanden Berghe and Wauters (2025). The code is our own. Data and licences are in `DATA_LICENSES.md`.

## Licence

Copyright (c) 2026 Ahmad Kashif. AGPL-3.0, see `LICENSE`: if you host a changed version for others, you must share your changes. Fonts, data and packages by others keep their own licences, listed in `DATA_LICENSES.md`.
