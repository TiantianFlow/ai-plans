import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

export const PUBLIC_DATA_FILE = "public-data.json";

function looksLikeRepoRoot(dir: string): boolean {
  return (
    fs.existsSync(path.join(dir, "package.json")) &&
    fs.existsSync(path.join(dir, "fixtures")) &&
    fs.existsSync(path.join(dir, "data"))
  );
}

function walkUp(start: string): string | undefined {
  let current = path.resolve(start);
  while (true) {
    if (looksLikeRepoRoot(current)) {
      return current;
    }
    const parent = path.dirname(current);
    if (parent === current) {
      return undefined;
    }
    current = parent;
  }
}

export function repoRoot(): string {
  const fromCwd = walkUp(process.cwd());
  if (fromCwd) {
    return fromCwd;
  }
  const here = path.dirname(fileURLToPath(import.meta.url));
  return walkUp(here) ?? process.cwd();
}

export function resolveDataPath(explicit?: string): string {
  const fromEnv = process.env.AI_PLANS_DATA?.trim();
  const chosen = explicit?.trim() || fromEnv;
  const resolved = chosen
    ? path.isAbsolute(chosen)
      ? chosen
      : path.resolve(repoRoot(), chosen)
    : path.resolve(repoRoot(), "fixtures/demo");

  if (fs.existsSync(resolved) && fs.statSync(resolved).isDirectory()) {
    return path.join(resolved, PUBLIC_DATA_FILE);
  }
  return resolved;
}
