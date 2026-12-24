#!/usr/bin/env node
import { ValidationError } from "../src/lib/errors";
import { resolveDataPath } from "../src/lib/paths";
import { loadSiteData } from "../src/lib/site/load";
import { loadAndValidate } from "../src/lib/validate";

const argPath = process.argv[2];
const dataPath = resolveDataPath(argPath);

try {
  const catalog = loadAndValidate(dataPath);
  const counts = [
    `${catalog.products.length} products`,
    `${catalog.models.length} models`,
    `${catalog.planVersions.length} plan versions`,
    `${catalog.features.length} features`,
    `${catalog.evidence.length} evidence records`,
    `${catalog.quotas.length} quota records`,
  ];
  console.log(`Validated ${dataPath}`);
  console.log(counts.join(", "));
  const site = loadSiteData(catalog.path, {
    fixture: catalog.fixture,
    indexProducts: catalog.products.map((item) => item.id),
  });
  const plans = site.products.flatMap((item) => item.snapshots[item.snapshots.length - 1].plans);
  console.log(`Site data: ${site.products.length} products, ${plans.length} plans, ${site.models.length} models`);
} catch (error) {
  if (error instanceof ValidationError) {
    console.error(`Validation failed for ${dataPath}`);
    for (const item of error.issues) {
      console.error(item);
    }
    process.exit(1);
  }
  throw error;
}
