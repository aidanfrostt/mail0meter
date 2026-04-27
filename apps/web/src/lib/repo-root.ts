import fs from "fs";
import path from "path";

/** Walk up until we find `apps/web/package.json` (repo root = parent of `apps`). */
export function findRepoRootWithAppsWeb(start: string): string | undefined {
  let dir = path.resolve(start);
  for (let i = 0; i < 12; i++) {
    const marker = path.join(dir, "apps", "web", "package.json");
    if (fs.existsSync(marker)) return dir;
    const parent = path.dirname(dir);
    if (parent === dir) break;
    dir = parent;
  }
  return undefined;
}
