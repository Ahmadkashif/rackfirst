# Market for Rackfirst

Seen on 2026-12-31 unless a line says otherwise. Prices are what the sites showed that day. "Our estimate" means nobody measured it.

## Who buys
The owner or foreman of a shop with 3 to 19 people that cuts sheet or plate and keeps leftovers.

US establishments with 1 to 19 employees, from [County Business Patterns 2023, US Census Bureau](https://www.census.gov/programs-surveys/cbp.html):

| Trade | NAICS | 1 to 19 staff | All sizes |
|---|---|---|---|
| Structural metal | 332312 | 2,175 | 3,434 |
| Plate work | 332313 | 1,052 | 1,726 |
| Sheet metal work | 332322 | 3,044 | 4,652 |
| Ornamental metal | 332323 | 2,339 | 2,827 |
| **Together** | | **8,610** | **12,639** |
| Machine shops, some of which cut plate | 332710 | 14,284 | 17,156 |

Not every one of the 8,610 keeps a rack worth planning. If half do, that is about 4,300 shops in the US (our estimate). At $39 a month and 5% of them, that is 215 shops and about $100,000 a year. This is a good small business, not a big one. Canada, the UK and Australia add to it.

## What they do now
They walk to the rack, or they buy a sheet. Shops with a laser or plasma often have a nesting program that came with the machine. It plans a job on the sheet it is given.

## Rivals

| Product | Price | Leftovers | Source |
|---|---|---|---|
| Lapas | free with 5 exports a month; Pro $49 a month or $468 a year | On every plan. Suggested, not used first. A piece you enter by hand must be a rectangle. No labels or codes. One job at a time. | [lapas.io](https://lapas.io) |
| Yieldcut | $49 a month, 14-day trial | A material bank feeds the next job in the same material. Job files are deleted after 24 hours. | [yieldcut.com](https://yieldcut.com) |
| SheetNest | $29 a month or $290 a year, Windows | Cuts the unused area off as a piece. No rack list described. | [sheetnest.io](https://sheetnest.io) |
| Nest&Cut | $25, $35 or $45 a month at launch prices | Not checked in depth. | seen on its price page |
| CutNest | $50 once | none described | its own comparison page, dated 15 October 2026 |
| ProNest LT, OptiNest Pro, NestFab | from $3,898, $3,745, $2,925 once | full stock modules at the high end | the same comparison page |
| Deepnest, SVGnest | free | none | the same comparison page |

NestCloud was reported at $224.99 a month for remnant tracking. We did not open its page, so check it before you quote it.

**Where we are better, for one group.** A shop that already has a cutting program and already has a full rack:
1. An odd piece that no program made goes in with one phone photo, or as an L, a slant, a triangle or a round.
2. All open jobs are fitted on all pieces at once, and the rack is used first.
3. The answer is an order list in money, next to the cost of new sheet alone.
4. Labels with a code, bad areas, heat numbers that follow the leftover, and true undo.

**Where they are better.** Lapas packs slightly tighter in its own published test (86.1% against our 85.3%, on different computers), and has a free plan. Lapas and Yieldcut write files closer to the machine and quote jobs. We don't.

## Price
![Our estimate of revenue at five prices](demand.svg)

| Price a month | Of 100 shops that finish a first plan, how many stay | Revenue a month | Why |
|---|---|---|---|
| $9 | 40 | $360 | Nobody asks. But shops doubt a tool this cheap, and support costs the same. |
| $19 | 32 | $608 | The owner pays without a second thought. |
| **$39** | **22** | **$858** | Below Lapas and Yieldcut. One saved sheet of stainless pays for a year. |
| $69 | 11 | $759 | Above the rivals, who also nest for the machine. |
| $119 | 4 | $476 | Needs a sales call. |

All of these shares are our estimate. Nothing here was measured with buyers. The first 20 trials will tell more than this table.

**Chosen:** Bench at $19 for up to 75 pieces and 3 people, Shop at $39 for up to 3,000 pieces and 25 people. 30 days free, because a rack takes a week to enter and the proof comes with the second order.

**"One saved sheet pays for a year"** is true only if the sheet costs more than $468. That fits a 4 x 10 sheet of 11 gauge stainless at our sample price of $610. It does not fit mild steel at $248. Say it with that condition.

## Cost to serve one shop (our estimate)
| | a month |
|---|---|
| Computing: a plan uses one processor core for up to a minute, so 20 plans are 20 minutes | $0.20 |
| Storage and backup, 1 GB | $0.10 |
| Email | $0.05 |
| Card fees on $39, at about 3% plus $0.30 (check Stripe's current price) | $1.50 |
| Support, 10 minutes at $40 an hour | $6.70 |
| **Together** | **about $8.55** |

One server with 4 cores can carry a few hundred shops. Monday mornings are the peak, and plans wait in line.

## The first 100 customers
**Where they gather:** the r/metalfabrication, r/Welding and r/Machinists boards on Reddit; Practical Machinist and WeldingWeb forums; Facebook groups for fabrication shop owners; local steel yards and sheet suppliers, who know every shop; FABTECH. Read each board's rule on self-promotion first.

**First 10:** shops within an hour's drive. Go there with a phone and a ream of paper, and enter their rack with them. Each visit also tests the photo tool on real, dirty plate, which we have not done.

**Message to a shop, for the owner to send:**

> Hi, I built a small program for shops with a full leftover rack. You take a phone photo of each odd piece with a sheet of paper on it. Then it fits this week's parts on the rack first and tells you what sheet you still have to buy.
>
> Could I come by for an hour, enter your 20 biggest pieces with you, and run your open jobs? You keep the plan, whatever it says. If it finds nothing, I'd like to know that too.

**Post for a forum, for the owner to send:**

> How do you decide if a leftover is worth checking before you order a sheet? I made a tool that nests all open jobs on the odd pieces you have, then lists what to buy. There is a sample shop you can open without an account. I'd like to hear where it breaks on real drawings.

**Then:** 10 shops from visits, 30 from forums and videos of a real rack being entered, 60 through steel yards that hand out a card. These numbers are a plan, not a forecast.

## What the owner must supply
- A domain, hosting with a disk and backups, and an email sender.
- A Stripe account, its keys and two prices.
- A lawyer's look at the privacy page and the terms. They are drafts.
- A trademark search for "Rackfirst". Two web searches found no clash.
- Real photos: 20 leftover pieces measured by tape. Until then the photo accuracy rests on simulations only.
- A test cut of one exported DXF in two or three common cutting programs.
