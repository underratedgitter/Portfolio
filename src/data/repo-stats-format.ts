export type RepoStats = {
  repo: string;
  ci?: "passing" | "failing";
  tests?: number;
  /** YYYY-MM-DD the figures were read. */
  checkedAt: string;
};

const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];

/** "CI passing · 869 tests · 14 Dec 2026", or null when there is nothing to say. */
export function describeStats(stats: RepoStats | undefined): string | null {
  if (!stats || (!stats.ci && stats.tests === undefined)) return null;
  const [year, month, day] = stats.checkedAt.split("-").map(Number);
  const parts = [
    stats.ci && `CI ${stats.ci}`,
    stats.tests !== undefined && `${stats.tests.toLocaleString("en-GB")} tests`,
    `${day} ${MONTHS[month - 1]} ${year}`,
  ];
  return parts.filter(Boolean).join(" · ");
}
