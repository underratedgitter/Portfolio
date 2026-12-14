import type { RepoStats } from "./repo-stats-format";

// Written by scripts/repo-stats.mjs during `npm run build`; absent in a fresh checkout.
const files = import.meta.glob<Record<string, RepoStats>>("./generated/repo-stats.json", { eager: true, import: "default" });

export const repoStats: Record<string, RepoStats> = Object.values(files)[0] ?? {};

export const actionsUrl = (stats: RepoStats) => `https://github.com/${stats.repo}/actions`;
