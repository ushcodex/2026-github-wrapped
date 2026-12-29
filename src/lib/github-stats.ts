import pLimit from "p-limit";
import {
  type CompositionParameters,
  type Hour,
  type Planet,
  type ProductivityPerHour,
  type ProfileStats,
  type Rocket,
  type Weekday,
  computeCompositionParameters,
  computePlanet,
} from "../config.js";
import {
  type DeveloperArchetype,
  type MultiYearSummary,
  computeDeveloperArchetype,
  computeMultiYearSummary,
} from "./archetype.js";

export const GITHUB_LOGIN_RE =
  /^[a-zA-Z0-9](?:[a-zA-Z0-9-]{0,37}[a-zA-Z0-9])?$/;

export const MAX_YEARS = 5;
const CURRENT_YEAR = new Date().getFullYear();

export type DataMode =
  | "graphql-private"
  | "graphql-public"
  | "public-fallback";

export type YearWrappedData = {
  year: number;
  subtitle: string;
  stats: ProfileStats;
  params: CompositionParameters;
  privateContributions: number;
};

export type MultiYearWrappedResponse = {
  profile: {
    login: string;
    displayName: string;
    avatarUrl: string;
    createdAtYear: number;
  };
  availableYears: number[];
  selectedYears: number[];
  dataMode: DataMode;
  includesPrivate: boolean;
  yearsData: YearWrappedData[];
  archetype: DeveloperArchetype;
  multiYearSummary: MultiYearSummary;
};

export class GitHubApiError extends Error {
  status: number;
  code: string;

  constructor(message: string, status: number, code: string) {
    super(message);
    this.name = "GitHubApiError";
    this.status = status;
    this.code = code;
  }
}

export function isValidGitHubLogin(login: string): boolean {
  return GITHUB_LOGIN_RE.test(login.trim());
}

const DEFAULT_LANGUAGE_COLORS: Record<string, string> = {
  TypeScript: "#3178c6",
  JavaScript: "#f1e05a",
  Python: "#3572A5",
  Go: "#00ADD8",
  Rust: "#dea584",
  Java: "#b07219",
  C: "#555555",
  "C++": "#f34b7d",
  "C#": "#178600",
  Ruby: "#701516",
  PHP: "#4F5D95",
  Nix: "#7e7eff",
  HTML: "#e34c26",
  CSS: "#563d7c",
  Shell: "#89e051",
  Swift: "#F05138",
  Kotlin: "#A97BFF",
  Dart: "#00B4AB",
  Vue: "#41b883",
  MDX: "#fcb32c",
};

const YEAR_SUBTITLES = [
  "ORIGIN",
  "THE SPARK",
  "MOMENTUM",
  "ACCELERATION",
  "LIFTOFF",
];

function getRocketForIndex(idx: number, total: number): Rocket {
  if (total === 1) return "blue";
  if (idx === total - 1) return "yellow";
  if (idx === total - 2) return "orange";
  return idx % 2 === 0 ? "blue" : "orange";
}

function getSubtitleForIndex(idx: number, total: number): string {
  if (total === 1) return "WRAPPED";
  if (total === 2) return idx === 0 ? "MOMENTUM" : "LIFTOFF";
  if (total === 3) {
    return ["THE SPARK", "MOMENTUM", "LIFTOFF"][idx] ?? String(idx + 1);
  }
  return YEAR_SUBTITLES[idx] ?? `CHAPTER ${idx + 1}`;
}

export function resolveSelectedYears(
  availableYears: number[],
  requestedYears?: number[],
): number[] {
  const availSet = new Set(availableYears);
  if (requestedYears && requestedYears.length > 0) {
    const filtered = Array.from(
      new Set(requestedYears.filter((y) => Number.isInteger(y) && availSet.has(y))),
    ).sort((a, b) => a - b);
    if (filtered.length > 0) {
      return filtered.slice(-MAX_YEARS);
    }
  }
  // Default: latest 3 available years (or all if < 3)
  return availableYears.slice(-3);
}

function computeLongestStreak(dailyCounts: number[]): number {
  let maxStreak = 0;
  let current = 0;
  for (const c of dailyCounts) {
    if (c > 0) {
      current += 1;
      if (current > maxStreak) maxStreak = current;
    } else {
      current = 0;
    }
  }
  return maxStreak;
}

