import { describe, expect, it } from "vitest";
import { rowMatches, uniqueSorted } from "../src/lib/lookup";

const row = {
  model: "k3.1-pro",
  product: "Kimi Code",
  result: "available",
  entry: "channel-kimi-plan (member_coding)",
  searchText: "k3.1-pro model-k3.1-pro-88b17c294a",
};

describe("evidence lookup", () => {
  it("matches a model search and the selected product, result, and entry", () => {
    expect(
      rowMatches(row, {
        query: "K3.1",
        product: "Kimi Code",
        result: "available",
        entry: "channel-kimi-plan (member_coding)",
      }),
    ).toBe(true);
  });

  it("rejects a row when any selected filter does not match", () => {
    expect(
      rowMatches(row, {
        query: "k3.1",
        product: "Cursor",
        result: "",
        entry: "",
      }),
    ).toBe(false);
    expect(
      rowMatches(row, {
        query: "missing-model",
        product: "",
        result: "",
        entry: "",
      }),
    ).toBe(false);
  });

  it("lists unique filter values in name order", () => {
    expect(uniqueSorted(["Kimi Code", "Cursor", "Kimi Code", ""])).toEqual([
      "Cursor",
      "Kimi Code",
    ]);
  });
});
