import { describe, expect, it } from "vitest";
import {
  allowanceIn, axisTicks, countDays, hasLaunchCard, IndexView, launchRows, officialRows, planRefs, planRows, rankPlans, rangeOf, speedWeeks, tierLabel, tierRefs,
} from "../src/lib/site/compute";
import type { SiteData, SiteProduct, Snapshot, TrackedModel } from "../src/lib/site/schema";
import type { Catalog, Evidence } from "../src/lib/schema";

const DAY = "2026-02-28";
const model = (id: string, extra: Partial<TrackedModel> = {}): TrackedModel => ({ id, name: id, maker: "Maker", maker_zh: "厂商", index_names: [id], ...extra });
const snap = (first: string, checked: string, extra: Partial<Snapshot>): Snapshot => ({ first_seen: first, checked_on: checked, sources: ["https://example.com/"], plans: [], models: [], ...extra });
const product = (id: string, snapshots: Snapshot[], extra: Partial<SiteProduct> = {}): SiteProduct => ({ id, name: id.toUpperCase(), maker: null, index_product: null, snapshots, ...extra });
const data = (products: SiteProduct[], models = [model("m")]): SiteData => ({ limits: [15, 30], maxTimes: 2, models, products, speed: [] });

const pool = snap(DAY, DAY, {
  plans: [{ id: "go", name: "Go", price_usd: 10, pool_usd: 60, credit_usd: 0 }, { id: "plus", name: "Plus", price_usd: 20, pool_usd: 80, credit_usd: 20 }],
  models: [{ model: "m", plans: ["go", "plus"], pool_multiplier: 0.5 }, { model: "top", plans: ["plus"], credit_only: true }],
});
const fixed = (usd: number, first = DAY, checked = DAY) => snap(first, checked, { plans: [{ id: "a", name: "A", price_usd: 12 }], models: [{ model: "m", plans: ["a"], monthly_usd: { a: usd } }] });
const silent = snap(DAY, DAY, { plans: [{ id: "s", name: "S", price_usd: 14 }], models: [{ model: "m", plans: ["s"] }] });

function catalog(evidence: Partial<Evidence>[]): Catalog {
  return {
    path: "", fixture: true, planVersions: [], features: [], quotas: [],
    products: [
      { id: "product-x", name: "X", channels: [{ id: "x-plan", kind: "member_coding" }, { id: "x-api", kind: "paid_api" }] },
      { id: "product-y", name: "Y", channels: [{ id: "y-plan", kind: "member_coding" }] },
    ],
    models: [{ id: "model-m", vendor: "v", display_name: "M" }],
    evidence: evidence.map((item, i) => ({ id: `e${i}`, product: "product-x", channel: "x-plan", model: "model-m", capability: "model_access", result: "available", checked_on: DAY, source_record_id: "probe-1", ...item }) as Evidence),
  };
}

describe("allowance", () => {
  it("divides the pool by the multiplier and adds credits", () => {
    expect(allowanceIn(pool, "go", "m")).toEqual({ usd: 120 });
    expect(allowanceIn(pool, "plus", "m")).toEqual({ usd: 180 });
    expect(allowanceIn(pool, "plus", "top")).toEqual({ usd: 20 });
    expect(allowanceIn(pool, "go", "top")).toBeUndefined();
  });
  it("stays unknown when the plan states none, never zero", () => {
    expect(allowanceIn(silent, "s", "m")).toBeUndefined();
  });
});

