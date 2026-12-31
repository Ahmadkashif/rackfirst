import type { Metadata } from "next";
import Link from "next/link";
import { PlanButton, Progress } from "@/client/plan";
import { settle } from "@/product/planner";
import { latestPlan, openParts, type PlanRow } from "@/product/store";
import { pageWorkspace } from "@/server/page";
import { PlanView } from "@/ui/plan-view";

export const metadata: Metadata = { title: "This week" };

export default async function Page() {
  const ws = await pageWorkspace(), last = latestPlan(ws.data), plan = last && settle(ws.data, last);
  if (plan?.status === "running") return <Progress id={plan.id} />;
  const open = openParts(ws.id), count = open.reduce((t, p) => t + p.qty - p.done, 0), stopped = plan?.status === "failed" ? plan.error : plan?.status === "cancelled" ? "The last plan was cancelled." : null;
  const ready = plan?.status === "ready" ? plan : ws.data.list<PlanRow>("plan", { where: { status: "ready" }, order: "number", desc: true, limit: 1 })[0];
  if (ready) return <>{stopped && <p className="notice stop" style={{ marginBottom: "1.5rem" }}>{stopped} This is the plan before it.</p>}<PlanView ws={ws} plan={ready} latest /></>;
  const has = { materials: ws.data.count("material"), pieces: ws.data.list("piece", { where: { status: "rack" }, limit: 1 }).length, jobs: ws.data.count("job") };
  const steps: [boolean, string, string, React.ReactNode][] = [
    [has.materials > 0, "Add your materials", "Name them the way your shop does, such as 3/16 A36. Add the sheet sizes you buy and what you pay.", <Link key="a" className="go" href="/app/shop">Add materials</Link>],
    [has.pieces > 0, "Put your leftovers on the rack", "Type sizes, paste a list, or take a photo of an odd piece with a sheet of paper on it. Five pieces are enough to start.", <Link key="b" className={has.materials ? "go" : "quiet"} href="/app/rack/add">Add pieces</Link>],
    [count > 0, "Add this week's jobs", "Load DXF drawings or type the sizes of simple parts.", <Link key="c" className={has.pieces ? "go" : "quiet"} href="/app/jobs">Add jobs</Link>],
    [false, "Plan the week", "Every open part is tried on every matching piece. New sheet is used only for what doesn't fit.", count > 0 ? <PlanButton key="d">Plan the week</PlanButton> : null],
  ];
  return (
    <>
      <h1>{has.jobs + has.pieces + has.materials ? "Next steps" : `Welcome, ${ws.userName.split(" ")[0]}`}</h1>
      {stopped && <p className="fault">{stopped}</p>}
      <ol className="steps">{steps.map(([done, t, text, act]) => <li key={t} className={done ? "done" : ""}><div><h2>{t}{done && <span className="sr"> (done)</span>}</h2>{!done && <p>{text}</p>}{done ? null : act}</div></li>)}</ol>
    </>
  );
}
