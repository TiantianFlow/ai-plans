import path from "node:path";
import { describe, expect, it } from "vitest";
import {
  ALLOWANCE_NOT_RECORDED,
  amountLabel,
  buildPlanQuotaViews,
} from "../src/lib/quota";
import { repoRoot } from "../src/lib/paths";
import { loadAndValidate } from "../src/lib/validate";
import { copyFixture, readJson, writeJson } from "./helpers";
import { ValidationError } from "../src/lib/errors";

describe("plan quota display", () => {
  it("says the allowance is not recorded for every production plan", () => {
    const catalog = loadAndValidate(
      path.join(repoRoot(), "data/public-data.json"),
    );
    const products = new Map(catalog.products.map((item) => [item.id, item]));
    const views = buildPlanQuotaViews(
      catalog.planVersions,
      catalog.quotas,
      products,
    );

    expect(catalog.quotas).toEqual([]);
    expect(views.length).toBe(catalog.planVersions.length);
    expect(views.length).toBeGreaterThan(0);
    expect(views.every((view) => view.recorded === false)).toBe(true);
    expect(ALLOWANCE_NOT_RECORDED).toBe("Allowance is not recorded.");
  });

  it("shows a known amount and keeps an omitted amount unknown", () => {
    expect(
      amountLabel({
        id: "quota-known",
        plan_version: "plan-a",
        amount: 100,
        unit: "requests",
        window: "5h",
        observed_on: "2026-12-23",
        source_url: "https://example.test/quota",
      }),
    ).toBe("100");
    expect(
      amountLabel({
        id: "quota-unknown",
        plan_version: "plan-b",
        unit: "unknown",
        window: "unknown",
        observed_on: "2026-12-23",
        source_record_id: "quota-unknown",
      }),
    ).toBe("unknown");
  });

  it("rejects a quota record with no source and names the file", () => {
    const file = copyFixture("demo");
    const data = readJson(file);
    data.quotas = [
      {
        id: "fixture-quota-no-source",
        plan_version: "fixture-lab-legacy-tier-a",
        amount: 10,
        unit: "requests",
        window: "day",
        observed_on: "2026-12-23",
      },
    ];
    writeJson(file, data);
    try {
      loadAndValidate(file);
      throw new Error("expected validation to fail");
    } catch (error) {
      expect(error).toBeInstanceOf(ValidationError);
      expect((error as ValidationError).issues.join("\n")).toMatch(
        /public-data\.json: quota "fixture-quota-no-source" has no source/,
      );
    }
  });
});
