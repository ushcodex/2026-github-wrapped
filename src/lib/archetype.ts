import type { ProfileStats } from "../config.js";

export type DeveloperArchetype = {
  id:
    | "streak-titan"
    | "pr-catalyst"
    | "midnight-architect"
    | "dawn-sprinter"
    | "polyglot-voyager"
    | "weekend-builder"
    | "open-source-scout"
    | "steady-craftsman"
    | "code-explorer";
  title: string;
  tagline: string;
  badge: string;
  accentColor: string;
  traits: string[];
};

export type MultiYearMetricInput = {
  year: number;
  totalContributions: number;
  totalPullRequests: number;
  starsGiven: number;
  longestStreak: number;
  topLanguage?: string;
};

export type MultiYearSummary = {
  eraLabel: string;
  yearCount: number;
  firstYear: number;
  lastYear: number;
  totalContributions: number;
  totalPullRequests: number;
  totalStars: number;
  bestStreak: number;
  peakYear: number;
  peakContributions: number;
  yoyGrowthPct: number;
};

const WEEKDAY_NAMES = [
  "Sunday",
  "Monday",
  "Tuesday",
  "Wednesday",
  "Thursday",
  "Friday",
  "Saturday",
];

function formatHour(hour: number): string {
  const normalized = ((hour % 24) + 24) % 24;
  const period = normalized >= 12 ? "PM" : "AM";
  const display = normalized % 12 === 0 ? 12 : normalized % 12;
  return `${display} ${period}`;
}

export function computeDeveloperArchetype(
  stats: Pick<
    ProfileStats,
    | "topHour"
    | "topWeekday"
    | "longestStreak"
    | "totalPullRequests"
    | "totalContributions"
    | "totalStars"
    | "topLanguages"
  >,
): DeveloperArchetype {
  const hour = Number(stats.topHour);
  const weekday = Number(stats.topWeekday);
  const weekdayLabel = WEEKDAY_NAMES[weekday] ?? "Weekday";
  const topLang = stats.topLanguages[0]?.languageName ?? "Code";
  const balancedPolyglot =
    stats.topLanguages.length >= 3 &&
    stats.topLanguages[0].percent < 0.68 &&
    stats.topLanguages[2].percent >= 0.08;

  const baseTraits = [
    `Peak at ${formatHour(hour)}`,
    `${weekdayLabel} shipper`,
    `${topLang} main`,
  ];

  if (stats.longestStreak >= 30) {
    return {
      id: "streak-titan",
      title: "Streak Titan",
      tagline: `Relentless daily momentum peaking at ${stats.longestStreak} consecutive days.`,
      badge: "STREAK",
      accentColor: "#facc15",
      traits: [`${stats.longestStreak}d streak`, ...baseTraits.slice(0, 2)],
    };
  }

  if (stats.totalPullRequests >= 50) {
    return {
      id: "pr-catalyst",
      title: "PR Catalyst",
      tagline: `Moves code forward with ${stats.totalPullRequests} pull requests shipped.`,
      badge: "SHIPPER",
      accentColor: "#38bdf8",
      traits: [`${stats.totalPullRequests} PRs`, ...baseTraits.slice(0, 2)],
    };
  }

  if (hour >= 22 || hour <= 4) {
    return {
      id: "midnight-architect",
      title: "Midnight Architect",
      tagline: `Builds when the world goes quiet — peak focus around ${formatHour(hour)}.`,
      badge: "NIGHT OWL",
      accentColor: "#a78bfa",
      traits: baseTraits,
    };
  }

  if (hour >= 5 && hour <= 9) {
    return {
      id: "dawn-sprinter",
      title: "Dawn Sprinter",
      tagline: `Ships early breakthroughs before most terminals wake up.`,
      badge: "EARLY BIRD",
      accentColor: "#fb923c",
      traits: baseTraits,
    };
  }

  if (balancedPolyglot) {
    return {
      id: "polyglot-voyager",
      title: "Polyglot Voyager",
      tagline: `Fluently bridges ${stats.topLanguages
        .slice(0, 3)
        .map((l) => l.languageName)
        .join(", ")}.`,
      badge: "MULTI-STACK",
      accentColor: "#34d399",
      traits: [
        `${stats.topLanguages.length} top stacks`,
        baseTraits[0],
        baseTraits[1],
      ],
    };
  }

  if (weekday === 0 || weekday === 6) {
    return {
      id: "weekend-builder",
      title: "Weekend Builder",
      tagline: `Turns ${weekdayLabel}s into deep-focus launchpads for ambitious ideas.`,
      badge: "WEEKEND",
      accentColor: "#f472b6",
      traits: baseTraits,
    };
  }

  if (stats.totalStars >= 40) {
    return {
      id: "open-source-scout",
      title: "Open Source Scout",
      tagline: `Curates and champions great tooling across the GitHub galaxy (${stats.totalStars} stars).`,
      badge: "CURATOR",
      accentColor: "#fde047",
      traits: [`${stats.totalStars} stars`, ...baseTraits.slice(0, 2)],
    };
  }

  if (stats.totalContributions >= 200) {
    return {
      id: "steady-craftsman",
      title: "Steady Craftsman",
      tagline: `Consistent output across ${stats.totalContributions} contributions this cycle.`,
      badge: "BUILDER",
      accentColor: "#60a5fa",
      traits: [`${stats.totalContributions} contribs`, ...baseTraits.slice(1)],
    };
  }

  return {
    id: "code-explorer",
    title: "Code Explorer",
    tagline: `Charting new repositories and building momentum one commit at a time.`,
    badge: "EXPLORER",
    accentColor: "#38bdf8",
    traits: baseTraits,
  };
}

export function computeMultiYearSummary(
  years: MultiYearMetricInput[],
): MultiYearSummary {
  const sorted = [...years].sort((a, b) => a.year - b.year);
  const yearCount = sorted.length;
  const first = sorted[0];
  const last = sorted[sorted.length - 1];

  const totalContributions = sorted.reduce(
    (sum, y) => sum + y.totalContributions,
    0,
  );
  const totalPullRequests = sorted.reduce(
    (sum, y) => sum + y.totalPullRequests,
    0,
  );
  const totalStars = sorted.reduce((sum, y) => sum + y.starsGiven, 0);
  const bestStreak = sorted.reduce(
    (max, y) => Math.max(max, y.longestStreak),
    0,
  );

  let peakYear = first?.year ?? 2026;
  let peakContributions = -1;
  for (const y of sorted) {
    if (y.totalContributions >= peakContributions) {
      peakContributions = y.totalContributions;
      peakYear = y.year;
    }
  }

  const startVal = first?.totalContributions ?? 0;
  const endVal = last?.totalContributions ?? 0;
  let yoyGrowthPct = 0;
  if (yearCount >= 2) {
    if (startVal > 0) {
      yoyGrowthPct = Math.round(((endVal - startVal) / startVal) * 100);
    } else if (endVal > 0) {
      yoyGrowthPct = 100;
    }
  }

  const eraLabel =
    yearCount === 1
      ? `${first?.year ?? 2026} Wrapped`
      : yearCount === 3
        ? "3-Year Trilogy"
        : `${yearCount}-Year Evolution`;

  return {
    eraLabel,
    yearCount,
    firstYear: first?.year ?? 2026,
    lastYear: last?.year ?? 2026,
    totalContributions,
    totalPullRequests,
    totalStars,
    bestStreak,
    peakYear,
    peakContributions: Math.max(0, peakContributions),
    yoyGrowthPct,
  };
}
