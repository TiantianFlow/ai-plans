import fs from "node:fs";
import path from "node:path";
import { z } from "zod";
import { issue, ValidationError } from "../errors";
import {
  priceRangesSchema,
  siteProductSchema,
  speedSchema,
  trackedModelSchema,
  type SiteData,
} from "./schema";

export const EMPTY_SITE_DATA: SiteData = { limits: [], maxTimes: 1, models: [], products: [], speed: [] };

function read<T>(file: string, schema: z.ZodType<T>, issues: string[]): T | undefined {
  const name = path.relative(process.cwd(), file) || file;
  let parsed: unknown;
  try {
    parsed = JSON.parse(fs.readFileSync(file, "utf8"));
  } catch (error) {
    issues.push(issue(name, `could not be read: ${error instanceof Error ? error.message : error}`));
    return undefined;
  }
  const result = schema.safeParse(parsed);
  if (result.success) return result.data;
  for (const item of result.error.issues) {
    issues.push(issue(name, `${item.message} (${item.path.join(".")})`));
  }
  return undefined;
}

function duplicates(ids: string[]): string[] {
  return ids.filter((id, index) => ids.indexOf(id) !== index);
}

export function checkSiteData(data: SiteData, indexProducts?: string[]): string[] {
  const issues: string[] = [];
  const models = new Set(data.models.map((item) => item.id));
  const add = (where: string, message: string) => issues.push(issue(`site/${where}`, message));

  for (const id of duplicates(data.models.map((item) => item.id))) add("models.json", `duplicate ID "${id}"`);
  for (const id of duplicates(data.products.map((item) => item.id))) add("products", `duplicate ID "${id}"`);
  for (const name of duplicates(data.models.flatMap((item) => item.index_names))) {
    add("models.json", `"${name}" belongs to two models`);
  }
  for (const model of data.models) {
    if (model.launched_on && !model.launch_source) add("models.json", `${model.id} has a launch date with no source`);
  }
  for (const product of data.products) {
    const file = `products/${product.id}.json`;
    if (indexProducts && product.index_product && !indexProducts.includes(product.index_product)) {
      add(file, `index_product "${product.index_product}" is not in public-data.json`);
    }
    product.snapshots.forEach((snapshot, index) => {
      const where = `snapshot ${snapshot.first_seen}`;
      const previous = product.snapshots[index - 1];
      if (snapshot.checked_on < snapshot.first_seen) add(file, `${where} was checked before it was first seen`);
      if (previous && snapshot.first_seen <= previous.checked_on) add(file, `${where} overlaps the one before it`);
      const plans = new Map(snapshot.plans.map((plan) => [plan.id, plan]));
      for (const id of duplicates(snapshot.plans.map((plan) => plan.id))) add(file, `${where} duplicate plan "${id}"`);
      for (const id of duplicates(snapshot.models.map((offer) => offer.model))) add(file, `${where} lists "${id}" twice`);
      for (const plan of snapshot.plans) {
        if (!plan.legacy && plan.price_usd === undefined) add(file, `${where} plan "${plan.id}" has no price`);
      }
      for (const offer of snapshot.models) {
        if (!models.has(offer.model)) add(file, `${where} names unknown model "${offer.model}"`);
        const named = [...offer.plans, ...Object.keys(offer.monthly_usd ?? {}), ...Object.keys(offer.estimate ?? {})];
        for (const id of named) if (!plans.has(id)) add(file, `${where} ${offer.model} names unknown plan "${id}"`);
        for (const id of offer.plans) {
          const plan = plans.get(id);
          if (offer.pool_multiplier && plan?.pool_usd === undefined) add(file, `${where} plan "${id}" has no pool_usd for ${offer.model}`);
          if (offer.credit_only && plan?.credit_usd === undefined) add(file, `${where} plan "${id}" has no credit_usd for ${offer.model}`);
        }
        const ways = [offer.pool_multiplier, offer.credit_only, offer.monthly_usd].filter(Boolean).length;
        if (ways > 1) add(file, `${where} ${offer.model} states its allowance in more than one way`);
        for (const window of offer.free ?? []) if (window.to < window.from) add(file, `${where} ${offer.model} free window ends before it starts`);
      }
    });
  }
  for (const reading of data.speed) {
    if (!models.has(reading.model)) add("speed.json", `unknown model "${reading.model}"`);
    if (!data.products.some((item) => item.id === reading.product)) add("speed.json", `unknown product "${reading.product}"`);
  }
  return issues;
}

/** Reads the `site` folder beside a dataset. A fixture may have none. */
export function loadSiteData(datasetPath: string, options: { fixture: boolean; indexProducts?: string[] }): SiteData {
  const dir = path.join(path.dirname(datasetPath), "site");
  if (!fs.existsSync(dir)) {
    if (options.fixture) return EMPTY_SITE_DATA;
    throw new ValidationError([issue(path.relative(process.cwd(), dir), "folder is missing")]);
  }
  const issues: string[] = [];
  const ranges = read(path.join(dir, "price-ranges.json"), priceRangesSchema, issues);
  const models = read(path.join(dir, "models.json"), z.array(trackedModelSchema), issues);
  const speed = read(path.join(dir, "speed.json"), z.array(speedSchema), issues);
  const productDir = path.join(dir, "products");
  const files = fs.existsSync(productDir) ? fs.readdirSync(productDir).filter((file) => file.endsWith(".json")).sort() : [];
  if (files.length === 0) issues.push(issue(path.relative(process.cwd(), productDir), "has no product files"));
  const products = files.flatMap((file) => read(path.join(productDir, file), siteProductSchema, issues) ?? []);
  if (issues.length > 0) throw new ValidationError(issues);
  const data: SiteData = { limits: ranges!.limits_usd, maxTimes: ranges!.whole_plan_max_times, models: models!, products, speed: speed! };
  const problems = checkSiteData(data, options.indexProducts);
  if (problems.length > 0) throw new ValidationError(problems);
  return data;
}
