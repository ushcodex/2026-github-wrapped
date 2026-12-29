import { execSync } from "node:child_process";
import fs from "node:fs";
import path from "node:path";
import { interpolate } from "remotion";
import { springTiming } from "@remotion/transitions";
import {
  computeCompositionParameters,
  type CompositionParameters,
  type Hour,
  type Planet,
  type ProfileStats,
  type Rocket,
  type Weekday,
} from "../src/config";

const VIDEO_FPS = 30;
const OPENING_SCENE_LENGTH = 130;
const OPENING_SCENE_OUT_OVERLAP = 10;
const TOP_LANGUAGES_EXIT_DURATION = 12;
const ISSUES_EXIT_DURATION = 20;
const ZERO_ISSUES_DURATION = 140;
const CONTRIBUTIONS_SCENE_DURATION = 7.5 * VIDEO_FPS;
const CONTRIBUTIONS_SCENE_ENTRANCE_TRANSITION = 3;
const CONTRIBUTIONS_SCENE_EXIT_TRANSITION = 30;
const END_SCENE_DURATION = 7.5 * VIDEO_FPS;
const TABLET_SCENE_LENGTH = 150;
const PULL_REQUESTS_DURATION = 260;

const calculateDuration = ({
  topLanguages,
  issuesClosed,
  issuesOpened,
  starsGiven,
}: CompositionParameters) => {
  const transitionDuration = springTiming({
    config: { damping: 200 },
    durationInFrames: 15,
  }).getDurationInFrames({ fps: VIDEO_FPS });

  const topLanguagesScene = topLanguages
    ? 100 +
      (topLanguages.language3 ? 110 : 0) +
      (topLanguages.language2 ? 112 : 0) +
      82 +
      (topLanguages.language2 ? -transitionDuration : 0) +
      (topLanguages.language3 ? -transitionDuration : 0) -
      transitionDuration -
      TOP_LANGUAGES_EXIT_DURATION
    : 0;

  const totalIssues = issuesClosed + issuesOpened;
  const issuesDuration =
    totalIssues === 0
      ? ZERO_ISSUES_DURATION
      : 4 * VIDEO_FPS + 20 + Math.min(60, issuesClosed * 10);

  const actualStars = Math.max(5, Math.min(starsGiven * 2, 20));
  const starFlyDuration = (actualStars - 1) * 10 + 20 + 20 + 8;
  const starsAndProdDuration =
    starFlyDuration + TABLET_SCENE_LENGTH + PULL_REQUESTS_DURATION;

  return (
    topLanguagesScene +
    issuesDuration -
    ISSUES_EXIT_DURATION +
    CONTRIBUTIONS_SCENE_DURATION -
    CONTRIBUTIONS_SCENE_ENTRANCE_TRANSITION +
    END_SCENE_DURATION -
    CONTRIBUTIONS_SCENE_EXIT_TRANSITION +
    starsAndProdDuration +
    OPENING_SCENE_LENGTH -
    OPENING_SCENE_OUT_OVERLAP
  );
};

const NOT_LANGUAGES = new Set([
  "html",
  "markdown",
  "dockerfile",
  "roff",
  "rich text format",
]);

type YearThemeConfig = {
  rocket: Rocket;
  planet: Planet;
  subtitle: string;
};

const YEAR_THEMES: Record<number, YearThemeConfig> = {
  2024: { rocket: "blue", planet: "Ice", subtitle: "THE SPARK" },
  2025: { rocket: "orange", planet: "Fire", subtitle: "MOMENTUM" },
  2026: { rocket: "yellow", planet: "Gold", subtitle: "LIFTOFF" },
};

const getSoundtrackPath = (_durationInFrames: number, rocket: Rocket) => {
  const tracks: Record<Rocket, string> = {
    blue: "public/blue_theme_music/blue_theme_music_56.mp3",
    orange: "public/red_theme_music/red_theme_music_56.mp3",
    yellow: "public/gold_theme_music/gold_theme_music_56.mp3",
  };
  return tracks[rocket];
};

const getToken = (): string => {
  if (process.env.GITHUB_TOKEN) {
    return process.env.GITHUB_TOKEN.trim();
  }
  return execSync("gh auth token", { encoding: "utf-8" }).trim();
};

