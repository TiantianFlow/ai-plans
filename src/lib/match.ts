import type { Evidence, PlanVersion } from "./schema";

export function plansWithSamePrice(plans: PlanVersion[]): PlanVersion[][] {
  const groups = new Map<string, PlanVersion[]>();
  for (const plan of plans) {
    if (!plan.price) continue;
    const key = `${plan.price.currency}:${plan.price.amount}:${plan.price.period}`;
    const group = groups.get(key) ?? [];
    group.push(plan);
    groups.set(key, group);
  }
  return [...groups.values()].filter((group) => group.length > 1);
}

export function matchingPlans(
  evidence: Evidence,
  plans: PlanVersion[],
): PlanVersion[] {
  const scope = evidence.plan_version
    ? "specific"
    : (evidence.tier_scope ?? "unknown");

  if (scope === "unknown") {
    return [];
  }

  const productPlans = plans.filter((plan) => plan.product === evidence.product);

  if (scope === "specific") {
    return productPlans.filter((plan) => plan.id === evidence.plan_version);
  }

  if (scope === "all") {
    return productPlans.filter((plan) => plan.tier !== "unknown");
  }

  return [];
}
