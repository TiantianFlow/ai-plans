import { resolveDataPath } from "./paths";
import { loadAndValidate } from "./validate";
import type { Catalog } from "./schema";

export function loadSiteCatalog(): Catalog {
  return loadAndValidate(resolveDataPath());
}
