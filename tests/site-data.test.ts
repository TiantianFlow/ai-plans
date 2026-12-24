import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { repoRoot } from "../src/lib/paths";
import { loadSiteData } from "../src/lib/site/load";
import { readJson, writeJson } from "./helpers";

function copySite(): string {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "ai-plans-site-"));
  fs.cpSync(path.join(repoRoot(), "data", "site"), path.join(dir, "site"), { recursive: true });
  return dir;
}
const load = (dir: string, fixture = false) => loadSiteData(path.join(dir, "public-data.json"), { fixture });
type Editable = { snapshots: { first_seen: string; checked_on: string; plans: Record<string, unknown>[]; models: { model: string }[] }[] };
function edit(dir: string, change: (product: Editable) => void) {
  const file = path.join(dir, "site", "products", "opendesign.json");
  const product = readJson(file) as unknown as Editable;
  change(product);
  writeJson(file, product);
}

describe("site data", () => {
  it("accepts the committed files", () => {
    expect(load(copySite()).products.length).toBeGreaterThan(0);
  });
  it("allows a fixture with no site folder but not production", () => {
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), "ai-plans-site-"));
    expect(load(dir, true).models).toEqual([]);
    expect(() => load(dir)).toThrow(/folder is missing/);
  });
  it.each<[string, (product: Editable) => void, RegExp]>([
    ["an unknown model", (p) => { p.snapshots[0].models[0].model = "nope"; }, /unknown model "nope"/],
    ["a plan with no price", (p) => { delete p.snapshots[0].plans[0].price_usd; }, /has no price/],
    ["a pool model on a plan with no pool", (p) => { delete p.snapshots[0].plans[0].pool_usd; }, /has no pool_usd/],
    ["an impossible date", (p) => { p.snapshots[0].checked_on = "2026-02-30"; }, /real day/],
    ["a misspelled field", (p) => { p.snapshots[0].plans[0].prise = 1; }, /prise/],
    ["overlapping snapshots", (p) => { p.snapshots.push(structuredClone(p.snapshots[0])); }, /overlaps/],
  ])("rejects %s", (_, change, message) => {
    const dir = copySite();
    edit(dir, change);
    expect(() => load(dir)).toThrow(message);
  });
});
