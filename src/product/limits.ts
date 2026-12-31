import { db } from "../server/db.ts";

/** How to count each limit of your own in product.config.ts. "members" and "storageMb" are counted by the kit. */
export const counters: Record<string, (workspaceId: string) => number> = {
  pieces: (id) => (db().prepare("select count(*) n from piece where workspace_id = ? and status = 'rack'").get(id) as { n: number }).n,
};