function buildGraphDataFromHours(
  hoursCount: Record<number, number>,
): {
  bestHours: Record<string, number>;
  topHour: Hour;
  graphData: ProductivityPerHour[];
} {
  let topHourNum = 14;
  let topCount = -1;
  const bestHours: Record<string, number> = {};
  let total = 0;

  for (let h = 0; h < 24; h++) {
    const count = hoursCount[h] ?? 0;
    bestHours[String(h)] = count;
    total += count;
    if (count > topCount) {
      topCount = count;
      topHourNum = h;
    }
  }

  // Smooth deterministic fallback curve if timestamps are sparse
  if (total === 0) {
    const fallbackWeights = [
      1, 1, 0, 0, 0, 1, 2, 3, 5, 7, 9, 10, 8, 9, 11, 10, 8, 6, 5, 6, 7, 6, 4, 2,
    ];
    for (let h = 0; h < 24; h++) {
      bestHours[String(h)] = fallbackWeights[h];
    }
    topHourNum = 14;
  }

  const maxVal = Math.max(1, ...Object.values(bestHours));
  const graphData: ProductivityPerHour[] = Array.from({ length: 24 }, (_, h) => ({
    time: h,
    productivity: bestHours[String(h)] / maxVal,
  }));

  return {
    bestHours,
    topHour: String(topHourNum) as Hour,
    graphData,
  };
}

function computeTopWeekday(allWeekdays: number[]): Weekday {
  let best = 2; // Tuesday default
  let maxVal = -1;
  for (let i = 0; i < 7; i++) {
    const v = allWeekdays[i] ?? 0;
    if (v > maxVal) {
      maxVal = v;
      best = i;
    }
  }
  return String(best) as Weekday;
}

async function graphqlRequest<T>(
  token: string,
  query: string,
  variables: Record<string, unknown>,
): Promise<T> {
  const res = await fetch("https://api.github.com/graphql", {
    method: "POST",
    headers: {
      Authorization: `Bearer ${token}`,
      "Content-Type": "application/json",
      "User-Agent": "github-wrapped-3d-studio",
    },
    body: JSON.stringify({ query, variables }),
  });

  if (res.status === 401) {
    throw new GitHubApiError(
      "Invalid or expired GitHub token.",
      401,
      "INVALID_TOKEN",
    );
  }

  if (res.status === 403 || res.status === 429) {
    throw new GitHubApiError(
      "GitHub API rate limit reached. Try again later or add your own GitHub token.",
      429,
      "RATE_LIMITED",
    );
  }

  if (!res.ok) {
    throw new GitHubApiError(
      `GitHub GraphQL error (${res.status}).`,
      res.status >= 500 ? 502 : res.status,
      "GRAPHQL_ERROR",
    );
  }

  const json = (await res.json()) as {
    data?: T;
    errors?: Array<{ message: string; type?: string }>;
  };

  if (json.errors && json.errors.length > 0 && !json.data) {
    const first = json.errors[0];
    if (first.type === "NOT_FOUND") {
      throw new GitHubApiError("GitHub user not found.", 404, "NOT_FOUND");
    }
    throw new GitHubApiError(first.message, 502, "GRAPHQL_ERROR");
  }

  if (!json.data) {
    throw new GitHubApiError("Empty GraphQL response.", 502, "EMPTY_RESPONSE");
  }

  return json.data;
}

async function fetchProfileViaGraphQL(
  username: string,
  token: string,
  isVisitorToken: boolean,
): Promise<{
  login: string;
  displayName: string;
  avatarUrl: string;
  createdAtYear: number;
  useViewer: boolean;
}> {
  if (isVisitorToken) {
    const viewerData = await graphqlRequest<{
      viewer: { login: string; name: string | null; avatarUrl: string; createdAt: string };
    }>(
      token,
      `query { viewer { login name avatarUrl createdAt } }`,
      {},
    );
    if (viewerData.viewer.login.toLowerCase() === username.toLowerCase()) {
      return {
        login: viewerData.viewer.login,
        displayName: viewerData.viewer.name || viewerData.viewer.login,
        avatarUrl: viewerData.viewer.avatarUrl,
        createdAtYear: new Date(viewerData.viewer.createdAt).getUTCFullYear(),
        useViewer: true,
      };
    }
  }

  const data = await graphqlRequest<{
    user: { login: string; name: string | null; avatarUrl: string; createdAt: string } | null;
  }>(
    token,
    `query ($login: String!) { user(login: $login) { login name avatarUrl createdAt } }`,
    { login: username },
  );

  if (!data.user) {
    throw new GitHubApiError(
      `GitHub user "${username}" was not found.`,
      404,
      "NOT_FOUND",
    );
  }

  return {
    login: data.user.login,
    displayName: data.user.name || data.user.login,
    avatarUrl: data.user.avatarUrl,
    createdAtYear: new Date(data.user.createdAt).getUTCFullYear(),
    useViewer: false,
  };
}

