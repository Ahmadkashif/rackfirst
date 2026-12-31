/** Runs one plan away from the web server's thread. */
import { parentPort, workerData } from "node:worker_threads";
import { toRegion, type Drawing } from "./contour.ts";
import { makePlan, PlanFault, type PlanInput } from "./plan.ts";

export interface WorkerInput { plan: Omit<PlanInput, "parts" | "rack"> & { parts: (Omit<PlanInput["parts"][number], "region"> & { shape: Drawing })[]; rack: { id: string; material: string; shape: Drawing; bad: Drawing[] }[] }; stop: SharedArrayBuffer }

const { plan, stop } = workerData as WorkerInput, flag = new Int32Array(stop);
try {
  const result = makePlan(
    { ...plan, parts: plan.parts.map(({ shape, ...p }) => ({ ...p, region: toRegion(shape) })), rack: plan.rack.map(r => ({ id: r.id, material: r.material, region: toRegion(r.shape), bad: r.bad.map(toRegion) })) },
    { progress: p => parentPort!.postMessage({ progress: p }), stop: () => Atomics.load(flag, 0) === 1 },
  );
  parentPort!.postMessage({ result });
} catch (e) {
  parentPort!.postMessage({ error: e instanceof PlanFault ? e.message : "The plan could not be made.", detail: String((e as Error).stack) });
}
