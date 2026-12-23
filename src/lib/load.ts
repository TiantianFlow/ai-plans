import fs from "node:fs";
import path from "node:path";
import { ZodError } from "zod";
import { issue, ValidationError } from "./errors";
import { publicDataSchema, type Catalog } from "./schema";

function displayPath(filePath: string): string {
  return path.relative(process.cwd(), filePath) || filePath;
}

function formatZodError(file: string, error: ZodError): string[] {
  return error.issues.map((item) => {
    const where = item.path.length > 0 ? ` (${item.path.join(".")})` : "";
    return issue(file, `${item.message}${where}`);
  });
}

export function loadCatalog(filePath: string): Catalog {
  const relative = displayPath(filePath);
  if (!fs.existsSync(filePath)) {
    throw new ValidationError([issue(relative, "file is missing")]);
  }

  let parsed: unknown;
  try {
    parsed = JSON.parse(fs.readFileSync(filePath, "utf8"));
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error);
    throw new ValidationError([
      issue(relative, `JSON could not be parsed: ${message}`),
    ]);
  }

  const result = publicDataSchema.safeParse(parsed);
  if (!result.success) {
    throw new ValidationError(formatZodError(relative, result.error));
  }

  return {
    path: filePath,
    fixture: result.data.fixture,
    notice: result.data.notice,
    products: result.data.products,
    models: result.data.models,
    planVersions: result.data.plan_versions,
    features: result.data.features,
    evidence: result.data.evidence,
    quotas: result.data.quotas ?? [],
  };
}