describe("ranking", () => {
  it("ranks by dollars of usage per dollar inside one price range", () => {
    const [range] = rankPlans(data([product("x", [pool]), product("y", [fixed(60)]), product("z", [silent])]), model("m"));
    expect(range.plans.map((row) => [row.ref.name, row.rank, row.perDollar])).toEqual([["X Go", 1, 12], ["Y A", 2, 5], ["Z S", undefined, undefined]]);
  });
  it("gives equal plans the same rank and leaves a lone allowance unranked", () => {
    const tie = rankPlans(data([product("x", [pool]), product("y", [fixed(144)])]), model("m"));
    expect(tie[0].plans.map((row) => row.rank)).toEqual([1, 1]);
    const lone = rankPlans(data([product("y", [fixed(60)]), product("z", [silent])]), model("m"));
    expect(lone[0].plans.map((row) => row.rank)).toEqual([undefined, undefined]);
  });
  it("puts a price on a limit into the higher range", () => {
    expect(rangeOf(15, [15, 30])).toEqual({ from: 15, to: 30 });
    expect(rangeOf(1000, [15, 30])).toEqual({ from: 30, to: Infinity });
  });
  it("picks round axis marks", () => {
    expect(axisTicks(14.3)).toEqual([0, 5, 10]);
    expect(axisTicks(0)).toEqual([0]);
  });
});

describe("tiers", () => {
  it("follows the newest data, skips tiers no longer sold and leaves other products out", () => {
    const plan = (id: string, price_usd?: number, legacy?: boolean) => ({ id, name: id, price_usd, legacy });
    const old = snap("2026-01-01", "2026-01-31", { plans: [plan("go", 10), plan("plus", 20)] });
    const now = snap(DAY, DAY, { plans: [plan("lite", 5), plan("go", 10), plan("plus", 20, true), plan("team")] });
    const site = data([product("x", [old, now]), product("y", [fixed(60)])]);
    expect(tierRefs(site, planRefs(site)[1]).map((ref) => ref.key)).toEqual(["x-lite", "x-go"]);
  });
});

describe("plan comparison", () => {
  const none = () => [];
  const site = data([product("x", [pool]), product("y", [fixed(60)]), product("z", [silent])]);
  const go = planRefs(site)[0];
  it("compares per dollar in the same range and in total for the whole plan", () => {
    expect(planRows(site, go, "range", DAY, none)[0]).toMatchObject({ ratio: 12 / 5, against: { name: "Y A" } });
    expect(planRows(site, go, "whole", DAY, none)[0].ratio).toBe(2);
  });
  it("leaves far more expensive plans out of the whole plan comparison", () => {
    const priced = (price: number) => snap(DAY, DAY, { plans: [{ id: "a", name: "A", price_usd: price }], models: [{ model: "m", plans: ["a"], monthly_usd: { a: 600 } }] });
    const against = (price: number) => planRows(data([product("x", [pool]), product("y", [priced(price)])]), go, "whole", DAY, none)[0];
    expect(against(20)).toMatchObject({ ratio: 0.2, against: { name: "Y A" } });
    expect(against(21)).toMatchObject({ ratio: undefined, against: undefined, silent: [], perDollar: 12 });
  });
  it("names plans that have the model but state no allowance", () => {
    const row = planRows(data([product("x", [pool]), product("z", [silent])]), go, "range", DAY, none)[0];
    expect(row.ratio).toBeUndefined();
    expect(row.silent.map((item) => item.name)).toEqual(["Z S"]);
  });
  it("gives dollars of usage per dollar when there is nothing to compare", () => {
    const [row] = planRows(data([product("x", [pool])]), go, "range", DAY, none);
    expect(row).toMatchObject({ ratio: undefined, perDollar: 12 });
    const quiet = data([product("z", [silent])]);
    expect(planRows(quiet, planRefs(quiet)[0], "range", DAY, none)[0].perDollar).toBeUndefined();
  });
  it("orders models it can't compare by launch date, not by amount", () => {
    const models = [model("m", { launched_on: "2026-01-01" }), model("top", { launched_on: "2026-02-01" })];
    const alone = data([product("x", [pool])], models);
    expect(planRows(alone, planRefs(alone)[1], "range", DAY, none).map((row) => [row.model.id, row.allowance?.usd])).toEqual([["top", 20], ["m", 180]]);
  });
  it("works out a change when a new snapshot is added", () => {
    const moved = data([product("x", [pool]), product("y", [fixed(60)])]);
    moved.products[0].snapshots = [{ ...pool, first_seen: "2026-02-10", checked_on: "2026-02-20" }, { ...pool, plans: pool.plans.map((plan) => ({ ...plan, pool_usd: 30 })) }];
    moved.products[1].snapshots = [fixed(60, "2026-02-10", DAY)];
    const row = planRows(moved, planRefs(moved)[0], "range", DAY, none)[0];
    expect(row.weeks[0]).toBeUndefined();
    expect(row.changePct).toBe(-50);
  });
});