type GqlYearResponse = {
  target: {
    login: string;
    contributionsCollection: {
      totalCommitContributions: number;
      totalIssueContributions: number;
      totalPullRequestContributions: number;
      restrictedContributionsCount: number;
      contributionCalendar: {
        totalContributions: number;
        weeks: Array<{
          contributionDays: Array<{
            date: string;
            contributionCount: number;
            weekday: number;
          }>;
        }>;
      };
      commitContributionsByRepository: Array<{
        repository: {
          name: string;
          owner: { login: string };
          primaryLanguage: { name: string; color: string | null } | null;
          languages: {
            edges: Array<{
              size: number;
              node: { name: string; color: string | null };
            }>;
          };
        };
        contributions: {
          totalCount: number;
          nodes: Array<{ occurredAt: string }>;
        };
      }>;
    };
    openIssues: { totalCount: number };
    closedIssues: { totalCount: number };
    starredRepositories: {
      edges: Array<{
        starredAt: string;
        node: { name: string; owner: { login: string } };
      }>;
    };
  } | null;
};

async function fetchYearViaGraphQL(opts: {
  login: string;
  year: number;
  token: string;
  useViewer: boolean;
}): Promise<{ stats: ProfileStats; privateContributions: number }> {
  const from = `${opts.year}-01-01T00:00:00Z`;
  const to = `${opts.year}-12-31T23:59:59Z`;
  const rootField = opts.useViewer
    ? "target: viewer"
    : "target: user(login: $login)";
  const varDecl = opts.useViewer
    ? "($from: DateTime!, $to: DateTime!)"
    : "($login: String!, $from: DateTime!, $to: DateTime!)";

  const query = `
    query ${varDecl} {
      ${rootField} {
        login
        contributionsCollection(from: $from, to: $to) {
          totalCommitContributions
          totalIssueContributions
          totalPullRequestContributions
          restrictedContributionsCount
          contributionCalendar {
            totalContributions
            weeks {
              contributionDays {
                date
                contributionCount
                weekday
              }
            }
          }
          commitContributionsByRepository(maxRepositories: 40) {
            repository {
              name
              owner { login }
              primaryLanguage { name color }
              languages(first: 5, orderBy: { field: SIZE, direction: DESC }) {
                edges {
                  size
                  node { name color }
                }
              }
            }
            contributions(first: 50) {
              totalCount
              nodes { occurredAt }
            }
          }
        }
        openIssues: issues(states: OPEN) { totalCount }
        closedIssues: issues(states: CLOSED) { totalCount }
        starredRepositories(first: 100, orderBy: { field: STARRED_AT, direction: DESC }) {
          edges {
            starredAt
            node {
              name
              owner { login }
            }
          }
        }
      }
    }
  `;

  const data = await graphqlRequest<GqlYearResponse>(
    opts.token,
    query,
    opts.useViewer ? { from, to } : { login: opts.login, from, to },
  );

  if (!data.target) {
    throw new GitHubApiError("GitHub user not found.", 404, "NOT_FOUND");
  }

  const col = data.target.contributionsCollection;
  const days = col.contributionCalendar.weeks.flatMap((w) => w.contributionDays);
  const contributionData = days.map((d) => d.contributionCount);
  const allWeekdays = [0, 0, 0, 0, 0, 0, 0];
  for (const d of days) {
    if (d.weekday >= 0 && d.weekday < 7) {
      allWeekdays[d.weekday] += d.contributionCount;
    }
  }

  const longestStreak = computeLongestStreak(contributionData);
  const hoursCount: Record<number, number> = {};
  const langMap = new Map<string, { weight: number; color: string | null }>();

  for (const entry of col.commitContributionsByRepository) {
    const repoWeight = Math.max(1, entry.contributions.totalCount);
    for (const node of entry.contributions.nodes) {
      const hour = new Date(node.occurredAt).getUTCHours();
      hoursCount[hour] = (hoursCount[hour] ?? 0) + 1;
    }

    const edges = entry.repository.languages.edges;
    if (edges.length > 0) {
      const totalBytes = edges.reduce((s, e) => s + e.size, 0) || 1;
      for (const edge of edges.slice(0, 3)) {
        const w = (edge.size / totalBytes) * repoWeight;
        const prev = langMap.get(edge.node.name);
        langMap.set(edge.node.name, {
          weight: (prev?.weight ?? 0) + w,
          color: edge.node.color ?? prev?.color ?? null,
        });
      }
    } else if (entry.repository.primaryLanguage) {
      const pl = entry.repository.primaryLanguage;
      const prev = langMap.get(pl.name);
      langMap.set(pl.name, {
        weight: (prev?.weight ?? 0) + repoWeight,
        color: pl.color ?? prev?.color ?? null,
      });
    }
  }

  const sortedLangs = Array.from(langMap.entries()).sort(
    (a, b) => b[1].weight - a[1].weight,
  );
  const top3 = sortedLangs.slice(0, 3);
  const top3WeightSum = top3.reduce((s, [, v]) => s + v.weight, 0) || 1;
  const topLanguages = top3.map(([name, info]) => ({
    languageName: name,
    color: info.color ?? DEFAULT_LANGUAGE_COLORS[name] ?? "#6366f1",
    percent: info.weight / top3WeightSum,
  }));

  const yearStars = data.target.starredRepositories.edges.filter((e) =>
    e.starredAt.startsWith(String(opts.year)),
  );
  const sampleStarredRepos = (
    yearStars.length > 0 ? yearStars : data.target.starredRepositories.edges
  )
    .slice(0, 12)
    .map((e) => ({
      author: e.node.owner.login,
      name: e.node.name,
    }));

  const { bestHours, topHour, graphData } = buildGraphDataFromHours(hoursCount);
  const topWeekday = computeTopWeekday(allWeekdays);

  // Estimate per-year open/closed split proportionally when totalIssueContributions > 0
  const yearIssues = col.totalIssueContributions;
  const totalHistoricalOpen = data.target.openIssues.totalCount;
  const totalHistoricalClosed = data.target.closedIssues.totalCount;
  const totalHistorical = totalHistoricalOpen + totalHistoricalClosed;
  let openIssues = 0;
  let closedIssues = yearIssues;
  if (yearIssues > 0 && totalHistorical > 0) {
    openIssues = Math.round(yearIssues * (totalHistoricalOpen / totalHistorical));
    closedIssues = Math.max(0, yearIssues - openIssues);
  }

  return {
    stats: {
      totalPullRequests: col.totalPullRequestContributions,
      username: data.target.login,
      lowercasedUsername: data.target.login.toLowerCase(),
      openIssues,
      closedIssues,
      fetchedAt: Date.now(),
      loggedInWithGitHub: opts.useViewer,
      totalStars: yearStars.length,
      sampleStarredRepos,
      longestStreak,
      totalContributions: col.contributionCalendar.totalContributions,
      topLanguages,
      bestHours,
      topWeekday,
      topHour,
      graphData,
      contributionData,
      allWeekdays,
    },
    privateContributions: col.restrictedContributionsCount,
  };
}

