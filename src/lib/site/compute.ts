import { canonicalizeModelName } from "../models";
import type { Catalog, Evidence } from "../schema";
import { addDays, daysBetween, earliest, latest, toDay } from "./dates";
import type { Offer, SiteData, SitePlan, SiteProduct, Snapshot, SpeedReading, TrackedModel } from "./schema";

/** Everything a page states about the data is worked out here, so no page needs a hand-written conclusion. */

export const WEEKS = 4;
export const LAUNCH_DAYS = 14;

export type Allowance = { usd: number; errorPct?: number };

export type PriceRange = { from: number; to: number };

export type PlanRef = {
  key: string;
  product: SiteProduct;
  plan: SitePlan;
  price: number;
  name: string;
};

export type DayMark = "worked" | "partly" | "failed" | "untested" | "ahead";

export type ProductEvidence = {
  id: string;
  name: string;
  firstWorked?: string;
  lastListed?: string;
  goneSince?: string;
  tests: Map<string, DayMark>;
};

export function current(product: SiteProduct): Snapshot {
  return product.snapshots[product.snapshots.length - 1];
}

export function planRefs(site: SiteData): PlanRef[] {
  return site.products.flatMap((product) =>
    current(product).plans.flatMap((plan) =>
      plan.price_usd === undefined || plan.legacy
        ? []
        : [{ key: `${product.id}-${plan.id}`, product, plan, price: plan.price_usd, name: `${product.name} ${plan.name}` }],
    ),
  );
}

/** Every tier of the same product still on sale, itself included, in the order its data file lists them. */
export function tierRefs(site: SiteData, ref: PlanRef): PlanRef[] {
  return planRefs(site).filter((other) => other.product.id === ref.product.id);
}

export function priceRanges(limits: number[]): PriceRange[] {
  const edges = [0, ...limits, Infinity];
  return edges.slice(1).map((to, index) => ({ from: edges[index], to }));
}

export function rangeOf(price: number, limits: number[]): PriceRange {
  return priceRanges(limits).find((range) => price >= range.from && price < range.to)!;
}

function offerIn(snapshot: Snapshot, planId: string, modelId: string): Offer | undefined {
  return snapshot.models.find((offer) => offer.model === modelId && offer.plans.includes(planId));
}

/** Dollars of one model a plan gives in a month, at the model's API price. */
export function allowanceIn(snapshot: Snapshot, planId: string, modelId: string): Allowance | undefined {
  const offer = offerIn(snapshot, planId, modelId);
  const plan = snapshot.plans.find((item) => item.id === planId);
  if (!offer || !plan) return undefined;
  if (offer.monthly_usd?.[planId] !== undefined) return { usd: offer.monthly_usd[planId] };
  if (offer.pool_multiplier) return { usd: plan.pool_usd! / offer.pool_multiplier + (plan.credit_usd ?? 0) };
  if (offer.credit_only) return { usd: plan.credit_usd! };
  const estimate = offer.estimate?.[planId];
  return estimate && { usd: estimate.usd, errorPct: estimate.error_pct };
}

export function includes(ref: PlanRef, modelId: string): boolean {
  return offerIn(current(ref.product), ref.plan.id, modelId) !== undefined;
}

export function allowance(ref: PlanRef, modelId: string): Allowance | undefined {
  return allowanceIn(current(ref.product), ref.plan.id, modelId);
}

export function isFirstParty(product: { maker?: string | null }, model: TrackedModel): boolean {
  return product.maker === model.maker;
}

/* ---- value ranking ---- */

export type RankedPlan = { ref: PlanRef; firstParty: boolean; rank?: number; allowance?: Allowance; perDollar?: number };
export type RankedRange = { range: PriceRange; plans: RankedPlan[]; known: number };

export function rankPlans(site: SiteData, model: TrackedModel): RankedRange[] {
  const refs = planRefs(site).filter((ref) => includes(ref, model.id));
  return priceRanges(site.limits).flatMap((range) => {
    const rows: RankedPlan[] = refs
      .filter((ref) => ref.price >= range.from && ref.price < range.to)
      .map((ref) => {
        const value = allowance(ref, model.id);
        return { ref, firstParty: isFirstParty(ref.product, model), allowance: value, perDollar: value && value.usd / ref.price };
      })
      .sort((a, b) => (b.perDollar ?? -1) - (a.perDollar ?? -1) || a.ref.price - b.ref.price || a.ref.name.localeCompare(b.ref.name));
    const known = rows.filter((row) => row.perDollar !== undefined);
    if (known.length > 1) {
      for (const row of known) row.rank = 1 + known.filter((other) => other.perDollar! > row.perDollar! + 1e-9).length;
    }
    return rows.length ? [{ range, plans: rows, known: known.length }] : [];
  });
}

