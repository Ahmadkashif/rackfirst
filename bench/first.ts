/** Writes the first state of the live piece on the home page, made by the same code and time as in the browser: node bench/first.ts */
import { writeFileSync } from "node:fs";
import { fit, TOTAL } from "../src/site/fit.ts";
const f = fit(28, 18, 700); writeFileSync(new URL("../src/site/first.json", import.meta.url), JSON.stringify({ ...f, total: TOTAL })); console.log(f.on, "of", TOTAL, JSON.stringify(f).length, "bytes");
