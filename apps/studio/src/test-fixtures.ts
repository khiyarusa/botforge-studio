import { existsSync, readFileSync } from "node:fs";
import { resolve } from "node:path";

export function readFixture(relativePath: string): string {
  const candidates = [
    resolve(process.cwd(), "../../fixtures", relativePath),
    resolve(process.cwd(), "fixtures", relativePath),
    resolve(process.cwd(), "../fixtures", relativePath),
  ];
  const found = candidates.find((candidate) => existsSync(candidate));
  if (!found) {
    throw new Error(`Fixture not found: ${relativePath}`);
  }
  return readFileSync(found, "utf8");
}