/** Round axis marks that cover `max`, about four of them. */
export function axisTicks(max: number): number[] {
  if (!(max > 0)) return [0];
  const rough = max / 4;
  const power = 10 ** Math.floor(Math.log10(rough));
  const step = [1, 2, 5, 10].map((n) => n * power).find((n) => n >= rough)!;
  const ticks: number[] = [];
  for (let n = 0; n * step <= max * 1.0001; n += 1) ticks.push(Number((n * step).toPrecision(6)));
  return ticks;
}

/* ---- plan page ---- */

export type CompareMode = "range" | "whole";

export type PlanModelRow = {
  model: TrackedModel;
  allowance?: Allowance;
  /** Dollars of usage for each dollar of this plan's price. */
  perDollar?: number;
  /** The plan the black line stands for. */
  against?: PlanRef;
  ratio?: number;
  /** One ratio a week, oldest first. A gap means no reading that week. */
  weeks: (number | undefined)[];
  changePct?: number;
  errorPct?: number;
  free: { from: string; to: string }[];
  /** Other plans that have the model but state no allowance. */
  silent: PlanRef[];
  firstWorked?: string;
};

function weekSnapshot(product: SiteProduct, week: number, dataDay: string): Snapshot | undefined {
  const end = addDays(dataDay, -7 * (WEEKS - 1 - week));
  const start = addDays(end, -6);
  return product.snapshots.filter((item) => item.first_seen <= end && item.checked_on >= start).at(-1);
}

function worth(value: Allowance | undefined, price: number | undefined, mode: CompareMode): number | undefined {
  if (!value || value.usd === 0) return undefined;
  if (mode === "whole") return value.usd;
  return price ? value.usd / price : undefined;
}

export function planRows(
  site: SiteData,
  ref: PlanRef,
  mode: CompareMode,
  dataDay: string,
  evidence: (model: TrackedModel) => ProductEvidence[],
): PlanModelRow[] {
  const range = rangeOf(ref.price, site.limits);
  // A far more expensive plan nearly always holds more, so a multiple of it says nothing about this one.
  const near = (price: number) => (mode === "whole" ? price <= ref.price * site.maxTimes : price >= range.from && price < range.to);
  const others = planRefs(site).filter((other) => other.product.id !== ref.product.id && near(other.price));
  const start = addDays(dataDay, -7 * WEEKS);
  return site.models
    .filter((model) => includes(ref, model.id))
    .map((model): PlanModelRow => {
      const own = allowance(ref, model.id);
      const rivals = others.filter((other) => includes(other, model.id));
      const scored = rivals
        .map((other) => ({ other, score: worth(allowance(other, model.id), other.price, mode) }))
        .filter((item): item is { other: PlanRef; score: number } => item.score !== undefined)
        .sort((a, b) => b.score - a.score || a.other.price - b.other.price || a.other.name.localeCompare(b.other.name));
      const best = scored[0];
      const score = worth(own, ref.price, mode);
      const ratioIn = (week: number): number | undefined => {
        if (!best) return undefined;
        const [mine, theirs] = [ref, best.other].map((item) => {
          const snapshot = weekSnapshot(item.product, week, dataDay);
          const price = snapshot?.plans.find((plan) => plan.id === item.plan.id)?.price_usd;
          return snapshot && worth(allowanceIn(snapshot, item.plan.id, model.id), price, mode);
        });
        return mine && theirs ? mine / theirs : undefined;
      };
      const weeks = Array.from({ length: WEEKS }, (_, week) => ratioIn(week));
      const [before, now] = weeks.slice(-2);
      const errors = [own?.errorPct, best && allowance(best.other, model.id)?.errorPct].filter((n) => n !== undefined && n !== null);
      return {
        model,
        allowance: own,
        perDollar: worth(own, ref.price, "range"),
        against: best?.other,
        ratio: score !== undefined && best ? score / best.score : undefined,
        weeks,
        changePct: before && now ? Math.round((now / before - 1) * 100) : undefined,
        errorPct: errors.length ? Math.max(...(errors as number[])) : undefined,
        free: (offerIn(current(ref.product), ref.plan.id, model.id)?.free ?? []).filter((item) => item.to > start && item.from <= dataDay),
        silent: rivals.filter((other) => !allowance(other, model.id)),
        firstWorked: evidence(model).find((item) => item.id === ref.product.id)?.firstWorked,
      };
    })
    // Dollars can't be compared between models, so rows with no ratio go by launch date, not by amount.
    .sort((a, b) => (b.ratio ?? -1) - (a.ratio ?? -1) || (b.model.launched_on ?? "").localeCompare(a.model.launched_on ?? ""));
}