function parseContributionCalendarHtml(html: string): {
  contributionData: number[];
  totalContributions: number;
  allWeekdays: number[];
  longestStreak: number;
} {
  // Parse tooltip counts indexed by cell id ("contribution-day-component-X-Y")
  const tooltipCounts = new Map<string, number>();
  const tooltipRe =
    /<tool-tip[^>]*for="([^"]+)"[^>]*>([\s\S]*?)<\/tool-tip>/g;
  let tm: RegExpExecArray | null;
  while ((tm = tooltipRe.exec(html)) !== null) {
    const id = tm[1];
    const text = tm[2].replace(/<[^>]+>/g, "").trim();
    if (/^No contributions/i.test(text)) {
      tooltipCounts.set(id, 0);
    } else {
      const countMatch = text.match(/([\d,]+)\s+contributions?/i);
      if (countMatch) {
        tooltipCounts.set(id, Number(countMatch[1].replace(/,/g, "")));
      }
    }
  }

  const levelFallback = [0, 1, 3, 6, 10];
  const entries: Array<{ date: string; count: number }> = [];
  const tdRe = /<td[^>]*data-date="(\d{4}-\d{2}-\d{2})"[^>]*>/g;
  let m: RegExpExecArray | null;
  while ((m = tdRe.exec(html)) !== null) {
    const tag = m[0];
    const date = m[1];
    const idMatch = tag.match(/id="([^"]+)"/);
    const levelMatch = tag.match(/data-level="(\d)"/);
    const id = idMatch?.[1] ?? "";
    const level = levelMatch ? Number(levelMatch[1]) : 0;
    const count = tooltipCounts.has(id)
      ? (tooltipCounts.get(id) ?? 0)
      : (levelFallback[level] ?? 0);
    entries.push({ date, count });
  }

  entries.sort((a, b) => a.date.localeCompare(b.date));

  const contributionData = entries.map((e) => e.count);
  const allWeekdays = [0, 0, 0, 0, 0, 0, 0];
  for (const e of entries) {
    const wd = new Date(`${e.date}T00:00:00Z`).getUTCDay();
    allWeekdays[wd] += e.count;
  }

  const headingMatch = html.match(/([\d,]+)\s+contributions?\s+in/i);
  const sum = contributionData.reduce((s, n) => s + n, 0);
  const totalContributions = headingMatch
    ? Math.max(sum, Number(headingMatch[1].replace(/,/g, "")))
    : sum;

  return {
    contributionData,
    totalContributions,
    allWeekdays,
    longestStreak: computeLongestStreak(contributionData),
  };
}

