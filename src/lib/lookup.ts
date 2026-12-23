import { nameMatchesQuery } from "./models";

export type LookupFilters = {
  query: string;
  model: string;
  product: string;
  result: string;
  entry: string;
};

export type LookupRow = {
  model: string;
  aliases: string;
  product: string;
  result: string;
  entry: string;
  searchText: string;
};

export function normalizeQuery(value: string): string {
  return value.trim().toLowerCase();
}

export function rowMatches(row: LookupRow, filters: LookupFilters): boolean {
  const selected = filters.model.trim();
  const query = normalizeQuery(filters.query);
  if (selected) {
    if (row.model !== selected) {
      return false;
    }
  } else if (query) {
    const aliases = row.aliases
      .split("\n")
      .map((item) => item.trim())
      .filter(Boolean);
    if (!nameMatchesQuery(row.model, aliases, query)) {
      return false;
    }
  }
  if (filters.product && row.product !== filters.product) {
    return false;
  }
  if (filters.result && row.result !== filters.result) {
    return false;
  }
  if (filters.entry && row.entry !== filters.entry) {
    return false;
  }
  return true;
}

export function uniqueSorted(values: string[]): string[] {
  return [...new Set(values.filter(Boolean))].sort((left, right) =>
    left.localeCompare(right),
  );
}

export function resolveSelectedModel(
  query: string,
  names: Array<{ canonical: string; aliases: string[] }>,
): string {
  const needle = normalizeQuery(query);
  if (!needle) return "";
  const exact = names.find((item) => item.canonical.toLowerCase() === needle);
  if (exact) return exact.canonical;
  const aliasExact = names.filter((item) =>
    item.aliases.some((alias) => alias.toLowerCase() === needle),
  );
  if (aliasExact.length === 1) return aliasExact[0].canonical;
  const matches = names.filter((item) =>
    nameMatchesQuery(item.canonical, item.aliases, needle),
  );
  return matches.length === 1 ? matches[0].canonical : "";
}