export function speedWeeks(site: SiteData, productId: string, modelId: string, dataDay: string): (SpeedReading | undefined)[] {
  return Array.from({ length: WEEKS }, (_, week) => {
    const end = addDays(dataDay, -7 * (WEEKS - 1 - week));
    return site.speed.find(
      (item) => item.product === productId && item.model === modelId && item.week_ending <= end && item.week_ending > addDays(end, -7),
    );
  });
}

/* ---- what the index export has seen ---- */

function testMark(results: Evidence[]): DayMark | undefined {
  const tried = results.filter((item) => item.result !== "untested");
  if (tried.length === 0) return undefined;
  const worked = tried.filter((item) => item.result === "available").length;
  return worked === tried.length ? "worked" : worked > 0 ? "partly" : "failed";
}

export class IndexView {
  readonly firstDay: string;
  readonly lastDay: string;
  /** Subscription products in the export, by the ID the site uses for them. */
  readonly members: { id: string; name: string; maker: string | null }[];
  private readonly evidence: Evidence[];
  private readonly names: Map<string, string>;
  private readonly productIds: Map<string, string>;

  constructor(catalog: Catalog, site: SiteData) {
    const channels = new Set(
      catalog.products.flatMap((item) => item.channels.filter((channel) => channel.kind === "member_coding").map((channel) => channel.id)),
    );
    const listed = new Map(site.products.flatMap((item) => (item.index_product ? [[item.index_product, item] as const] : [])));
    const seen = catalog.products.filter((item) => item.channels.some((channel) => channels.has(channel.id)));
    this.productIds = new Map(seen.map((item) => [item.id, listed.get(item.id)?.id ?? item.id]));
    this.members = [
      ...site.products.map(({ id, name, maker }) => ({ id, name, maker })),
      ...seen.filter((item) => !listed.has(item.id)).map(({ id, name }) => ({ id, name, maker: null })),
    ];
    this.names = new Map(catalog.models.map((item) => [item.id, canonicalizeModelName(item.display_name)]));
    this.evidence = catalog.evidence.filter((item) => item.capability === "model_access" && channels.has(item.channel));
    const days = catalog.evidence.map((item) => toDay(item.observed_on ?? item.checked_on));
    this.firstDay = earliest(days) ?? "";
    this.lastDay = latest(days);
  }

  forModel(model: TrackedModel): ProductEvidence[] {
    const groups = new Map<string, Evidence[]>();
    for (const item of this.evidence) {
      if (!item.model || !model.index_names.includes(this.names.get(item.model) ?? "")) continue;
      const id = this.productIds.get(item.product)!;
      groups.set(id, [...(groups.get(id) ?? []), item]);
    }
    return [...groups].flatMap(([id, items]) => {
      const day = (item: Evidence) => toDay(item.observed_on ?? item.checked_on);
      const firstWorked = earliest(items.filter((item) => item.result === "available").map(day));
      const lastListed = latest(items.filter((item) => item.source_record_id?.startsWith("catalog-")).map(day)) || undefined;
      // Only scheduled tests may mark a single day. Other calls come at random, so their gaps would mean nothing.
      const scheduled = items.filter((item) => item.source_record_id?.startsWith("probe-"));
      const tests = new Map<string, DayMark>();
      for (const date of new Set(scheduled.map(day))) {
        const mark = testMark(scheduled.filter((item) => day(item) === date));
        if (mark) tests.set(date, mark);
      }
      const last = latest(items.map(day));
      const lastResults = items.filter((item) => day(item) === last);
      const goneSince = lastResults.some((item) => item.result === "unavailable") && !lastResults.some((item) => item.result === "available") ? last : undefined;
      if (!firstWorked && !lastListed && tests.size === 0) return [];
      return [{ id, name: this.members.find((item) => item.id === id)!.name, firstWorked, lastListed, goneSince, tests }];
    });
  }

  testDays(productId: string, models: TrackedModel[]): string[] {
    const days = models.flatMap((model) => [...(this.forModel(model).find((item) => item.id === productId)?.tests.keys() ?? [])]);
    const [first, last] = [earliest(days), latest(days)];
    if (!first) return [];
    const count = Math.min(daysBetween(first, last) + 1, LAUNCH_DAYS);
    return Array.from({ length: count }, (_, index) => addDays(last, index - count + 1));
  }
}

export type DayCount = { worked: number; partly: number; tried: number };

export function countDays(marks: DayMark[]): DayCount {
  const tried = marks.filter((mark) => mark === "worked" || mark === "partly" || mark === "failed");
  return { worked: tried.filter((mark) => mark === "worked").length, partly: tried.filter((mark) => mark === "partly").length, tried: tried.length };
}