describe("index evidence", () => {
  const site = data([product("x", [pool], { index_product: "product-x" })], [model("m", { launched_on: "2026-02-20", launch_source: "https://example.com/" })]);
  const view = (evidence: Partial<Evidence>[]) => new IndexView(catalog(evidence), site);
  const on = (observed_on: string, result: Evidence["result"], source_record_id = "probe-1", extra: Partial<Evidence> = {}) => ({ observed_on, result, source_record_id, ...extra });

  it("marks single days from scheduled tests only", () => {
    const [found] = view([on("2026-02-22", "available", "ledger-1"), on("2026-02-23", "available"), on("2026-02-23", "inconclusive"), on("2026-02-24", "inconclusive"), on("2026-02-25", "untested")]).forModel(site.models[0]);
    expect(found.firstWorked).toBe("2026-02-22");
    expect([...found.tests]).toEqual([["2026-02-23", "partly"], ["2026-02-24", "failed"]]);
  });
  it("leaves pay-as-you-go API channels out", () => {
    expect(view([on("2026-02-22", "available", "ledger-1", { channel: "x-api" })]).forModel(site.models[0])).toEqual([]);
  });
  it("reports a model that has gone", () => {
    expect(view([on("2026-02-22", "available"), on("2026-02-24", "unavailable")]).forModel(site.models[0])[0].goneSince).toBe("2026-02-24");
  });
  it("counts launch days and earlier failures", () => {
    const index = view([on("2026-02-21", "inconclusive"), on("2026-02-22", "available"), on("2026-02-23", "untested", "catalog-1", { product: "product-y", channel: "y-plan" })]);
    const rows = launchRows(site, index, site.models[0]);
    expect(rows[0]).toMatchObject({ name: "X", day: 3, basis: "worked", failedDays: [2], hasTests: true });
    expect(rows[0].marks.slice(0, 5)).toEqual(["untested", "failed", "worked", "untested", "ahead"]);
    expect(rows[1]).toMatchObject({ name: "Y", day: 4, basis: "listed" });
    expect(hasLaunchCard(site.models[0], rows, DAY)).toBe(true);
    expect(hasLaunchCard({ ...site.models[0], launched_on: "2025-01-01" }, launchRows(site, index, { ...site.models[0], launched_on: "2025-01-01" }), DAY)).toBe(false);
  });
  it("counts tested days only", () => {
    expect(countDays(["worked", "partly", "failed", "untested", "ahead"])).toEqual({ worked: 1, partly: 1, tried: 3 });
  });
});

describe("tiers", () => {
  it("says and up only when the plans run to the top", () => {
    const ladder = snap(DAY, DAY, { plans: ["A", "B", "C"].map((name) => ({ id: name.toLowerCase(), name, price_usd: 1 })) });
    expect(tierLabel(ladder, ["b", "c"], false)).toMatchObject({ first: "B", andUp: true });
    expect(tierLabel(ladder, ["a", "b"], false)).toMatchObject({ andUp: false, names: ["A", "B"] });
    expect(tierLabel(ladder, ["c"], false).andUp).toBe(false);
  });
  it("keeps an end date when a product drops a model", () => {
    const dropped = product("x", [{ ...pool, first_seen: "2026-02-01", checked_on: "2026-02-10" }, { ...pool, models: [] }]);
    expect(officialRows(dropped, "m")[0]).toMatchObject({ from: "2026-02-01", until: "2026-02-10" });
  });
});

it("places a speed reading in its week", () => {
  const reading = { product: "x", model: "m", week_ending: "2026-02-21", tokens_per_second: 50, first_token_seconds: 1 };
  expect(speedWeeks({ ...data([]), speed: [reading] }, "x", "m", DAY)).toEqual([undefined, undefined, reading, undefined]);
});