async function fetchPublicFallback(opts: {
  username: string;
  requestedYears?: number[];
}): Promise<MultiYearWrappedResponse> {
  const headers = {
    "User-Agent": "github-wrapped-3d-studio",
    Accept: "application/vnd.github+json",
  };

  const userRes = await fetch(
    `https://api.github.com/users/${encodeURIComponent(opts.username)}`,
    { headers },
  );

  if (userRes.status === 404) {
    throw new GitHubApiError(
      `GitHub user "${opts.username}" was not found.`,
      404,
      "NOT_FOUND",
    );
  }
  if (userRes.status === 403 || userRes.status === 429) {
    throw new GitHubApiError(
      "GitHub public API rate limit reached. Add your own GitHub token in the drawer for instant private + high-limit lookup.",
      429,
      "RATE_LIMITED",
    );
  }
  if (!userRes.ok) {
    throw new GitHubApiError(
      `GitHub user lookup failed (${userRes.status}).`,
      502,
      "REST_ERROR",
    );
  }

  const user = (await userRes.json()) as {
    login: string;
    name: string | null;
    avatar_url: string;
    created_at: string;
  };

  const createdAtYear = Math.min(
    CURRENT_YEAR,
    new Date(user.created_at).getUTCFullYear(),
  );
  const availableYears: number[] = [];
  for (let y = createdAtYear; y <= CURRENT_YEAR; y++) {
    availableYears.push(y);
  }
  const selectedYears = resolveSelectedYears(availableYears, opts.requestedYears);

  // Fetch public repos, events, and starred repos in parallel
  const [reposRes, eventsRes, starredRes] = await Promise.all([
    fetch(
      `https://api.github.com/users/${encodeURIComponent(user.login)}/repos?per_page=100&sort=pushed`,
      { headers },
    ).catch(() => null),
    fetch(
      `https://api.github.com/users/${encodeURIComponent(user.login)}/events/public?per_page=100`,
      { headers },
    ).catch(() => null),
    fetch(
      `https://api.github.com/users/${encodeURIComponent(user.login)}/starred?per_page=12`,
      { headers },
    ).catch(() => null),
  ]);

  const repos =
    reposRes && reposRes.ok
      ? ((await reposRes.json()) as Array<{
          language: string | null;
          pushed_at: string;
          stargazers_count: number;
          fork: boolean;
        }>)
      : [];

  const events =
    eventsRes && eventsRes.ok
      ? ((await eventsRes.json()) as Array<{
          type: string;
          created_at: string;
        }>)
      : [];

  const starred =
    starredRes && starredRes.ok
      ? ((await starredRes.json()) as Array<{
          name: string;
          owner: { login: string };
        }>)
      : [];

  const hoursCount: Record<number, number> = {};
  for (const ev of events) {
    const h = new Date(ev.created_at).getUTCHours();
    hoursCount[h] = (hoursCount[h] ?? 0) + 1;
  }
  const { bestHours, topHour, graphData } = buildGraphDataFromHours(hoursCount);

  const buildTopLanguages = (year: number) => {
    const counts = new Map<string, number>();
    const nonFork = repos.filter((r) => !r.fork && r.language);
    const inYear = nonFork.filter((r) => r.pushed_at?.startsWith(String(year)));
    const source = inYear.length >= 2 ? inYear : nonFork;
    for (const r of source) {
      if (!r.language) continue;
      counts.set(r.language, (counts.get(r.language) ?? 0) + 1);
    }
    const top3 = Array.from(counts.entries())
      .sort((a, b) => b[1] - a[1])
      .slice(0, 3);
    const sum = top3.reduce((s, [, c]) => s + c, 0) || 1;
    return top3.map(([name, c]) => ({
      languageName: name,
      color: DEFAULT_LANGUAGE_COLORS[name] ?? "#6366f1",
      percent: c / sum,
    }));
  };

  const sampleStarredRepos = starred.slice(0, 12).map((s) => ({
    author: s.owner.login,
    name: s.name,
  }));

  const limit = pLimit(3);
  const yearResults = await Promise.all(
    selectedYears.map((year, idx) =>
      limit(async (): Promise<YearWrappedData> => {
        const calRes = await fetch(
          `https://github.com/users/${encodeURIComponent(user.login)}/contributions?from=${year}-01-01&to=${year}-12-31`,
          { headers: { "User-Agent": "github-wrapped-3d-studio" } },
        ).catch(() => null);

        const parsed =
          calRes && calRes.ok
            ? parseContributionCalendarHtml(await calRes.text())
            : {
                contributionData: [],
                totalContributions: 0,
                allWeekdays: [0, 0, 0, 0, 0, 0, 0],
                longestStreak: 0,
              };

        // Best-effort public search counts for PRs/Issues (gracefully falls back to 0)
        const [prSearch, issueSearch] = await Promise.all([
          fetch(
            `https://api.github.com/search/issues?q=type:pr+author:${encodeURIComponent(user.login)}+created:${year}-01-01..${year}-12-31&per_page=1`,
            { headers },
          ).catch(() => null),
          fetch(
            `https://api.github.com/search/issues?q=type:issue+author:${encodeURIComponent(user.login)}+created:${year}-01-01..${year}-12-31&per_page=1`,
            { headers },
          ).catch(() => null),
        ]);

        const prCount =
          prSearch && prSearch.ok
            ? ((await prSearch.json()) as { total_count?: number }).total_count ?? 0
            : 0;
        const issueCount =
          issueSearch && issueSearch.ok
            ? ((await issueSearch.json()) as { total_count?: number }).total_count ?? 0
            : 0;

        const stats: ProfileStats = {
          totalPullRequests: prCount,
          username: user.login,
          lowercasedUsername: user.login.toLowerCase(),
          openIssues: Math.round(issueCount * 0.25),
          closedIssues: Math.max(0, issueCount - Math.round(issueCount * 0.25)),
          fetchedAt: Date.now(),
          loggedInWithGitHub: false,
          totalStars: starred.length,
          sampleStarredRepos,
          longestStreak: parsed.longestStreak,
          totalContributions: parsed.totalContributions,
          topLanguages: buildTopLanguages(year),
          bestHours,
          topWeekday: computeTopWeekday(parsed.allWeekdays),
          topHour,
          graphData,
          contributionData: parsed.contributionData,
          allWeekdays: parsed.allWeekdays,
        };

        const rocket = getRocketForIndex(idx, selectedYears.length);
        const planet: Planet = computePlanet(stats);
        const displayName = user.name || user.login;
        const avatarUrl = `/api/avatar?username=${encodeURIComponent(user.login)}`;

        const params = computeCompositionParameters(stats, rocket, {
          year,
          displayName,
          planet,
          enable3D: true,
          useLocalAvatar: false,
          avatarUrl,
        });

        return {
          year,
          subtitle: getSubtitleForIndex(idx, selectedYears.length),
          stats,
          params,
          privateContributions: 0,
        };
      }),
    ),
  );

  const latestStats = yearResults[yearResults.length - 1]?.stats;
  const archetype = computeDeveloperArchetype(
    latestStats ?? {
      topHour: "14",
      topWeekday: "2",
      longestStreak: 0,
      totalPullRequests: 0,
      totalContributions: 0,
      totalStars: 0,
      topLanguages: [],
    },
  );

  const multiYearSummary = computeMultiYearSummary(
    yearResults.map((y) => ({
      year: y.year,
      totalContributions: y.stats.totalContributions,
      totalPullRequests: y.stats.totalPullRequests,
      starsGiven: y.stats.totalStars,
      longestStreak: y.stats.longestStreak,
      topLanguage: y.stats.topLanguages[0]?.languageName ?? "Code",
    })),
  );

  return {
    profile: {
      login: user.login,
      displayName: user.name || user.login,
      avatarUrl: `/api/avatar?username=${encodeURIComponent(user.login)}`,
      createdAtYear,
    },
    availableYears,
    selectedYears,
    dataMode: "public-fallback",
    includesPrivate: false,
    yearsData: yearResults,
    archetype,
    multiYearSummary,
  };
}

