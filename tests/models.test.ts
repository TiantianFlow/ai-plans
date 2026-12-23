import path from "node:path";
import { describe, expect, it } from "vitest";
import { uniqueCanonicalNames, canonicalizeModelName } from "../src/lib/models";
import { repoRoot } from "../src/lib/paths";
import { loadAndValidate } from "../src/lib/validate";

describe("canonical model names", () => {
  it("writes family before a dotted version", () => {
    expect(canonicalizeModelName("claude-sonnet-5-5")).toBe("claude-sonnet-5.5");
    expect(canonicalizeModelName("claude-sonnet-5.5")).toBe("claude-sonnet-5.5");
    expect(canonicalizeModelName("claude-5-6-sonnet-high")).toBe(
      "claude-sonnet-5.6-high",
    );
  });

  it("keeps effort and size variants as distinct models", () => {
    expect(canonicalizeModelName("claude-sonnet-5.6")).toBe("claude-sonnet-5.6");
    expect(canonicalizeModelName("claude-5-6-sonnet-high")).not.toBe(
      canonicalizeModelName("claude-sonnet-5.6"),
    );
    expect(canonicalizeModelName("claude-sonnet-5-5 · 1m")).toBe(
      "claude-sonnet-5.5-1m",
    );
    expect(canonicalizeModelName("claude-sonnet-5.5")).not.toBe(
      "claude-sonnet-5.5-1m",
    );
  });

  it("collapses only spelling variants in the production dataset", () => {
    const catalog = loadAndValidate(
      path.join(repoRoot(), "data/public-data.json"),
    );
    const names = uniqueCanonicalNames(catalog.models);
    expect(names).toContain("claude-sonnet-5.5");
    expect(names).toContain("claude-sonnet-5.6");
    expect(names).toContain("claude-sonnet-5.6-high");
    expect(names).not.toContain("claude-sonnet-5-5");
    expect(names).not.toContain("claude-5-6-sonnet-high");

    const sonnet55 = catalog.models.filter(
      (model) => canonicalizeModelName(model.display_name) === "claude-sonnet-5.5",
    );
    expect(sonnet55.length).toBeGreaterThan(1);
    expect(
      sonnet55.some((model) => model.aliases?.includes("claude-sonnet-5-5")),
    ).toBe(true);
  });
});
