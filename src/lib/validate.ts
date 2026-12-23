import fs from "node:fs";
import path from "node:path";
import { issue, ValidationError } from "./errors";
import { loadCatalog } from "./load";
import {
  UNCONFIRMED_RESULTS,
  type Catalog,
  type Evidence,
  type Quota,
} from "./schema";

const SENSITIVE_KEYS = new Set([
  "api_key",
  "apikey",
  "api-key",
  "secret",
  "token",
  "access_token",
  "refresh_token",
  "password",
  "authorization",
  "cookie",
  "cookies",
  "private_key",
  "session",
  "session_id",
  "account",
  "account_id",
  "request_body",
  "raw_log",
  "raw_logs",
  "host_path",
  "local_path",
  "machine_path",
]);

function displayPath(filePath: string): string {
  return path.relative(process.cwd(), filePath) || filePath;
}

function collectSensitiveKeys(
  value: unknown,
  found: string[],
  trail: string[] = [],
): void {
  if (Array.isArray(value)) {
    value.forEach((item, index) =>
      collectSensitiveKeys(item, found, [...trail, String(index)]),
    );
    return;
  }
  if (!value || typeof value !== "object") {
    return;
  }
  for (const [key, nested] of Object.entries(value as Record<string, unknown>)) {
    if (SENSITIVE_KEYS.has(key.toLowerCase())) {
      found.push([...trail, key].join("."));
    }
    collectSensitiveKeys(nested, found, [...trail, key]);
  }
}

function indexById<T extends { id: string }>(
  records: T[],
  file: string,
  issues: string[],
): Map<string, T> {
  const map = new Map<string, T>();
  for (const record of records) {
    if (map.has(record.id)) {
      issues.push(issue(file, `duplicate ID "${record.id}"`));
      continue;
    }
    map.set(record.id, record);
  }
  return map;
}

function requireRef(
  ids: Map<string, unknown>,
  id: string | undefined,
  file: string,
  label: string,
  issues: string[],
  owner: string,
): void {
  if (!id) return;
  if (!ids.has(id)) {
    issues.push(issue(file, `${owner} references missing ${label} "${id}"`));
  }
}

function hasSource(record: Evidence): boolean {
  return Boolean(
    (record.source_url && record.source_url.trim()) ||
      (record.source_record_id && record.source_record_id.trim()),
  );
}

function isConfirmed(record: Evidence): boolean {
  return !UNCONFIRMED_RESULTS.has(record.result);
}

export function validateCatalog(catalog: Catalog): void {
  const issues: string[] = [];
  const file = displayPath(catalog.path);

  if (fs.existsSync(catalog.path)) {
    try {
      const parsed = JSON.parse(fs.readFileSync(catalog.path, "utf8"));
      const found: string[] = [];
      collectSensitiveKeys(parsed, found);
      for (const keyPath of found) {
        issues.push(issue(file, `sensitive field is not allowed (${keyPath})`));
      }
    } catch {
      // Parse errors are reported by the loader.
    }
  }

  const products = indexById(catalog.products, file, issues);
  const models = indexById(catalog.models, file, issues);
  const plans = indexById(catalog.planVersions, file, issues);
  const features = indexById(catalog.features, file, issues);
  const evidence = indexById(catalog.evidence, file, issues);
  const quotas = indexById(catalog.quotas, file, issues);
  const channels = new Map<string, { productId: string }>();

  const globalIds = new Map<string, string>();
  const collections: Array<[string, Array<{ id: string }>]> = [
    ["products", catalog.products],
    ["models", catalog.models],
    ["plan_versions", catalog.planVersions],
    ["features", catalog.features],
    ["evidence", catalog.evidence],
    ["quotas", catalog.quotas],
  ];
  for (const [kind, records] of collections) {
    for (const record of records) {
      if (globalIds.has(record.id)) {
        issues.push(issue(file, `duplicate ID "${record.id}"`));
      } else {
        globalIds.set(record.id, kind);
      }
    }
  }

  for (const product of catalog.products) {
    for (const channel of product.channels) {
      if (channels.has(channel.id) || globalIds.has(channel.id)) {
        issues.push(issue(file, `duplicate ID "${channel.id}"`));
        continue;
      }
      globalIds.set(channel.id, "channel");
      channels.set(channel.id, { productId: product.id });
    }
  }

  for (const plan of catalog.planVersions) {
    requireRef(products, plan.product, file, "product", issues, plan.id);
  }

  for (const feature of catalog.features) {
    requireRef(products, feature.product, file, "product", issues, feature.id);
  }

  for (const record of catalog.evidence) {
    requireRef(products, record.product, file, "product", issues, record.id);
    requireRef(channels, record.channel, file, "channel", issues, record.id);
    requireRef(plans, record.plan_version, file, "plan version", issues, record.id);
    requireRef(models, record.model, file, "model", issues, record.id);
    requireRef(features, record.feature, file, "feature", issues, record.id);
    requireRef(evidence, record.corrects, file, "evidence", issues, record.id);

    const channel = channels.get(record.channel);
    if (channel && channel.productId !== record.product) {
      issues.push(
        issue(
          file,
          `${record.id} channel "${record.channel}" does not belong to product "${record.product}"`,
        ),
      );
    }

    if (record.plan_version) {
      const plan = plans.get(record.plan_version);
      if (plan && plan.product !== record.product) {
        issues.push(
          issue(
            file,
            `${record.id} plan version "${record.plan_version}" does not belong to product "${record.product}"`,
          ),
        );
      }
      if (record.tier_scope && record.tier_scope !== "specific") {
        issues.push(
          issue(
            file,
            `${record.id} sets plan_version and tier_scope "${record.tier_scope}"`,
          ),
        );
      }
    } else if (record.tier_scope !== "all" && record.tier_scope !== "unknown") {
      issues.push(
        issue(
          file,
          `${record.id} must set plan_version, or tier_scope "all" or "unknown"`,
        ),
      );
    }

    if (record.capability === "model_access" && !record.model) {
      issues.push(issue(file, `${record.id} model_access requires a model`));
    }
    if (record.capability === "feature" && !record.feature) {
      issues.push(issue(file, `${record.id} feature evidence requires a feature`));
    }
    if (isConfirmed(record) && !hasSource(record)) {
      issues.push(
        issue(file, `confirmed record "${record.id}" has no source`),
      );
    }
  }

  for (const quota of catalog.quotas) {
    requireRef(plans, quota.plan_version, file, "plan version", issues, quota.id);
    requireRef(quotas, quota.corrects, file, "quota", issues, quota.id);
    if (quota.corrects === quota.id) {
      issues.push(issue(file, `quota "${quota.id}" cannot correct itself`));
    }
    if (!hasQuotaSource(quota)) {
      issues.push(issue(file, `quota "${quota.id}" has no source`));
    }
    if (quota.amount !== undefined && !Number.isFinite(quota.amount)) {
      issues.push(issue(file, `quota "${quota.id}" amount must be a finite number`));
    }
  }

  if (issues.length > 0) {
    throw new ValidationError(issues);
  }
}

function hasQuotaSource(record: Quota): boolean {
  return Boolean(
    (record.source_url && record.source_url.trim()) ||
      (record.source_record_id && record.source_record_id.trim()),
  );
}

export function loadAndValidate(filePath: string): Catalog {
  const catalog = loadCatalog(filePath);
  validateCatalog(catalog);
  return catalog;
}
