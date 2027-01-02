# Status

Version 0.1, 2027-01-02. Each acceptance criterion in `docs/PRODUCT.md`, with its proof.

| # | What must be true | Proof |
|---|---|---|
| 1 | No layout breaks a rule, and a separate checker proves it | `tests/unit/parts.test.ts`, "the checker catches each kind of fault"; `tests/unit/nest.test.ts`, 20,000 random pairs against exact area; `src/engine/check.ts` runs on every plan |
| 2 | Real drawings are read, and what can't be used is named | `tests/unit/parts.test.ts`, the DXF tests; 36 public sample files read without a crash |
| 3 | Parts fit on L-shaped, notched, holed and traced pieces | `tests/unit/nest.test.ts`, "sticking out of an odd piece is always seen"; the browser journey, with a piece from a photo |
| 4 | A photo gives an outline within a measured error | `docs/results/photo-letter.txt` and `photo-ledger.txt`; `tests/unit/photo.test.ts`. Simulated photos only |
| 5 | Rack first costs less new metal than new sheet or the box method | `docs/results/rack-held-final.txt`, the final program: 11 sheets, against 14 and 19. `rack-held.txt` is the first run, with the same totals of sheets |
| 6 | Good nests, measured on public sets | `docs/results/strip-60s.txt` and the two `sheets-` files |
| 7 | The rack stays true: cut, undo, who and when, no piece used twice | `tests/api/rack.test.ts`, from "a plan uses the rack" to "a leftover that was cut again blocks the undo of its parent" |
| 8 | Tickets, labels, DXF and order list come out | `tests/api/rack.test.ts`, "papers and files: PDFs open, the DXF reads back, the order adds up"; `docs/screenshots/ticket.webp` |
| 9 | A stranger can use it, on phone and laptop, by keyboard | `tests/e2e/journey.spec.ts`, at both sizes, with axe on 14 app screens and every open page |
| 10 | One shop never sees another's data | `tests/api/isolation.test.ts`, every address with an id |
| 11 | 100 parts on 40 pieces in under a minute, with progress and cancel | `tests/unit/words.test.ts`, "100 parts on 40 pieces are planned in under a minute"; `tests/api/rack.test.ts`, "a plan can be cancelled, and only one runs at a time" |

## Test results

On 2027-01-02:

- Engine and API: 148 passed, 0 failed, in 20 files.
- Browser, laptop and phone, with axe: 16 passed, 0 failed.
- Build and sample account ran. The backup last ran on 2026-12-31.

`tests/unit/choices.test.ts` and `tests/api/choices.test.ts` go through what a person can pick: shapes and corners, paper sizes, drawing units, grain, flipping, shop units, currencies and photo types.

On 2026-12-31, production build, Lighthouse on a simulated phone, on a busy machine: home 98 to 100, how it works 91 to 96, pricing 83 once and then 95 to 98. Accessibility 100 on all three. The home page is 242 KB.

## Limits

- No shop has used it yet.
- No real photo has been measured. The errors in the README are from drawn pictures. Try the photo tool on real, dirty plate before you rely on it.
- The DXF files have been read back by our own reader only, not opened in a commercial cutting program.
- The rack test is small: six made-up weeks, and in three of them the tape method did as well. It was scored twice, on 2026-12-31 at 15:44 and 18:30, because a collision fault was fixed and the choice of leftover changed in between. Both runs needed 11 sheets; parts from the rack were 262, then 259 of 366.
- On 50 puzzles that waste nothing, it found the best answer in 1.
- The sample's sheet prices are made up. Its price for 304 stainless 11 ga, $610 for 120 x 48, is below the two public prices we found.
- The days of the sample follow the US federal holidays. Your own due dates can be any day.
- Two plans for the same week can differ a little, because the search has a random start.
- Stripe and outgoing mail were tested with stand-ins, not with live accounts.
- The Docker file has not been built for this product.

## Before launch, for the owner

- [ ] Lawyer's review of `/privacy` and `/terms`. Both are drafts.
- [ ] Trademark search for "Rackfirst". It is a working name.
- [ ] `AUTH_SECRET`, `APP_URL`, `CONTACT_EMAIL`, `SMTP_URL`, `MAIL_FROM`, and the Stripe keys and two prices. Without the Stripe keys no money can be taken, and free trials don't end.
- [ ] Ten real pieces measured by photo and by tape, and one layout opened in the shop's own cutting program.
- [ ] A server with daily backups.
