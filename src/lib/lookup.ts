export type LookupFilters = {
  query: string;
  product: string;
  result: string;
  entry: string;
};

export type LookupRow = {
  model: string;
  product: string;
  result: string;
  entry: string;
  searchText: string;
};

export function normalizeQuery(value: string): string {
  return value.trim().toLowerCase();
}

export function rowMatches(row: LookupRow, filters: LookupFilters): boolean {
  const query = normalizeQuery(filters.query);
  if (query && !row.searchText.includes(query)) {
    return false;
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
