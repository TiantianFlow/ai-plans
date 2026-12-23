import path from "node:path";
import { describe, expect, it } from "vitest";
import { ValidationError } from "../src/lib/errors";
import { repoRoot } from "../src/lib/paths";
import { loadAndValidate } from "../src/lib/validate";
import { copyFixture, readJson, writeJson } from "./helpers";

describe("validation", () => {
  it("accepts the demo fixture", () => {
    const catalog = loadAndValidate(
      path.join(repoRoot(), "fixtures/demo/public-data.json"),
    );
    expect(catalog.evidence.length).toBeGreaterThan(0);
    expect(catalog.planVersions.map((plan) => plan.id)).toEqual(
      expect.arrayContaining([
        "fixture-lab-legacy-tier-a",
        "fixture-lab-current-tier-b",
      ]),
    );
  });

  it("accepts committed production data", () => {
    const catalog = loadAndValidate(path.join(repoRoot(), "data/public-data.json"));
    expect(catalog.fixture).toBe(false);
    expect(catalog.evidence.length).toBeGreaterThan(0);
    expect(catalog.models.length).toBeGreaterThan(0);
  });

  it("rejects duplicate IDs and names the file", () => {
    const file = copyFixture("demo");
    const data = readJson(file);
    const models = data.models as Array<Record<string, unknown>>;
    models.push({ ...models[0] });
    writeJson(file, data);
    try {
      loadAndValidate(file);
      throw new Error("expected validation to fail");
    } catch (error) {
      expect(error).toBeInstanceOf(ValidationError);
      expect((error as ValidationError).issues.join("\n")).toMatch(
        /public-data\.json: duplicate ID "fixture-model-alpha"/,
      );
    }
  });

  it("rejects broken references and names the file", () => {
    const file = copyFixture("demo");
    const data = readJson(file);
    const evidence = data.evidence as Array<Record<string, unknown>>;
    evidence[0] = { ...evidence[0], plan_version: "missing-plan" };
    writeJson(file, data);
    try {
      loadAndValidate(file);
      throw new Error("expected validation to fail");
    } catch (error) {
      expect(error).toBeInstanceOf(ValidationError);
      expect((error as ValidationError).issues.join("\n")).toMatch(
        /public-data\.json: fixture-evidence-alpha-legacy-official references missing plan version "missing-plan"/,
      );
    }
  });

  it("rejects a confirmed record with no source and names the file", () => {
    const file = path.join(
      repoRoot(),
      "fixtures/invalid-missing-source/public-data.json",
    );
    try {
      loadAndValidate(file);
      throw new Error("expected validation to fail");
    } catch (error) {
      expect(error).toBeInstanceOf(ValidationError);
      const text = (error as ValidationError).issues.join("\n");
      expect(text).toContain("public-data.json");
      expect(text).toContain(
        'confirmed record "fixture-confirmed-no-source" has no source',
      );
    }
  });
});
