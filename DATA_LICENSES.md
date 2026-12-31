# Data and licences

The files below were used only to measure the engine. None of them, and no shape from them, is in the repository or in the product. `docs/results/` holds only the scores.

| What | Where | Licence | Used for |
|---|---|---|---|
| ESICUP nesting data sets | https://github.com/ESICUP/datasets, commit 154a8f006a8e72f65d734f2d1e36777f678f31f8 | CC0 1.0 | All nesting tests in `bench/` |
| Lapas benchmark results 1.1 | https://lapas.io/benchmarks/ | CC BY 4.0. Credit: Lapas | The two comparison rows in `README.md`. Averages are ours |
| Sample drawings in ezdxf 1.4.5 | https://pypi.org/project/ezdxf/ | MIT | Checking that real DXF files load |

To run the benchmarks again, put the ESICUP files in `data/esicup/`.

Shipped with the product:

| What | Licence |
|---|---|
| Archivo typeface | SIL Open Font License 1.1 |
| clipper-lib 6.4.2 | Boost Software License 1.0 |
| Other packages | See `package-lock.json` |

Where the shapes in the repository come from:

| Where | Origin |
|---|---|
| Sample shop, `src/product/seed.ts` | Drawn by hand in the code, with made-up names, prices and heat numbers |
| Live piece on the home page, `src/site/fit.ts`, and its first state, `src/site/first.json` | A made-up leftover and a made-up job. The layout is the engine's own |
| Picture of cut plates, `src/site/wall.json` | Layouts the engine made for the sample shop |
| Unit, API and browser tests, `tests/` | Simple shapes and short DXF texts written for the tests, or made at random by the tests |

The simulated photos in `bench/photo.ts` and `tests/plate.ts` are made by our code.

Establishment counts in `docs/MARKET.md` come from County Business Patterns 2023, US Census Bureau.
