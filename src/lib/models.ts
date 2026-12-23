import type { Model } from "./schema";

export function canonicalizeModelName(name: string): string {
  let value = name.trim().toLowerCase();
  value = value.replace(/[·•]/g, " ");
  value = value.replace(/[\s_]+/g, "-");
  value = value.replace(/-+/g, "-");
  value = value.replace(/(^|-)([a-z]*\d+)p(\d+)(?=-|$)/g, "$1$2.$3");
  value = value.replace(/(^|-)v41(?=-|$)/g, "$1v4.1");

  let previous = "";
  while (previous !== value) {
    previous = value;
    value = value.replace(/(^|-)(\d{1,2})-(\d{1,2})(?=-|$)/g, "$1$2.$3");
  }

  value = value.replace(
    /^claude-(\d+(?:\.\d+)?)-(haiku|sonnet|opus|fable)(?=-|$)/,
    "claude-$2-$1",
  );

  return value.replace(/^-+|-+$/g, "");
}

export function modelSearchTerms(model: Model): string[] {
  return [
    canonicalizeModelName(model.display_name),
    model.display_name,
    model.id,
    ...(model.aliases ?? []),
  ];
}

export function uniqueCanonicalNames(models: Model[]): string[] {
  return [
    ...new Set(models.map((model) => canonicalizeModelName(model.display_name))),
  ].sort((left, right) => left.localeCompare(right));
}

export function aliasesForCanonical(
  models: Model[],
): Map<string, string[]> {
  const grouped = new Map<string, Set<string>>();
  for (const model of models) {
    const canonical = canonicalizeModelName(model.display_name);
    const aliases = grouped.get(canonical) ?? new Set<string>();
    for (const term of [model.display_name, ...(model.aliases ?? [])]) {
      if (term && term !== canonical) {
        aliases.add(term);
      }
    }
    grouped.set(canonical, aliases);
  }
  return new Map(
    [...grouped.entries()].map(([name, aliases]) => [
      name,
      [...aliases].sort((left, right) => left.localeCompare(right)),
    ]),
  );
}

export function nameMatchesQuery(
  canonical: string,
  aliases: string[],
  query: string,
): boolean {
  const needle = query.trim().toLowerCase();
  if (!needle) return true;
  if (canonical.toLowerCase().includes(needle)) return true;
  return aliases.some((alias) => alias.toLowerCase().includes(needle));
}
