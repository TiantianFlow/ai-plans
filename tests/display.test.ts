import path from "node:path";
import { describe, expect, it } from "vitest";
import { buildEvidenceRows } from "../src/lib/display";
import { repoRoot } from "../src/lib/paths";
import { loadAndValidate } from "../src/lib/validate";

describe("evidence display", () => {
  it("lists production rows with unknown tier, entry, source, and checked date", () => {
    const catalog = loadAndValidate(
      path.join(repoRoot(), "data/public-data.json"),
    );
    const products = new Map(catalog.products.map((item) => [item.id, item]));
    const channels = new Map(
      catalog.products.flatMap((product) =>
        product.channels.map((channel) => [channel.id, channel] as const),
      ),
    );
    const models = new Map(catalog.models.map((item) => [item.id, item]));
    const features = new Map(catalog.features.map((item) => [item.id, item]));
    const plans = new Map(catalog.planVersions.map((item) => [item.id, item]));
    const rows = buildEvidenceRows(catalog.evidence, {
      products,
      channels,
      models,
      features,
      plans,
      planVersions: catalog.planVersions,
    });

    expect(rows.length).toBe(catalog.evidence.length);
    const sample = rows.find((row) => row.model && row.tier === "unknown");
    expect(sample).toBeDefined();
    expect(sample?.entry).toBeTruthy();
    expect(sample?.sourceRecordId || sample?.sourceUrl).toBeTruthy();
    expect(sample?.checkedOn).toBeTruthy();
    expect(sample?.matchesPlans).toBe(0);
    expect(rows.every((row) => row.model === row.model.toLowerCase())).toBe(
      true,
    );
    expect(rows.some((row) => row.model === "claude-sonnet-5.5")).toBe(true);
    expect(rows.some((row) => row.model === "claude-sonnet-5-5")).toBe(false);
  });
});
