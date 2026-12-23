import type {
  Channel,
  Evidence,
  Feature,
  Model,
  PlanVersion,
  Product,
} from "./schema";
import { matchingPlans } from "./match";
import { canonicalizeModelName, modelSearchTerms } from "./models";

export type EvidenceRow = {
  id: string;
  model: string;
  product: string;
  plan: string;
  tier: string;
  entry: string;
  result: string;
  sourceUrl?: string;
  sourceRecordId?: string;
  checkedOn: string;
  conditions?: string;
  matchesPlans: number;
  searchText: string;
  aliases: string[];
};

export function capabilityLabel(
  record: Evidence,
  models: Map<string, Model>,
  features: Map<string, Feature>,
): string {
  if (record.capability === "feature") {
    const feature = record.feature ? features.get(record.feature) : undefined;
    return feature?.name ?? record.feature ?? "feature";
  }
  const model = record.model ? models.get(record.model) : undefined;
  const raw = model?.display_name ?? record.model;
  return raw ? canonicalizeModelName(raw) : "—";
}

export function productLabel(
  record: Evidence,
  products: Map<string, Product>,
): string {
  return products.get(record.product)?.name ?? record.product;
}

export function planLabel(
  record: Evidence,
  plans: Map<string, PlanVersion>,
): string {
  if (!record.plan_version) {
    return "—";
  }
  const plan = plans.get(record.plan_version);
  return plan ? `${plan.generation} / ${plan.id}` : record.plan_version;
}

export function tierLabel(
  record: Evidence,
  plans: Map<string, PlanVersion>,
): string {
  if (record.plan_version) {
    const plan = plans.get(record.plan_version);
    return plan?.tier ?? record.plan_version;
  }
  if (record.tier_scope === "all") {
    return "all";
  }
  return "unknown";
}

export function entryLabel(
  record: Evidence,
  channels: Map<string, Channel>,
): string {
  const channel = channels.get(record.channel);
  if (!channel) {
    return record.channel;
  }
  return channel.region
    ? `${channel.id} (${channel.kind}, ${channel.region})`
    : `${channel.id} (${channel.kind})`;
}

export function buildEvidenceRows(
  evidence: Evidence[],
  lookups: {
    products: Map<string, Product>;
    channels: Map<string, Channel>;
    models: Map<string, Model>;
    features: Map<string, Feature>;
    plans: Map<string, PlanVersion>;
    planVersions: PlanVersion[];
  },
): EvidenceRow[] {
  return [...evidence]
    .map((record) => {
      const model = record.model ? lookups.models.get(record.model) : undefined;
      const modelLabel = capabilityLabel(record, lookups.models, lookups.features);
      const aliases = model
        ? [
            ...new Set(
              [...lookups.models.values()]
                .filter(
                  (item) =>
                    canonicalizeModelName(item.display_name) === modelLabel,
                )
                .flatMap((item) => modelSearchTerms(item))
                .filter((term) => term !== modelLabel),
            ),
          ]
        : [];
      const searchParts = [modelLabel, record.model ?? "", ...aliases];
      return {
        id: record.id,
        model: modelLabel,
        product: productLabel(record, lookups.products),
        plan: planLabel(record, lookups.plans),
        tier: tierLabel(record, lookups.plans),
        entry: entryLabel(record, lookups.channels),
        result: record.result,
        sourceUrl: record.source_url,
        sourceRecordId: record.source_record_id,
        checkedOn: record.checked_on,
        conditions: record.conditions,
        matchesPlans: matchingPlans(record, lookups.planVersions).length,
        searchText: searchParts.join(" ").toLowerCase(),
        aliases,
      };
    })
    .sort((left, right) => {
      const byProduct = left.product.localeCompare(right.product);
      if (byProduct !== 0) return byProduct;
      const byModel = left.model.localeCompare(right.model);
      if (byModel !== 0) return byModel;
      return left.id.localeCompare(right.id);
    });
}