const graphql = async <T>(
  token: string,
  query: string,
  variables: Record<string, unknown> = {},
): Promise<T> => {
  const res = await fetch("https://api.github.com/graphql", {
    method: "POST",
    headers: {
      Authorization: `Bearer ${token}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({ query, variables }),
  });

  if (!res.ok) {
    const body = await res.text();
    throw new Error(`GitHub GraphQL ${res.status}: ${body}`);
  }

  const json = (await res.json()) as { data?: T; errors?: Array<{ message: string }> };
  if (json.errors?.length) {
    throw new Error(`GitHub GraphQL error: ${json.errors.map((e) => e.message).join("; ")}`);
  }
  if (!json.data) {
    throw new Error("GitHub GraphQL returned empty data");
  }
  return json.data;
};

const remapWeekday = (jsDay: number): Weekday => {
  // JS: 0=Sun..6=Sat -> European: 0=Mon..6=Sun
  return (jsDay === 0 ? "6" : String(jsDay - 1)) as Weekday;
};

type ViewerBaseResponse = {
  viewer: {
    id: string;
    login: string;
    name: string | null;
    avatarUrl: string;
    contributionsCollection: {
      totalCommitContributions: number;
      restrictedContributionsCount: number;
      totalIssueContributions: number;
      totalPullRequestContributions: number;
      totalPullRequestReviewContributions: number;
      contributionCalendar: {
        totalContributions: number;
        weeks: Array<{
          contributionDays: Array<{
            contributionCount: number;
            date: string;
          }>;
        }>;
      };
      commitContributionsByRepository: Array<{
        contributions: { totalCount: number };
        repository: {
          name: string;
          isPrivate: boolean;
          owner: { login: string };
          defaultBranchRef: { name: string } | null;
          languages: {
            edges: Array<{
              size: number;
              node: {
                color: string | null;
                name: string;
                id: string;
              };
            }>;
          };
        };
      }>;
    };
  };
};

type IssuesSearchResponse = {
  openIssues: { issueCount: number };
  closedIssues: { issueCount: number };
  pullRequests: { issueCount: number };
};

type StarredResponse = {
  viewer: {
    starredRepositories: {
      totalCount: number;
      pageInfo: { endCursor: string | null; hasNextPage: boolean };
      edges: Array<{
        starredAt: string;
        node: {
          name: string;
          owner: { login: string };
        };
      }>;
    };
  };
};

type RepoCommitHistoryResponse = {
  repository: {
    defaultBranchRef: {
      target: {
        history?: {
          nodes: Array<{
            committedDate: string;
            authoredDate: string;
          }>;
        };
      } | null;
    } | null;
  } | null;
};

const fetchRepoCommitTimestamps = async (
  token: string,
  owner: string,
  repo: string,
  viewerId: string,
  year: number,
): Promise<string[]> => {
  const query = `
    query($owner: String!, $repo: String!, $authorId: ID!, $since: GitTimestamp!, $until: GitTimestamp!) {
      repository(owner: $owner, name: $repo) {
        defaultBranchRef {
          target {
            ... on Commit {
              history(first: 100, author: { id: $authorId }, since: $since, until: $until) {
                nodes {
                  authoredDate
                  committedDate
                }
              }
            }
          }
        }
      }
    }
  `;
  try {
    const data = await graphql<RepoCommitHistoryResponse>(token, query, {
      owner,
      repo,
      authorId: viewerId,
      since: `${year}-01-01T00:00:00Z`,
      until: `${year}-12-31T23:59:59Z`,
    });
    const nodes = data.repository?.defaultBranchRef?.target?.history?.nodes ?? [];
    return nodes.map((n) => n.authoredDate || n.committedDate).filter(Boolean);
  } catch {
    return [];
  }
};

const fetchRestSearchCommits = async (
  token: string,
  login: string,
  year: number,
): Promise<string[]> => {
  const timestamps: string[] = [];
  for (const page of [1, 2, 3]) {
    try {
      const url = `https://api.github.com/search/commits?q=author:${encodeURIComponent(
        login,
      )}%20merge:false%20author-date:${year}-01-01..${year}-12-31&sort=author-date&order=desc&page=${page}&per_page=100`;
      const res = await fetch(url, {
        headers: {
          Authorization: `Bearer ${token}`,
          Accept: "application/vnd.github+json",
        },
      });
      if (!res.ok) break;
      const json = (await res.json()) as {
        items?: Array<{
          repository?: { fork?: boolean };
          commit?: { author?: { date?: string } };
        }>;
      };
      const items = json.items ?? [];
      for (const item of items) {
        if (item.repository?.fork) continue;
        const d = item.commit?.author?.date;
        if (d && d.startsWith(String(year))) {
          timestamps.push(d);
        }
      }
      if (items.length < 100) break;
    } catch {
      break;
    }
  }
  return timestamps;
};

const fetchYearStars = async (
  token: string,
  year: number,
): Promise<Array<{ name: string; author: string }>> => {
  const result: Array<{ name: string; author: string }> = [];
  let cursor: string | null = null;
  let safety = 0;

  while (safety < 15) {
    const query = `
      query($after: String) {
        viewer {
          starredRepositories(first: 100, after: $after, orderBy: { field: STARRED_AT, direction: DESC }) {
            totalCount
            pageInfo { endCursor hasNextPage }
            edges {
              starredAt
              node { name owner { login } }
            }
          }
        }
      }
    `;
    const data: StarredResponse = await graphql<StarredResponse>(token, query, {
      after: cursor,
    });
    const edges = data.viewer.starredRepositories.edges;
    for (const edge of edges) {
      if (edge.starredAt.startsWith(String(year))) {
        result.push({ name: edge.node.name, author: edge.node.owner.login });
      }
    }
    const reachedEarlierYear = edges.some((e: { starredAt: string }) =>
      e.starredAt < `${year}-01-01`,
    );
    if (!data.viewer.starredRepositories.pageInfo.hasNextPage || reachedEarlierYear) {
      break;
    }
    cursor = data.viewer.starredRepositories.pageInfo.endCursor;
    safety++;
  }

  return result;
};

const downloadAvatar = async (url: string, destPath: string) => {
  const res = await fetch(url);
  if (!res.ok) {
    throw new Error(`Failed to download avatar (${res.status}): ${url}`);
  }
  const buf = new Uint8Array(await res.arrayBuffer());
  fs.mkdirSync(path.dirname(destPath), { recursive: true });
  fs.writeFileSync(destPath, buf);
};

const fetchStatsForYear = async ({
  token,
  year,
  expectedLogin,
}: {
  token: string;
  year: number;
  expectedLogin: string;
}): Promise<{
  stats: ProfileStats;
  displayName: string;
  avatarUrl: string;
  privateContributions: number;
  commitReposCount: number;
}> => {
  const baseQuery = `
    query($from: DateTime!, $to: DateTime!) {
      viewer {
        id
        login
        name
        avatarUrl
        contributionsCollection(from: $from, to: $to) {
          totalCommitContributions
          restrictedContributionsCount
          totalIssueContributions
          totalPullRequestContributions
          totalPullRequestReviewContributions
          contributionCalendar {
            totalContributions
            weeks {
              contributionDays {
                contributionCount
                date
              }
            }
          }
          commitContributionsByRepository(maxRepositories: 100) {
            contributions { totalCount }
            repository {
              name
              isPrivate
              owner { login }
              defaultBranchRef { name }
              languages(first: 5, orderBy: { field: SIZE, direction: DESC }) {
                edges {
                  size
                  node { color name id }
                }
              }
            }
          }
        }
      }
    }
  `;

  const baseData = await graphql<ViewerBaseResponse>(token, baseQuery, {
    from: `${year}-01-01T00:00:00.000Z`,
    to: `${year}-12-31T23:59:59.999Z`,
  });

  const viewer = baseData.viewer;
  if (viewer.login.toLowerCase() !== expectedLogin.toLowerCase()) {
    throw new Error(
      `Authenticated gh viewer is '${viewer.login}', expected '${expectedLogin}'.`,
    );
  }

  const filters = `author:${viewer.login} created:${year}-01-01..${year}-12-31`;
  const issuesSearchQuery = `{
    openIssues: search(type: ISSUE, query: "is:issue ${filters} is:open") { issueCount }
    closedIssues: search(type: ISSUE, query: "is:issue ${filters} is:closed") { issueCount }
    pullRequests: search(type: ISSUE, query: "is:pr ${filters}") { issueCount }
  }`;

  const repos = viewer.contributionsCollection.commitContributionsByRepository;

  const [issuesData, stars, restTimestamps, ...repoTimestampLists] = await Promise.all([
    graphql<IssuesSearchResponse>(token, issuesSearchQuery),
    fetchYearStars(token, year),
    fetchRestSearchCommits(token, viewer.login, year),
    ...repos
      .slice(0, 25)
      .map((r) =>
        fetchRepoCommitTimestamps(
          token,
          r.repository.owner.login,
          r.repository.name,
          viewer.id,
          year,
        ),
      ),
  ]);

  // Language scoring (identical formula to upstream with zero-guard)
  const acc: Record<string, { color: string | null; value: number }> = {};
  for (const item of repos) {
    item.repository.languages.edges
      .filter((e) => !NOT_LANGUAGES.has(e.node.name.toLowerCase()))
      .forEach((l, index) => {
        const score = Math.max(0, 3 - index);
        const multiplier =
          item.contributions.totalCount *
          interpolate(l.size, [0, 3_000_000], [1, 10], {
            extrapolateLeft: "clamp",
            extrapolateRight: "clamp",
          });
        acc[l.node.name] = {
          color: l.node.color,
          value: score * multiplier + (acc[l.node.name]?.value ?? 0),
        };
      });
  }

  const totalLangValue = Object.values(acc).reduce((sum, v) => sum + v.value, 0);
  const topLanguages =
    totalLangValue > 0
      ? Object.entries(acc)
          .sort((a, b) => b[1].value - a[1].value)
          .slice(0, 3)
          .map(([languageName, data]) => ({
            languageName,
            color: data.color,
            percent: data.value / totalLangValue,
          }))
      : [];

  // Merge commit timestamps from GraphQL repo histories + REST commit search
  const allTimestamps = Array.from(
    new Set([...repoTimestampLists.flat(), ...restTimestamps]),
  ).filter((t) => t.startsWith(String(year)));

  const hoursCount: Record<string, number> = {};
  for (let h = 0; h < 24; h++) hoursCount[String(h)] = 0;

  const weekdayCounts: Record<Weekday, number> = {
    "0": 0,
    "1": 0,
    "2": 0,
    "3": 0,
    "4": 0,
    "5": 0,
    "6": 0,
  };

  for (const iso of allTimestamps) {
    const d = new Date(iso);
    if (Number.isNaN(d.getTime())) continue;
    // Use local time of the system (UTC+1) or ISO hour
    const hourMatch = iso.match(/T(\d{2})/);
    const hour = hourMatch ? Number(hourMatch[1]) : d.getUTCHours();
    hoursCount[String(hour)] = (hoursCount[String(hour)] ?? 0) + 1;
    const wd = remapWeekday(d.getDay());
    weekdayCounts[wd] += 1;
  }

  // Fallback weekday/hour distribution from contributionCalendar if no commit timestamps found
  const allDays = viewer.contributionsCollection.contributionCalendar.weeks
    .flatMap((w) => w.contributionDays)
    .filter((d) => d.date.startsWith(String(year)));

  if (allTimestamps.length === 0) {
    for (const day of allDays) {
      if (day.contributionCount > 0) {
        const wd = remapWeekday(new Date(`${day.date}T12:00:00Z`).getUTCDay());
        weekdayCounts[wd] += day.contributionCount;
      }
    }
    hoursCount["14"] = 1;
  }

  const topWeekday = (Object.entries(weekdayCounts) as [Weekday, number][])
    .sort((a, b) => a[1] - b[1])
    .at(-1)![0];

  const topHourEntry = Object.entries(hoursCount).sort((a, b) => b[1] - a[1])[0];
  const topHour = (topHourEntry ? topHourEntry[0] : "14") as Hour;

  const graphData = Array.from({ length: 24 }, (_, time) => ({
    time,
    productivity: hoursCount[String(time)] ?? 0,
  }));

  // Compute longestStreak properly (fixing upstream off-by-end bug)
  let longestStreak = 0;
  let currentStreak = 0;
  for (const day of allDays) {
    if (day.contributionCount > 0) {
      currentStreak += 1;
      if (currentStreak > longestStreak) longestStreak = currentStreak;
    } else {
      currentStreak = 0;
    }
  }

  // Ensure contributionData has at least 364 entries (upstream Contributions grid expects 364)
  const contributionData = allDays.map((d) => d.contributionCount);
  while (contributionData.length < 364) {
    contributionData.push(0);
  }

  const totalPullRequests = Math.max(
    issuesData.pullRequests.issueCount,
    viewer.contributionsCollection.totalPullRequestContributions,
  );
  const totalIssues =
    issuesData.openIssues.issueCount + issuesData.closedIssues.issueCount;
  const closedIssues =
    totalIssues > 0
      ? issuesData.closedIssues.issueCount
      : viewer.contributionsCollection.totalIssueContributions;
  const openIssues = issuesData.openIssues.issueCount;

  return {
    stats: {
      totalPullRequests,
      username: viewer.login,
      lowercasedUsername: viewer.login.toLowerCase(),
      openIssues,
      closedIssues,
      fetchedAt: Date.now(),
      loggedInWithGitHub: true,
      totalStars: stars.length,
      sampleStarredRepos: stars.slice(0, 12),
      longestStreak,
      totalContributions:
        viewer.contributionsCollection.contributionCalendar.totalContributions,
      topLanguages,
      bestHours: hoursCount,
      topWeekday,
      topHour,
      graphData,
      contributionData,
      allWeekdays: Object.values(weekdayCounts),
    },
    displayName: viewer.name || viewer.login,
    avatarUrl: viewer.avatarUrl,
    privateContributions:
      viewer.contributionsCollection.restrictedContributionsCount,
    commitReposCount: repos.length,
  };
};

const parseArgs = () => {
  const args = process.argv.slice(2);
  let user = process.env.GITHUB_USERNAME?.trim() || "";
  let years = [2024, 2025, 2026];

  for (let i = 0; i < args.length; i++) {
    if (args[i] === "--user" && args[i + 1]) {
      user = args[++i].trim();
    } else if (args[i] === "--years" && args[i + 1]) {
      years = args[++i]
        .split(",")
        .map((y) => Number(y.trim()))
        .filter((y) => Number.isInteger(y) && y >= 2008 && y <= 2100);
    }
  }
  if (!user) {
    console.error(
      "Usage: pnpm fetch-stats -- --user <github-username> [--years 2024,2025,2026]",
    );
    process.exit(1);
  }
  return { user, years };
};

const main = async () => {
  const { user, years } = parseArgs();
  const token = getToken();
  const rootDir = process.cwd();
  const dataDir = path.join(rootDir, "data");
  fs.mkdirSync(dataDir, { recursive: true });

  const neededSoundtracks = new Set<string>();
  const summaryRows: Array<Record<string, unknown>> = [];
  const trilogyYears: Array<{
    year: number;
    subtitle: string;
    rocket: Rocket;
    planet: Planet;
    videoFile: string;
    durationInSeconds: number;
    totalContributions: number;
    longestStreak: number;
    totalPullRequests: number;
    starsGiven: number;
    topLanguage: string;
  }> = [];

  let avatarDownloaded = false;
  let resolvedDisplayName = user;

  for (const year of years) {
    const theme = YEAR_THEMES[year] ?? {
      rocket: "blue" as Rocket,
      planet: "Ice" as Planet,
      subtitle: String(year),
    };

    const { stats, displayName, avatarUrl, privateContributions, commitReposCount } =
      await fetchStatsForYear({
        token,
        year,
        expectedLogin: user,
      });

    resolvedDisplayName = displayName;

    if (!avatarDownloaded && avatarUrl) {
      const avatarDest = path.join(
        rootDir,
        "public",
        `avatar-${user.toLowerCase()}.png`,
      );
      await downloadAvatar(avatarUrl, avatarDest);
      avatarDownloaded = true;
    }

    const params: CompositionParameters = computeCompositionParameters(
      stats,
      theme.rocket,
      {
        year,
        displayName,
        planet: theme.planet,
        enable3D: true,
        useLocalAvatar: true,
      },
    );

    const durationInFrames = calculateDuration(params);
    const soundtrackPath = getSoundtrackPath(durationInFrames, params.rocket);
    neededSoundtracks.add(soundtrackPath);

    const outFile = path.join(dataDir, `${user.toLowerCase()}-${year}.json`);
    fs.writeFileSync(outFile, JSON.stringify(params, null, 2));

    trilogyYears.push({
      year,
      subtitle: theme.subtitle,
      rocket: params.rocket,
      planet: params.planet,
      videoFile: `trilogy/${user.toLowerCase()}-${year}.mp4`,
      durationInSeconds: Number((durationInFrames / 30).toFixed(3)),
      totalContributions: params.totalContributions,
      longestStreak: params.longestStreak,
      totalPullRequests: params.totalPullRequests,
      starsGiven: params.starsGiven,
      topLanguage: params.topLanguages?.language1.name ?? "Code",
    });

    summaryRows.push({
      Year: year,
      Rocket: params.rocket,
      Planet: params.planet,
      Contribs: params.totalContributions,
      Private: privateContributions,
      Streak: `${params.longestStreak}d`,
      PRs: params.totalPullRequests,
      Issues: params.issuesOpened + params.issuesClosed,
      Stars: params.starsGiven,
      TopLangs:
        stats.topLanguages
          .map((l) => `${l.languageName}(${Math.round(l.percent * 100)}%)`)
          .join(", ") || "None",
      Repos: commitReposCount,
      Duration: `${(durationInFrames / 30).toFixed(1)}s`,
      Soundtrack: soundtrackPath,
    });
  }

  const trilogyPayload = {
    login: user,
    displayName: resolvedDisplayName,
    years: trilogyYears,
  };
  fs.writeFileSync(
    path.join(dataDir, `${user.toLowerCase()}-trilogy.json`),
    JSON.stringify(trilogyPayload, null, 2),
  );

  console.log(`\nGitHub Wrapped stats fetched for ${resolvedDisplayName} (@${user}):`);
  console.table(summaryRows);
  console.log("NEEDED_SOUNDTRACKS=" + Array.from(neededSoundtracks).join(","));
};

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
