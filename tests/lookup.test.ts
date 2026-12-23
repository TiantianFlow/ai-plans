import { describe, expect, it } from "vitest";
import { resolveSelectedModel, rowMatches, uniqueSorted } from "../src/lib/lookup";

const row = {
  model: "claude-sonnet-5.5",
  aliases: "claude-sonnet-5-5\nmodel-claude-sonnet-5-5-4572c980f4",
  product: "Cursor",
  result: "inconclusive",
  entry: "channel-cursor (member_coding)",
  searchText: "claude-sonnet-5.5 claude-sonnet-5-5",
};

const names = [
  {
    canonical: "claude-sonnet-5.5",
    aliases: ["claude-sonnet-5-5"],
  },
  {
    canonical: "claude-sonnet-5.5-1m",
    aliases: ["claude-sonnet-5-5 · 1m"],
  },
  {
    canonical: "claude-sonnet-5.6",
    aliases: ["claude-sonnet-5-6"],
  },
  {
    canonical: "claude-sonnet-5.6-high",
    aliases: ["claude-5-6-sonnet-high"],
  },
];

describe("evidence lookup", () => {
  it("matches a chosen canonical model and the selected product, result, and entry", () => {
    expect(
      rowMatches(row, {
        query: "claude-sonnet-5.5",
        model: "claude-sonnet-5.5",
        product: "Cursor",
        result: "inconclusive",
        entry: "channel-cursor (member_coding)",
      }),
    ).toBe(true);
  });

  it("finds rows that originally used an alias of the chosen model", () => {
    expect(resolveSelectedModel("claude-sonnet-5-5", names)).toBe(
      "claude-sonnet-5.5",
    );
    expect(
      rowMatches(row, {
        query: "claude-sonnet-5-5",
        model: "claude-sonnet-5.5",
        product: "",
        result: "",
        entry: "",
      }),
    ).toBe(true);
  });

  it("rejects a row when any selected filter does not match", () => {
    expect(
      rowMatches(row, {
        query: "claude-sonnet-5.5",
        model: "claude-sonnet-5.5",
        product: "Kimi Code",
        result: "",
        entry: "",
      }),
    ).toBe(false);
    expect(
      rowMatches(row, {
        query: "missing-model",
        model: "",
        product: "",
        result: "",
        entry: "",
      }),
    ).toBe(false);
  });

  it("keeps effort variants separate from the base model name", () => {
    expect(resolveSelectedModel("claude-sonnet-5.6-high", names)).toBe(
      "claude-sonnet-5.6-high",
    );
    expect(resolveSelectedModel("claude-sonnet-5.6", names)).toBe(
      "claude-sonnet-5.6",
    );
  });

  it("lists unique filter values in name order", () => {
    expect(uniqueSorted(["Kimi Code", "Cursor", "Kimi Code", ""])).toEqual([
      "Cursor",
      "Kimi Code",
    ]);
  });
});
