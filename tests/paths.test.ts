import path from "node:path";
import { describe, expect, it } from "vitest";
import { repoRoot, resolveDataPath } from "../src/lib/paths";

describe("data path", () => {
  it("defaults to the committed production dataset", () => {
    expect(resolveDataPath()).toBe(
      path.join(repoRoot(), "data/public-data.json"),
    );
  });

  it("still accepts an explicit fixture path", () => {
    expect(resolveDataPath("fixtures/demo")).toBe(
      path.join(repoRoot(), "fixtures/demo/public-data.json"),
    );
  });
});
