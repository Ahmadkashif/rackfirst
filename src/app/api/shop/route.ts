import { api } from "@/server/api";
import { ShopChange, shopOf } from "@/product/store";

export const GET = api(({ ws }) => ({ shop: shopOf(ws.data) }));
export const PATCH = api(async ({ ws, body }) => {
  const change = await body(ShopChange), old = shopOf(ws.data) as unknown as Record<string, unknown>;
  const shop = ws.data.update("shop", String(old.id), change);
  ws.record("settings.changed", "Shop settings", Object.fromEntries(Object.keys(change).map(k => [k, old[k]])), change);
  return { shop };
});
