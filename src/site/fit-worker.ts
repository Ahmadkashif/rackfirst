import first from "./first.json";
import { best, type Fit, fit } from "./fit.ts";
const past: Fit[] = [first];
self.onmessage = (e: MessageEvent<[number, number, number]>) => { const [n, cw, ch] = e.data, f = best(fit(cw, ch, 700), past); past.push(f); postMessage({ n, ...f }); };