export async function fetchMultiYearGitHubStats(opts: {
  username: string;
  years?: number[];
  token?: string | null;
  isVisitorToken?: boolean;
  useProxyAvatar?: boolean;
}): Promise<MultiYearWrappedResponse> {
  const cleanUser = opts.username.trim();
  if (!isValidGitHubLogin(cleanUser)) {
    throw new GitHubApiError(
      "Invalid GitHub username format.",
      400,
      "INVALID_USERNAME",
    );
  }

  const token = opts.token?.trim() || null;
  const isVisitorToken = Boolean(opts.isVisitorToken && token);
  const useProxyAvatar = opts.useProxyAvatar ?? true;

  if (token) {
    try {
      const profile = await fetchProfileViaGraphQL(
        cleanUser,
        token,
        isVisitorToken,
      );
      const createdAtYear = Math.min(CURRENT_YEAR, profile.createdAtYear);
      const availableYears: number[] = [];
      for (let y = createdAtYear; y <= CURRENT_YEAR; y++) {
        availableYears.push(y);
      }
      const selectedYears = resolveSelectedYears(availableYears, opts.years);

      const limit = pLimit(3);
      const yearResults = await Promise.all(
        selectedYears.map((year, idx) =>
          limit(async (): Promise<YearWrappedData> => {
            const { stats, privateContributions } = await fetchYearViaGraphQL({
              login: profile.login,
              year,
              token,
              useViewer: profile.useViewer,
            });
            const rocket = getRocketForIndex(idx, selectedYears.length);
            const planet: Planet = computePlanet(stats);
            const avatarUrl = useProxyAvatar
              ? `/api/avatar?username=${encodeURIComponent(profile.login)}`
              : profile.avatarUrl;

            const params = computeCompositionParameters(stats, rocket, {
              year,
              displayName: profile.displayName,
              planet,
              enable3D: true,
              useLocalAvatar: false,
              avatarUrl,
            });

            return {
              year,
              subtitle: getSubtitleForIndex(idx, selectedYears.length),
              stats,
              params,
              privateContributions,
            };
          }),
        ),
      );

      const includesPrivate =
        profile.useViewer ||
        yearResults.some((y) => y.privateContributions > 0);
      const latestStats = yearResults[yearResults.length - 1]?.stats;
      const archetype = computeDeveloperArchetype(latestStats);
      const multiYearSummary = computeMultiYearSummary(
        yearResults.map((y) => ({
          year: y.year,
          totalContributions: y.stats.totalContributions,
          totalPullRequests: y.stats.totalPullRequests,
          starsGiven: y.stats.totalStars,
          longestStreak: y.stats.longestStreak,
          topLanguage: y.stats.topLanguages[0]?.languageName ?? "Code",
        })),
      );

      return {
        profile: {
          login: profile.login,
          displayName: profile.displayName,
          avatarUrl: useProxyAvatar
            ? `/api/avatar?username=${encodeURIComponent(profile.login)}`
            : profile.avatarUrl,
          createdAtYear,
        },
        availableYears,
        selectedYears,
        dataMode: includesPrivate ? "graphql-private" : "graphql-public",
        includesPrivate,
        yearsData: yearResults,
        archetype,
        multiYearSummary,
      };
    } catch (err) {
      // Never swallow errors for visitor-supplied tokens or explicit 404s
      if (
        isVisitorToken ||
        (err instanceof GitHubApiError &&
          (err.status === 404 || err.status === 401 || err.status === 400))
      ) {
        throw err;
      }
      // Server token rate-limited or invalid: gracefully fall back to public mode
    }
  }

  return fetchPublicFallback({
    username: cleanUser,
    requestedYears: opts.years,
  });
}