/* ---- availability ---- */

/** "Plus and up" when the plans run to the top of the list, else their names. */
export function tierLabel(snapshot: Snapshot, ids: string[], legacy: boolean): { first: string; andUp: boolean; names: string[] } {
  const ladder = snapshot.plans.filter((plan) => Boolean(plan.legacy) === legacy);
  const names = ladder.filter((plan) => ids.includes(plan.id)).map((plan) => plan.name);
  const start = ladder.findIndex((plan) => ids.includes(plan.id));
  const andUp = names.length > 1 && names.length === ladder.length - start;
  return { first: names[0], andUp, names };
}

export type OfficialRow = { legacy: boolean; label: ReturnType<typeof tierLabel>; had: boolean; from?: string; until?: string };

export function officialRows(product: SiteProduct, modelId: string): OfficialRow[] {
  const holding = product.snapshots.filter((item) => item.models.some((offer) => offer.model === modelId));
  const last = holding.at(-1);
  if (!last) return [];
  const offer = last.models.find((item) => item.model === modelId)!;
  const live = last === current(product);
  return [false, true].flatMap((legacy) => {
    const ladder = last.plans.filter((plan) => Boolean(plan.legacy) === legacy).map((plan) => plan.id);
    const inside = ladder.filter((id) => offer.plans.includes(id));
    if (inside.length === 0) return [];
    const outside = ladder.filter((id) => !offer.plans.includes(id));
    const from = holding.find((item) => item.models.some((o) => o.model === modelId && o.plans.includes(inside[0])))!.first_seen;
    const rows: OfficialRow[] = [{ legacy, label: tierLabel(last, inside, legacy), had: true, from, until: live ? undefined : last.checked_on }];
    if (outside.length) rows.push({ legacy, label: tierLabel(last, outside, legacy), had: false });
    return rows;
  });
}

/* ---- launch card ---- */

export type LaunchRow = {
  id: string;
  name: string;
  firstParty: boolean;
  tiers?: OfficialRow["label"];
  marks: DayMark[];
  /** Day 1 is launch day. */
  day?: number;
  basis: "announced" | "worked" | "official" | "listed";
  failedDays: number[];
  startedThatDay: boolean;
  hasTests: boolean;
};

export function launchRows(site: SiteData, index: IndexView, model: TrackedModel): LaunchRow[] {
  if (!model.launched_on) return [];
  const launch = model.launched_on;
  const evidence = new Map(index.forModel(model).map((item) => [item.id, item]));
  const dayOf = (date: string) => Math.max(1, daysBetween(launch, date) + 1);
  return index.members
    .flatMap((member): LaunchRow[] => {
      const product = site.products.find((item) => item.id === member.id);
      const official = product && officialRows(product, model.id).find((row) => row.had && !row.legacy);
      const seen = evidence.get(member.id);
      if (!official && !seen) return [];
      const firstParty = isFirstParty(member, model);
      const testedDays = [...(seen?.tests.keys() ?? [])].filter((date) => date >= launch).sort();
      const marks = Array.from({ length: LAUNCH_DAYS }, (_, i): DayMark => {
        const date = addDays(launch, i);
        return seen?.tests.get(date) ?? (date > index.lastDay ? "ahead" : "untested");
      });
      const [basis, date] = firstParty
        ? (["announced", launch] as const)
        : seen?.firstWorked && (!official?.from || seen.firstWorked <= official.from)
          ? (["worked", seen.firstWorked] as const)
          : official?.from
            ? (["official", official.from] as const)
            : (["listed", seen?.lastListed] as const);
      return [{
        id: member.id,
        name: member.name,
        firstParty,
        tiers: official?.label,
        marks,
        day: date ? dayOf(date) : undefined,
        basis,
        failedDays: date ? testedDays.filter((d) => d < date && seen!.tests.get(d) === "failed").map(dayOf) : [],
        startedThatDay: testedDays[0] === date,
        hasTests: testedDays.length > 0,
      }];
    })
    .sort((a, b) => Number(b.firstParty) - Number(a.firstParty) || Number(b.hasTests) - Number(a.hasTests) || (a.day ?? 99) - (b.day ?? 99) || a.name.localeCompare(b.name));
}

/** A card is worth drawing once a scheduled test falls inside the first 14 days, or while they are still running. */
export function hasLaunchCard(model: TrackedModel, rows: LaunchRow[], dataDay: string): boolean {
  if (!model.launched_on || rows.length === 0) return false;
  const running = addDays(model.launched_on, LAUNCH_DAYS - 1) >= dataDay;
  return running || rows.some((row) => row.marks.some((mark) => mark !== "untested" && mark !== "ahead"));
}
