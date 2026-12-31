/** Everything a product changes first. Safe to import anywhere: no secrets here. */
export type Limits = { members: number; storageMb: number } & Record<string, number>;
export type Plan = {
  id: string;
  name: string;
  /** Shown to buyers. The amount charged is set in Stripe under the price id. */
  monthly: number;
  currency: string;
  /** Name of the environment variable that holds the Stripe price id. */
  stripePriceEnv?: string;
  limits: Limits;
};

export const product = {
  name: "Rackfirst",
  /** Short, lower case. Used for cookies and file names. */
  slug: "rackfirst",
  port: 5246,
  trialDays: 30,
  /** What a new workspace gets during its trial, and what a sample workspace gets. */
  trial: { id: "trial", name: "Free trial", monthly: 0, currency: "USD", limits: { members: 5, storageMb: 500, pieces: 300 } } as Plan,
  plans: [
    { id: "bench", name: "Bench", monthly: 19, currency: "USD", stripePriceEnv: "STRIPE_PRICE_BENCH", limits: { members: 3, storageMb: 1000, pieces: 75 } },
    { id: "shop", name: "Shop", monthly: 39, currency: "USD", stripePriceEnv: "STRIPE_PRICE_SHOP", limits: { members: 25, storageMb: 10000, pieces: 3000 } },
  ] as Plan[],
  uploads: {
    maxMb: 15,
    /** Checked against the bytes of the file, not its name. Drawings and lists are read and not kept. */
    types: ["image/png", "image/jpeg", "image/webp"],
  },
};
