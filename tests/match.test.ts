import path from "node:path";
import { describe, expect, it } from "vitest";
import { matchingPlans, plansWithSamePrice } from "../src/lib/match";
import { repoRoot } from "../src/lib/paths";
import { loadAndValidate } from "../src/lib/validate";

describe("plan matching", () => {
  const catalog = loadAndValidate(
    path.join(repoRoot(), "fixtures/demo/public-data.json"),
  );

  it("keeps same-price old and new plans as separate records", () => {
    const groups = plansWithSamePrice(catalog.planVersions);
    expect(groups).toHaveLength(1);
    expect(groups[0]?.map((plan) => plan.id).sort()).toEqual([
      "fixture-lab-current-tier-b",
      "fixture-lab-legacy-tier-a",
    ]);
    expect(groups[0]?.[0]?.id).not.toBe(groups[0]?.[1]?.id);
  });

  it("does not match an unknown tier to every plan", () => {
    const unknown = catalog.evidence.find(
      (item) => item.id === "fixture-evidence-unknown-tier",
    );
    expect(unknown).toBeDefined();
    expect(matchingPlans(unknown!, catalog.planVersions)).toEqual([]);

    const allTiers = {
      ...unknown!,
      id: "fixture-all-tiers",
      tier_scope: "all" as const,
      result: "unconfirmed" as const,
    };
    const matched = matchingPlans(allTiers, catalog.planVersions).map(
      (plan) => plan.id,
    );
    expect(matched.sort()).toEqual([
      "fixture-lab-current-tier-b",
      "fixture-lab-legacy-tier-a",
    ]);
  });

  it("does not match published unknown-scope production evidence to every plan", () => {
    const production = loadAndValidate(
      path.join(repoRoot(), "data/public-data.json"),
    );
    const unknown = production.evidence.filter(
      (item) => !item.plan_version && item.tier_scope === "unknown",
    );
    expect(unknown.length).toBeGreaterThan(0);
    for (const item of unknown) {
      expect(matchingPlans(item, production.planVersions)).toEqual([]);
    }
  });
});
