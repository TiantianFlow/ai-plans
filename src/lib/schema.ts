import { z } from "zod";

export const FORMAT_NAME = "ai-plans-index";
export const FORMAT_VERSION = 1;

const idSchema = z
  .string()
  .min(1)
  .regex(/^[a-z0-9][a-z0-9._-]*$/, "IDs must be lowercase stable slugs");

const dateOnlySchema = z
  .string()
  .regex(/^\d{4}-\d{2}-\d{2}$/, "Date must be YYYY-MM-DD");

const zonedDateTimeSchema = z
  .string()
  .regex(
    /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}(?::\d{2}(?:\.\d+)?)?(?:Z|[+-]\d{2}:\d{2})$/,
    "Precise times must include a timezone",
  );

export const timeValueSchema = z.union([dateOnlySchema, zonedDateTimeSchema]);

export const channelKindSchema = z.enum(["web", "member_coding", "paid_api"]);

export const sourceTypeSchema = z.enum(["official", "community", "local"]);

export const unconfirmedResultSchema = z.enum([
  "untested",
  "unconfirmed",
  "unknown",
]);

export const resultSchema = z.enum([
  "available",
  "unavailable",
  "supported",
  "unsupported",
  "preview",
  "gray",
  "offline",
  "rate_limited",
  "fallback",
  "inconclusive",
  "untested",
  "unconfirmed",
  "unknown",
]);

export const UNCONFIRMED_RESULTS = new Set<string>(
  unconfirmedResultSchema.options,
);

export const priceSchema = z.object({
  amount: z.number(),
  currency: z.string().min(1),
  period: z.string().min(1),
});

export const channelSchema = z.object({
  id: idSchema,
  kind: channelKindSchema,
  region: z.string().min(1).optional(),
});

export const productSchema = z.object({
  id: idSchema,
  name: z.string().min(1),
  channels: z.array(channelSchema).min(1),
});

export const modelSchema = z.object({
  id: idSchema,
  vendor: z.string().min(1),
  display_name: z.string().min(1),
  version: z.string().min(1).optional(),
  aliases: z.array(z.string().min(1)).optional(),
  platform_model_id: z.string().min(1).optional(),
});

export const planVersionSchema = z.object({
  id: idSchema,
  product: idSchema,
  generation: z.string().min(1),
  tier: z.string().min(1),
  availability: z.enum(["purchasable", "legacy", "retired"]).optional(),
  price: priceSchema.optional(),
  effective_from: timeValueSchema.optional(),
  effective_to: timeValueSchema.optional(),
});

export const featureSchema = z.object({
  id: idSchema,
  product: idSchema,
  name: z.string().min(1),
});

export const quotaSchema = z.object({
  id: idSchema,
  plan_version: idSchema,
  amount: z.number().optional(),
  unit: z.string().min(1),
  window: z.string().min(1),
  source_type: sourceTypeSchema.optional(),
  observed_on: timeValueSchema,
  checked_on: timeValueSchema.optional(),
  source_url: z.string().url().optional(),
  source_record_id: z.string().min(1).optional(),
  corrects: idSchema.optional(),
});

export const evidenceSchema = z.object({
  id: idSchema,
  product: idSchema,
  channel: idSchema,
  plan_version: idSchema.optional(),
  tier_scope: z.enum(["specific", "all", "unknown"]).optional(),
  model: idSchema.optional(),
  feature: idSchema.optional(),
  capability: z.enum(["model_access", "feature"]),
  source_type: sourceTypeSchema.optional(),
  result: resultSchema,
  checked_on: timeValueSchema,
  published_on: timeValueSchema.optional(),
  effective_on: timeValueSchema.optional(),
  observed_on: timeValueSchema.optional(),
  source_url: z.string().url().optional(),
  source_record_id: z.string().min(1).optional(),
  conditions: z.string().min(1).optional(),
  corrects: idSchema.optional(),
});

export const publicDataSchema = z.object({
  format: z.literal(FORMAT_NAME),
  format_version: z.literal(FORMAT_VERSION),
  fixture: z.boolean(),
  notice: z.string().min(1).optional(),
  products: z.array(productSchema),
  models: z.array(modelSchema),
  plan_versions: z.array(planVersionSchema),
  features: z.array(featureSchema),
  evidence: z.array(evidenceSchema),
  quotas: z.array(quotaSchema).optional(),
});

export type Product = z.infer<typeof productSchema>;
export type Channel = z.infer<typeof channelSchema>;
export type Model = z.infer<typeof modelSchema>;
export type PlanVersion = z.infer<typeof planVersionSchema>;
export type Feature = z.infer<typeof featureSchema>;
export type Evidence = z.infer<typeof evidenceSchema>;
export type Quota = z.infer<typeof quotaSchema>;

export type Catalog = {
  path: string;
  fixture: boolean;
  notice?: string;
  products: Product[];
  models: Model[];
  planVersions: PlanVersion[];
  features: Feature[];
  evidence: Evidence[];
  quotas: Quota[];
};
