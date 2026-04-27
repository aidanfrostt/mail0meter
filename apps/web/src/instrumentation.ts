/**
 * Next.js instrumentation hook (optional).
 * Env for Node routes is loaded from `src/lib/load-root-env.ts` (imported by `db` / `gmail`)
 * so Turbopack workers still see repo-root `.env` without pulling `fs` into Edge bundles.
 */
export async function register() {}
