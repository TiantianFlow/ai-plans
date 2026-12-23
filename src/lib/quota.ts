import type { PlanVersion, Product, Quota } from "./schema";

export const ALLOWANCE_NOT_RECORDED = "Allowance is not recorded.";

export type QuotaRecordView = {
  id: string;
  amountLabel: string;
  unit: string;
  window: string;
  sourceUrl?: string;
  sourceRecordId?: string;
  observedOn: string;
};

export type PlanQuotaView = {
  planId: string;
  product: string;
  generation: string;
  tier: string;
  recorded: boolean;
  records: QuotaRecordView[];
};

export function amountLabel(quota: Quota): string {
  if (quota.amount === undefined) {
    return "unknown";
  }
  return String(quota.amount);
}

export function buildPlanQuotaViews(
  plans: PlanVersion[],
  quotas: Quota[],
  products: Map<string, Product>,
): PlanQuotaView[] {
  const byPlan = new Map<string, Quota[]>();
  for (const quota of quotas) {
    const list = byPlan.get(quota.plan_version) ?? [];
    list.push(quota);
    byPlan.set(quota.plan_version, list);
  }

  return [...plans]
    .map((plan) => {
      const records = (byPlan.get(plan.id) ?? [])
        .slice()
        .sort((left, right) => left.id.localeCompare(right.id))
        .map((quota) => ({
          id: quota.id,
          amountLabel: amountLabel(quota),
          unit: quota.unit,
          window: quota.window,
          sourceUrl: quota.source_url,
          sourceRecordId: quota.source_record_id,
          observedOn: quota.observed_on,
        }));
      return {
        planId: plan.id,
        product: products.get(plan.product)?.name ?? plan.product,
        generation: plan.generation,
        tier: plan.tier,
        recorded: records.length > 0,
        records,
      };
    })
    .sort((left, right) => {
      const byProduct = left.product.localeCompare(right.product);
      if (byProduct !== 0) return byProduct;
      return left.planId.localeCompare(right.planId);
    });
}
