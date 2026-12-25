import { z } from "zod";

const slug = z.string().regex(/^[a-z0-9][a-z0-9.-]*$/, "IDs must be lowercase slugs");
const usd = z.number().finite().nonnegative();
const httpsUrl = z.string().url().startsWith("https://");

export const daySchema = z.string().refine((value) => {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const time = Date.parse(`${value}T00:00:00Z`);
  return !Number.isNaN(time) && new Date(time).toISOString().slice(0, 10) === value;
}, "Date must be a real day written YYYY-MM-DD");

export const priceRangesSchema = z.strictObject({
  limits_usd: z
    .array(z.number().positive())
    .min(1)
    .refine((list) => list.every((n, i) => i === 0 || n > list[i - 1]), "Limits must rise"),
  /** The whole plan view leaves out plans that cost more than this many times as much. */
  whole_plan_max_times: z.number().min(1),
});

export const trackedModelSchema = z.strictObject({
  id: slug,
  name: z.string().min(1),
  maker: z.string().min(1),
  maker_zh: z.string().min(1),
  launched_on: daySchema.optional(),
  launch_source: httpsUrl.optional(),
  /** Canonical spellings of this model in public-data.json. */
  index_names: z.array(z.string().min(1)).min(1),
});

export const planSchema = z.strictObject({
  id: slug,
  name: z.string().min(1),
  /** Monthly price before tax. Leave out for plans no longer sold. */
  price_usd: usd.positive().optional(),
  legacy: z.boolean().optional(),
  /** Dollars in a shared pool that each model draws on at its own multiplier. */
  pool_usd: usd.optional(),
  /** Dollars that models draw on at their API price. */
  credit_usd: usd.optional(),
});

export const offerSchema = z.strictObject({
  model: slug,
  plans: z.array(slug).min(1),
  pool_multiplier: z.number().positive().optional(),
  credit_only: z.boolean().optional(),
  monthly_usd: z.record(z.string(), usd).optional(),
  estimate: z
    .record(z.string(), z.strictObject({ usd, error_pct: z.number().positive().max(100) }))
    .optional(),
  free: z.array(z.strictObject({ from: daySchema, to: daySchema })).optional(),
});

export const snapshotSchema = z.strictObject({
  first_seen: daySchema,
  checked_on: daySchema,
  sources: z.array(httpsUrl).min(1),
  /** The numbers were read from a saved copy of the page, not the page itself. */
  stored_copy: z.literal(true).optional(),
  plans: z.array(planSchema).min(1),
  models: z.array(offerSchema),
});

export const siteProductSchema = z.strictObject({
  id: slug,
  name: z.string().min(1),
  /** Set when the seller makes models itself. Matches `maker` in models.json. */
  maker: z.string().min(1).nullable(),
  index_product: z.string().min(1).nullable(),
  snapshots: z.array(snapshotSchema).min(1),
});

export const speedSchema = z.strictObject({
  product: slug,
  model: slug,
  week_ending: daySchema,
  tokens_per_second: z.number().positive(),
  first_token_seconds: z.number().positive(),
});

export type TrackedModel = z.infer<typeof trackedModelSchema>;
export type SitePlan = z.infer<typeof planSchema>;
export type Offer = z.infer<typeof offerSchema>;
export type Snapshot = z.infer<typeof snapshotSchema>;
export type SiteProduct = z.infer<typeof siteProductSchema>;
export type SpeedReading = z.infer<typeof speedSchema>;

export type SiteData = {
  limits: number[];
  maxTimes: number;
  models: TrackedModel[];
  products: SiteProduct[];
  speed: SpeedReading[];
};
