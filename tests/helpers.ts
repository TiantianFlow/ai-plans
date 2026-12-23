import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { repoRoot } from "../src/lib/paths";

export function copyFixture(name: string): string {
  const source = path.join(repoRoot(), "fixtures", name, "public-data.json");
  const targetDir = fs.mkdtempSync(path.join(os.tmpdir(), "ai-plans-"));
  const target = path.join(targetDir, "public-data.json");
  fs.copyFileSync(source, target);
  return target;
}

export function writeJson(file: string, value: unknown): void {
  fs.writeFileSync(file, `${JSON.stringify(value, null, 2)}\n`, "utf8");
}

export function readJson(file: string): Record<string, unknown> {
  return JSON.parse(fs.readFileSync(file, "utf8")) as Record<string, unknown>;
}
