import { Player, type PlayerRef } from "@remotion/player";
import {
  AlertCircle,
  Calendar,
  Check,
  Code2,
  Copy,
  Download,
  ExternalLink,
  Film,
  Github,
  Image as ImageIcon,
  KeyRound,
  Layers,
  Loader2,
  Lock,
  Palette,
  RefreshCw,
  Rocket as RocketIcon,
  Share2,
  ShieldCheck,
  Sparkles,
  X,
} from "lucide-react";
import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { IgStory } from "../../remotion/IGStory";
import { Main, calculateDuration } from "../../remotion/Main";
import {
  MULTI_YEAR_DURATION_FRAMES,
  MULTI_YEAR_FPS,
  MultiYearReel,
  type MultiYearReelProps,
} from "../../remotion/MultiYear/MultiYearReel";
import type {
  CompositionParameters,
  Planet,
  Rocket,
} from "../../src/config";
import type { MultiYearWrappedResponse } from "../../src/lib/github-stats";
import {
  type ExportProgressState,
  checkWebExportSupport,
  exportCompositionToMp4,
  exportStoryCardImage,
} from "./lib/exportVideo";

const DEMO_USERS = ["torvalds", "gaearon"];

type YearMode = "trilogy" | "single" | "custom";
type StageTab =
  | { kind: "year"; year: number }
  | { kind: "reel" }
  | { kind: "story" };

const ROCKET_SWATCHES: Array<{ value: Rocket; label: string; color: string }> = [
  { value: "blue", label: "Blue", color: "#38bdf8" },
  { value: "orange", label: "Orange", color: "#fb923c" },
  { value: "yellow", label: "Gold", color: "#facc15" },
];

const PLANET_OPTIONS: Array<{ value: Planet | "auto"; label: string }> = [
  { value: "auto", label: "Auto" },
  { value: "Ice", label: "Ice" },
  { value: "Leafy", label: "Leafy" },
  { value: "Fire", label: "Fire" },
  { value: "Silver", label: "Silver" },
  { value: "Gold", label: "Gold" },
];

function getInitialQueryParams() {
  const sp = new URLSearchParams(window.location.search);
  const user = sp.get("user")?.trim() || "";
  const yearsRaw = sp.get("years")?.trim() || "";
  const years = yearsRaw
    ? yearsRaw
        .split(",")
        .map((n) => Number(n.trim()))
        .filter((n) => Number.isInteger(n) && n >= 2008 && n <= 2100)
    : undefined;
  const rocketParam = sp.get("rocket");
  const rocket: Rocket | "auto" =
    rocketParam === "blue" || rocketParam === "orange" || rocketParam === "yellow"
      ? rocketParam
      : "auto";
  const planetParam = sp.get("planet");
  const planet: Planet | "auto" =
    planetParam === "Ice" ||
    planetParam === "Leafy" ||
    planetParam === "Fire" ||
    planetParam === "Silver" ||
    planetParam === "Gold"
      ? planetParam
      : "auto";
  const enable3D = sp.get("3d") !== "0";
  const tabParam = sp.get("tab") || "";
  return { user, years, rocket, planet, enable3D, tabParam };
}

export const App: React.FC = () => {
  const initial = useMemo(() => getInitialQueryParams(), []);

  const [usernameInput, setUsernameInput] = useState(initial.user);
  const [tokenOpen, setTokenOpen] = useState(false);
  const [visitorToken, setVisitorToken] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [data, setData] = useState<MultiYearWrappedResponse | null>(null);

  const [yearMode, setYearMode] = useState<YearMode>("trilogy");
  const [draftYears, setDraftYears] = useState<number[]>(initial.years ?? []);
  const [stageTab, setStageTab] = useState<StageTab>({ kind: "reel" });

  // Studio overrides
  const [rocketOverride, setRocketOverride] = useState<Rocket | "auto">(
    initial.rocket,
  );
  const [planetOverride, setPlanetOverride] = useState<Planet | "auto">(
    initial.planet,
  );
  const [enable3D, setEnable3D] = useState<boolean>(initial.enable3D);
  const [customDisplayName, setCustomDisplayName] = useState("");
  const [customOutroUrl, setCustomOutroUrl] = useState("");
  const [customTagline, setCustomTagline] = useState("");

  // Export state
  const [exportSupport, setExportSupport] = useState<{
    supported: boolean;
    reason?: string;
  } | null>(null);
  const [exportingLabel, setExportingLabel] = useState<string | null>(null);
  const [exportProgress, setExportProgress] =
    useState<ExportProgressState | null>(null);
  const [exportError, setExportError] = useState<string | null>(null);
  const exportAbortRef = useRef<AbortController | null>(null);
  const playerRef = useRef<PlayerRef>(null);

  // Share copy feedback
  const [copiedLink, setCopiedLink] = useState(false);
  const [copiedReadme, setCopiedReadme] = useState(false);

  useEffect(() => {
    checkWebExportSupport(1080, 1080).then(setExportSupport);
  }, []);

  const syncUrlParams = useCallback(
    (
      user: string,
      years: number[],
      rocket: Rocket | "auto",
      planet: Planet | "auto",
      is3D: boolean,
      tab: StageTab,
    ) => {
      const sp = new URLSearchParams();
      if (user) sp.set("user", user);
      if (years.length > 0) sp.set("years", years.join(","));
      if (rocket !== "auto") sp.set("rocket", rocket);
      if (planet !== "auto") sp.set("planet", planet);
      if (!is3D) sp.set("3d", "0");
      sp.set(
        "tab",
        tab.kind === "year" ? String(tab.year) : tab.kind,
      );
      const next = `${window.location.pathname}?${sp.toString()}`;
      window.history.replaceState(null, "", next);
    },
    [],
  );

  const fetchWrapped = useCallback(
    async (userToLoad: string, yearsToLoad?: number[]) => {
      const clean = userToLoad.trim().replace(/^@/, "");
      if (!clean) {
        setError("Enter your GitHub username to generate your Wrapped.");
        return;
      }
      setLoading(true);
      setError(null);
      setExportError(null);

      try {
        const sp = new URLSearchParams({ username: clean });
        if (yearsToLoad && yearsToLoad.length > 0) {
          sp.set("years", yearsToLoad.join(","));
        }
        const headers: Record<string, string> = {};
        if (visitorToken.trim()) {
          headers["X-GitHub-Token"] = visitorToken.trim();
        }
        const res = await fetch(`/api/stats?${sp.toString()}`, { headers });
        const payload = await res.json();
        if (!res.ok) {
          throw new Error(payload?.error || `Request failed (${res.status})`);
        }
        const typed = payload as MultiYearWrappedResponse;
        setData(typed);
        setUsernameInput(typed.profile.login);
        setDraftYears(typed.selectedYears);
        setCustomDisplayName(typed.profile.displayName);

        if (typed.selectedYears.length === 1) {
          setYearMode("single");
          setStageTab({ kind: "year", year: typed.selectedYears[0] });
        } else {
          setYearMode(typed.selectedYears.length === 3 ? "trilogy" : "custom");
          if (initial.tabParam === "story") {
            setStageTab({ kind: "story" });
          } else if (
            initial.tabParam &&
            typed.selectedYears.includes(Number(initial.tabParam))
          ) {
            setStageTab({ kind: "year", year: Number(initial.tabParam) });
          } else {
            setStageTab({ kind: "reel" });
          }
        }
      } catch (err) {
        setError(
          err instanceof Error
            ? err.message
            : "Could not fetch GitHub statistics right now.",
        );
      } finally {
        setLoading(false);
      }
    },
    [visitorToken, initial.tabParam],
  );

  // Auto-load URL query user on initial mount
  useEffect(() => {
    if (initial.user) {
      fetchWrapped(initial.user, initial.years);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Keep URL query synced when loaded
  useEffect(() => {
    if (!data) return;
    syncUrlParams(
      data.profile.login,
      data.selectedYears,
      rocketOverride,
      planetOverride,
      enable3D,
      stageTab,
    );
  }, [data, rocketOverride, planetOverride, enable3D, stageTab, syncUrlParams]);

  const activeYearData = useMemo(() => {
    if (!data) return null;
    if (stageTab.kind === "year") {
      return (
        data.yearsData.find((y) => y.year === stageTab.year) ??
        data.yearsData[data.yearsData.length - 1]
      );
    }
    return data.yearsData[data.yearsData.length - 1];
  }, [data, stageTab]);

  const mainInputProps = useMemo<CompositionParameters | null>(() => {
    if (!activeYearData || !data) return null;
    return {
      ...activeYearData.params,
      displayName: customDisplayName || data.profile.displayName,
      enable3D,
      rocket:
        rocketOverride === "auto"
          ? activeYearData.params.rocket
          : rocketOverride,
      planet:
        planetOverride === "auto"
          ? activeYearData.params.planet
          : planetOverride,
      outroUrl: customOutroUrl.trim() || undefined,
      customTagline: customTagline.trim() || undefined,
      avatarUrl: data.profile.avatarUrl,
    };
  }, [
    activeYearData,
    data,
    customDisplayName,
    enable3D,
    rocketOverride,
    planetOverride,
    customOutroUrl,
    customTagline,
  ]);

  const mainDurationInFrames = useMemo(() => {
    if (!mainInputProps) return 30 * 40;
    return calculateDuration(mainInputProps);
  }, [mainInputProps]);

  const reelInputProps = useMemo<MultiYearReelProps | null>(() => {
    if (!data || data.yearsData.length < 2) return null;
    const defaultRocket =
      data.yearsData[data.yearsData.length - 1]?.params.rocket ?? "blue";
    return {
      login: data.profile.login,
      displayName: customDisplayName || data.profile.displayName,
      avatarUrl: data.profile.avatarUrl,
      outroUrl: customOutroUrl.trim() || undefined,
      enable3D,
      rocket: rocketOverride === "auto" ? defaultRocket : rocketOverride,
      archetypeTitle: data.archetype.title,
      archetypeTagline: data.archetype.tagline,
      years: data.yearsData.map((y) => ({
        year: y.year,
        subtitle: y.subtitle,
        rocket: rocketOverride === "auto" ? y.params.rocket : rocketOverride,
        planet: planetOverride === "auto" ? y.params.planet : planetOverride,
        totalContributions: y.stats.totalContributions,
        longestStreak: y.stats.longestStreak,
        totalPullRequests: y.stats.totalPullRequests,
        starsGiven: y.stats.totalStars,
        topLanguage: y.stats.topLanguages[0]?.languageName ?? "Code",
      })),
    };
  }, [
    data,
    customDisplayName,
    customOutroUrl,
    enable3D,
    rocketOverride,
    planetOverride,
  ]);

  const storyInputProps = useMemo(() => {
    if (!activeYearData || !data) return null;
    return {
      year: activeYearData.year,
      displayName: customDisplayName || data.profile.displayName,
      avatarUrl: data.profile.avatarUrl,
      archetypeTitle: data.archetype.title,
      issues: activeYearData.stats.openIssues + activeYearData.stats.closedIssues,
      stars: activeYearData.stats.totalStars,
      contributionData: activeYearData.stats.contributionData,
      pullRequests: activeYearData.stats.totalPullRequests,
      weekdays: activeYearData.stats.allWeekdays,
      login: data.profile.login,
      topLanguage: activeYearData.params.topLanguages?.language1 ?? null,
      longestStreak: activeYearData.stats.longestStreak,
      totalContributions: activeYearData.stats.totalContributions,
    };
  }, [activeYearData, data, customDisplayName]);

  const handleModeSwitch = (mode: YearMode) => {
    setYearMode(mode);
    if (!data) return;
    if (mode === "single") {
      setDraftYears([data.availableYears[data.availableYears.length - 1]]);
    } else if (mode === "trilogy") {
      setDraftYears(data.availableYears.slice(-3));
    } else if (draftYears.length < 2) {
      setDraftYears(data.availableYears.slice(-Math.min(4, data.availableYears.length)));
    }
  };

  const handleToggleYear = (year: number) => {
    if (yearMode === "single") {
      setDraftYears([year]);
      return;
    }
    setDraftYears((prev) => {
      if (prev.includes(year)) {
        if (prev.length <= 2) return prev;
        return prev.filter((y) => y !== year);
      }
      if (prev.length >= 5) {
        return [...prev.slice(1), year].sort((a, b) => a - b);
      }
      return [...prev, year].sort((a, b) => a - b);
    });
  };

  const handleExportMp4 = async (target: "current" | "reel") => {
    if (!data) return;
    // Pause live player to avoid dual WebGL/audio contention during export
    playerRef.current?.pause();
    setExportError(null);
    const controller = new AbortController();
    exportAbortRef.current = controller;

    try {
      if (target === "reel" && reelInputProps) {
        setExportingLabel(
          `Exporting ${data.multiYearSummary.eraLabel} MP4…`,
        );
        await exportCompositionToMp4({
          id: "MultiYearReel",
          component: MultiYearReel,
          inputProps: reelInputProps,
          durationInFrames: MULTI_YEAR_DURATION_FRAMES,
          fps: MULTI_YEAR_FPS,
          width: 1080,
          height: 1080,
          filename: `${data.profile.login}-${data.selectedYears[0]}-${data.selectedYears[data.selectedYears.length - 1]}-evolution.mp4`,
          signal: controller.signal,
          onProgress: setExportProgress,
        });
      } else if (mainInputProps && activeYearData) {
        setExportingLabel(`Exporting ${activeYearData.year} Wrapped MP4…`);
        await exportCompositionToMp4({
          id: "Main",
          component: Main,
          inputProps: mainInputProps,
          durationInFrames: mainDurationInFrames,
          fps: 30,
          width: 1080,
          height: 1080,
          filename: `${data.profile.login}-${activeYearData.year}-wrapped.mp4`,
          signal: controller.signal,
          onProgress: setExportProgress,
        });
      }
    } catch (err) {
      if ((err as Error)?.name === "AbortError") {
        setExportError("Export cancelled.");
      } else {
        setExportError(
          `${err instanceof Error ? err.message : "Browser export failed."} Try turning off 3D Mode for lighter GPU usage, or render locally with the 60fps CLI.`,
        );
      }
    } finally {
      setExportingLabel(null);
      setExportProgress(null);
      exportAbortRef.current = null;
    }
  };

  const handleDownloadStory = async () => {
    if (!storyInputProps || !data || !activeYearData) return;
    playerRef.current?.pause();
    setExportError(null);
    setExportingLabel("Rendering 1080×1920 Story Card…");
    try {
      await exportStoryCardImage({
        id: "IgStory",
        component: IgStory,
        inputProps: storyInputProps,
        width: 1080,
        height: 1920,
        filename: `${data.profile.login}-${activeYearData.year}-story.jpg`,
        format: "jpeg",
      });
    } catch (err) {
      setExportError(
        err instanceof Error
          ? err.message
          : "Could not render Story Card image.",
      );
    } finally {
      setExportingLabel(null);
    }
  };

  const handleCopyShareLink = async () => {
    await navigator.clipboard.writeText(window.location.href);
    setCopiedLink(true);
    window.setTimeout(() => setCopiedLink(false), 2000);
  };

  const handleCopyReadme = async () => {
    if (!data) return;
    const shareUrl = window.location.href;
    const s = data.multiYearSummary;
    const md = [
      `### ${s.eraLabel} (${s.firstYear}–${s.lastYear}) — ${data.archetype.title}`,
      ``,
      `- **Total Contributions:** ${s.totalContributions.toLocaleString()}`,
      `- **Peak Year:** ${s.peakYear} (${s.peakContributions.toLocaleString()} contribs)`,
      `- **Pull Requests:** ${s.totalPullRequests}`,
      `- **Best Streak:** ${s.bestStreak} days`,
      ``,
      `[Watch my 3D GitHub Wrapped](${shareUrl})`,
    ].join("\n");
    await navigator.clipboard.writeText(md);
    setCopiedReadme(true);
    window.setTimeout(() => setCopiedReadme(false), 2000);
  };

  const yearsDirty =
    Boolean(data) &&
    draftYears.join(",") !== data?.selectedYears.join(",");

  return (
    <div className="app-shell">
      <header className="top-bar">
        <div className="brand">
          <div className="brand-mark">
            <RocketIcon size={20} />
          </div>
          <div>
            <div className="brand-title">GitHub Wrapped 3D Studio</div>
            <div className="brand-sub">
              Remotion 4.0 · Three.js · In-Browser MP4 Export
            </div>
          </div>
        </div>
        <div className="top-links">
          <a
            className="pill-link"
            href={
              (import.meta.env.VITE_REPO_URL as string | undefined) ||
              "https://github.com/ushcodex/2026-github-wrapped"
            }
            target="_blank"
            rel="noreferrer"
          >
            <Github size={15} />
            Use Template
            <ExternalLink size={12} />
          </a>
        </div>
      </header>

      <section className="hero-card">
        <div className="hero-eyebrow">
          <Sparkles size={13} />
          Multi-Year 3D Cinematic Engine
        </div>
        <h1 className="hero-heading">
          Your GitHub journey as a{" "}
          <span className="hero-gradient">3D video trilogy</span>.
        </h1>
        <p className="hero-copy">
          Enter your GitHub username to generate your own 3D Wrapped film: a
          single year, your 3-Year Trilogy, or up to a 5-year Evolution Reel.
          Export MP4 videos and 1080×1920 Story Cards right in your browser,
          with no login required.
        </p>

        <form
          className="search-row"
          onSubmit={(e) => {
            e.preventDefault();
            fetchWrapped(usernameInput);
          }}
        >
          <div className="input-wrap">
            <Github size={18} className="input-icon" />
            <input
              type="text"
              className="text-input with-icon"
              placeholder="Enter your GitHub username"
              value={usernameInput}
              onChange={(e) => setUsernameInput(e.target.value)}
              aria-label="Your GitHub username"
              autoFocus
            />
          </div>
          <button type="submit" className="btn btn-primary" disabled={loading}>
            {loading ? (
              <>
                <Loader2 size={16} className="spin" />
                Loading…
              </>
            ) : (
              <>
                <Sparkles size={16} />
                Generate My Wrapped
              </>
            )}
          </button>
        </form>

        <div className="quick-row">
          <div className="demo-pills demo-pills-muted">
            <span>No account handy? Preview an example:</span>
            {DEMO_USERS.map((demo) => (
              <button
                key={demo}
                type="button"
                className="chip"
                onClick={() => fetchWrapped(demo)}
              >
                @{demo}
              </button>
            ))}
          </div>
          <button
            type="button"
            className="drawer-toggle"
            onClick={() => setTokenOpen((v) => !v)}
          >
            <KeyRound size={14} />
            {visitorToken.trim()
              ? "BYO Token Active (Private Repos)"
              : "Include Private Repos (BYO Token)"}
          </button>
        </div>

        {tokenOpen ? (
          <div className="token-drawer">
            <div className="token-note">
              <ShieldCheck size={16} style={{ flexShrink: 0, color: "#34d399" }} />
              <span>
                Optional: paste a personal GitHub token to include your private
                repositories and avoid public rate limits. It is sent over HTTPS
                via the <code>X-GitHub-Token</code> header for this request only —{" "}
                <strong>never stored, logged, or cached</strong>.{" "}
                <a
                  href="https://github.com/settings/tokens/new?scopes=read:user,repo"
                  target="_blank"
                  rel="noreferrer"
                >
                  Create a token
                </a>
                .
              </span>
            </div>
            <input
              type="password"
              className="text-input"
              placeholder="ghp_... or github_pat_... (kept in memory only)"
              value={visitorToken}
              onChange={(e) => setVisitorToken(e.target.value)}
              autoComplete="off"
            />
          </div>
        ) : null}

        {error ? (
          <div className="error-banner" role="alert">
            <AlertCircle size={17} style={{ flexShrink: 0 }} />
            <span>{error}</span>
          </div>
        ) : null}
      </section>

      {data ? (
        <main className="studio-grid">
          {/* Left: Live Remotion Player Stage & Export */}
          <div className="card">
            <div className="stage-tabs">
              {data.yearsData.length >= 2 ? (
                <button
                  type="button"
                  className={`tab-btn ${stageTab.kind === "reel" ? "active" : ""}`}
                  onClick={() => setStageTab({ kind: "reel" })}
                >
                  <Film size={15} />
                  {data.multiYearSummary.eraLabel}
                </button>
              ) : null}
              {data.yearsData.map((y) => (
                <button
                  key={y.year}
                  type="button"
                  className={`tab-btn ${
                    stageTab.kind === "year" && stageTab.year === y.year
                      ? "active"
                      : ""
                  }`}
                  onClick={() => setStageTab({ kind: "year", year: y.year })}
                >
                  <Calendar size={14} />
                  {y.year}
                </button>
              ))}
              <button
                type="button"
                className={`tab-btn ${stageTab.kind === "story" ? "active" : ""}`}
                onClick={() => setStageTab({ kind: "story" })}
              >
                <ImageIcon size={15} />
                Story Card
              </button>
            </div>

            <div
              className={`player-frame ${stageTab.kind === "story" ? "story" : ""}`}
            >
              {stageTab.kind === "reel" && reelInputProps ? (
                <Player
                  key={`reel-${data.profile.login}-${data.selectedYears.join("-")}-${enable3D}`}
                  ref={playerRef}
                  component={MultiYearReel}
                  inputProps={reelInputProps}
                  durationInFrames={MULTI_YEAR_DURATION_FRAMES}
                  compositionWidth={1080}
                  compositionHeight={1080}
                  fps={MULTI_YEAR_FPS}
                  controls
                  loop
                  style={{ width: "100%", height: "100%" }}
                />
              ) : stageTab.kind === "story" && storyInputProps ? (
                <Player
                  key={`story-${data.profile.login}-${activeYearData?.year}`}
                  ref={playerRef}
                  component={IgStory}
                  inputProps={storyInputProps}
                  durationInFrames={1}
                  compositionWidth={1080}
                  compositionHeight={1920}
                  fps={30}
                  style={{ width: "100%", height: "100%" }}
                />
              ) : mainInputProps ? (
                <Player
                  key={`year-${data.profile.login}-${activeYearData?.year}-${enable3D}`}
                  ref={playerRef}
                  component={Main}
                  inputProps={mainInputProps}
                  durationInFrames={mainDurationInFrames}
                  compositionWidth={1080}
                  compositionHeight={1080}
                  fps={30}
                  controls
                  loop
                  style={{ width: "100%", height: "100%" }}
                />
              ) : null}
            </div>

            <div className="export-bar">
              <div className="export-actions">
                <button
                  type="button"
                  className="btn btn-primary"
                  disabled={Boolean(exportingLabel)}
                  onClick={() => handleExportMp4("current")}
                >
                  <Download size={16} />
                  Export {activeYearData?.year} MP4
                </button>
                {reelInputProps ? (
                  <button
                    type="button"
                    className="btn btn-gold"
                    disabled={Boolean(exportingLabel)}
                    onClick={() => handleExportMp4("reel")}
                  >
                    <Film size={16} />
                    Export Evolution Reel
                  </button>
                ) : null}
                <button
                  type="button"
                  className="btn btn-secondary"
                  disabled={Boolean(exportingLabel)}
                  onClick={handleDownloadStory}
                >
                  <ImageIcon size={15} />
                  Story Card
                </button>
                <button
                  type="button"
                  className="btn btn-secondary"
                  onClick={handleCopyShareLink}
                >
                  {copiedLink ? <Check size={15} /> : <Share2 size={15} />}
                  {copiedLink ? "Copied Link" : "Share URL"}
                </button>
                <button
                  type="button"
                  className="btn btn-secondary"
                  onClick={handleCopyReadme}
                >
                  {copiedReadme ? <Check size={15} /> : <Copy size={15} />}
                  {copiedReadme ? "Copied MD" : "README Snippet"}
                </button>
              </div>

              {exportingLabel ? (
                <div className="progress-box">
                  <div className="progress-head">
                    <span>
                      {exportingLabel}{" "}
                      {exportProgress
                        ? `${Math.round(exportProgress.progress * 100)}%`
                        : ""}
                    </span>
                    <button
                      type="button"
                      className="btn btn-danger"
                      style={{ padding: "5px 10px", fontSize: 12 }}
                      onClick={() => exportAbortRef.current?.abort()}
                    >
                      <X size={13} />
                      Cancel
                    </button>
                  </div>
                  <div className="progress-track">
                    <div
                      className="progress-fill"
                      style={{
                        width: `${Math.round((exportProgress?.progress ?? 0.08) * 100)}%`,
                      }}
                    />
                  </div>
                  {exportProgress?.estimatedSecondsLeft ? (
                    <div className="hint-text" style={{ marginTop: 6 }}>
                      Rendered {exportProgress.renderedFrames} frames · ~
                      {exportProgress.estimatedSecondsLeft}s left (rendering in
                      your browser)
                    </div>
                  ) : null}
                </div>
              ) : null}

              {exportError ? (
                <div className="error-banner" role="alert">
                  <AlertCircle size={16} style={{ flexShrink: 0 }} />
                  <span>{exportError}</span>
                </div>
              ) : exportSupport && !exportSupport.supported ? (
                <div className="hint-text">
                  Browser MP4 export notice: {exportSupport.reason} You can still
                  download Story Cards or render 60fps MP4s locally via the CLI.
                </div>
              ) : (
                <div className="hint-text">
                  All MP4 and Story Card exports run 100% client-side with{" "}
                  <code>@remotion/web-renderer</code> — your videos never touch a
                  server.
                </div>
              )}
            </div>
          </div>

          {/* Right: Controls & Insights */}
          <aside className="panel-stack">
            {/* Developer Insights */}
            <div className="card">
              <h2 className="panel-title">
                <span className="panel-title-left">
                  <Code2 size={16} />
                  @{data.profile.login} Insights
                </span>
                <span
                  className={`mode-badge ${
                    data.dataMode === "graphql-private"
                      ? "private"
                      : data.dataMode === "graphql-public"
                        ? "graphql"
                        : ""
                  }`}
                >
                  {data.dataMode === "graphql-private"
                    ? "Private Included"
                    : data.dataMode === "graphql-public"
                      ? "GraphQL Live"
                      : "Public Mode"}
                </span>
              </h2>

              <div className="archetype-card">
                <div className="archetype-top">
                  <span className="archetype-name">{data.archetype.title}</span>
                  <span className="archetype-tag">{data.archetype.badge}</span>
                </div>
                <p className="archetype-desc">{data.archetype.tagline}</p>
                <div className="trait-row">
                  {data.archetype.traits.map((t) => (
                    <span key={t} className="trait-pill">
                      {t}
                    </span>
                  ))}
                </div>
              </div>

              <div className="stats-grid">
                <div className="stat-tile">
                  <div className="stat-val" style={{ color: "#facc15" }}>
                    {data.multiYearSummary.totalContributions.toLocaleString()}
                  </div>
                  <div className="stat-lbl">
                    Total Contribs ({data.multiYearSummary.firstYear}–
                    {data.multiYearSummary.lastYear})
                  </div>
                </div>
                <div className="stat-tile">
                  <div className="stat-val" style={{ color: "#34d399" }}>
                    {data.multiYearSummary.yoyGrowthPct >= 0 ? "+" : ""}
                    {data.multiYearSummary.yoyGrowthPct}%
                  </div>
                  <div className="stat-lbl">Era Growth</div>
                </div>
                <div className="stat-tile">
                  <div className="stat-val" style={{ color: "#38bdf8" }}>
                    {data.multiYearSummary.totalPullRequests}
                  </div>
                  <div className="stat-lbl">Pull Requests</div>
                </div>
                <div className="stat-tile">
                  <div className="stat-val" style={{ color: "#fb923c" }}>
                    {data.multiYearSummary.bestStreak}d
                  </div>
                  <div className="stat-lbl">Peak Streak</div>
                </div>
              </div>

              {activeYearData && activeYearData.stats.topLanguages.length > 0 ? (
                <div className="lang-list">
                  {activeYearData.stats.topLanguages.map((lang) => (
                    <div key={lang.languageName} className="lang-row">
                      <div className="lang-meta">
                        <span>
                          {activeYearData.year} · {lang.languageName}
                        </span>
                        <span>{Math.round(lang.percent * 100)}%</span>
                      </div>
                      <div className="lang-bar-bg">
                        <div
                          className="lang-bar-fill"
                          style={{
                            width: `${Math.max(4, Math.round(lang.percent * 100))}%`,
                            backgroundColor: lang.color || "#38bdf8",
                          }}
                        />
                      </div>
                    </div>
                  ))}
                </div>
              ) : null}
            </div>

            {/* Smart Dynamic Year Picker */}
            <div className="card">
              <h2 className="panel-title">
                <span className="panel-title-left">
                  <Calendar size={16} />
                  Era & Year Picker
                </span>
                <span className="mode-badge">
                  Since {data.profile.createdAtYear}
                </span>
              </h2>
              <div className="mode-tabs">
                <button
                  type="button"
                  className={`mode-tab ${yearMode === "trilogy" ? "active" : ""}`}
                  onClick={() => handleModeSwitch("trilogy")}
                >
                  3-Year Trilogy
                </button>
                <button
                  type="button"
                  className={`mode-tab ${yearMode === "single" ? "active" : ""}`}
                  onClick={() => handleModeSwitch("single")}
                >
                  Single Year
                </button>
                <button
                  type="button"
                  className={`mode-tab ${yearMode === "custom" ? "active" : ""}`}
                  onClick={() => handleModeSwitch("custom")}
                >
                  Custom (2–5)
                </button>
              </div>
              <div className="year-grid">
                {data.availableYears.map((y) => (
                  <button
                    key={y}
                    type="button"
                    className={`chip ${draftYears.includes(y) ? "active" : ""}`}
                    onClick={() => handleToggleYear(y)}
                  >
                    {y}
                  </button>
                ))}
              </div>
              <button
                type="button"
                className="btn btn-secondary"
                style={{ width: "100%" }}
                disabled={!yearsDirty || loading}
                onClick={() => fetchWrapped(data.profile.login, draftYears)}
              >
                <RefreshCw size={14} className={loading ? "spin" : ""} />
                {yearsDirty
                  ? `Load ${draftYears.length} Selected Year${draftYears.length > 1 ? "s" : ""}`
                  : "Years Up to Date"}
              </button>
            </div>

            {/* Customization Studio */}
            <div className="card">
              <h2 className="panel-title">
                <span className="panel-title-left">
                  <Palette size={16} />
                  Customization Studio
                </span>
              </h2>

              <div className="control-group">
                <label className="control-label">Rocket Theme</label>
                <div className="swatch-row">
                  <button
                    type="button"
                    className={`swatch-btn ${rocketOverride === "auto" ? "active" : ""}`}
                    onClick={() => setRocketOverride("auto")}
                  >
                    Auto
                  </button>
                  {ROCKET_SWATCHES.map((sw) => (
                    <button
                      key={sw.value}
                      type="button"
                      className={`swatch-btn ${rocketOverride === sw.value ? "active" : ""}`}
                      onClick={() => setRocketOverride(sw.value)}
                    >
                      <span
                        className="dot-color"
                        style={{ backgroundColor: sw.color }}
                      />
                      {sw.label}
                    </button>
                  ))}
                </div>
              </div>

              <div className="control-group">
                <label className="control-label">Planet Surface</label>
                <div className="swatch-row">
                  {PLANET_OPTIONS.map((opt) => (
                    <button
                      key={opt.value}
                      type="button"
                      className={`chip ${planetOverride === opt.value ? "active" : ""}`}
                      onClick={() => setPlanetOverride(opt.value)}
                    >
                      {opt.label}
                    </button>
                  ))}
                </div>
              </div>

              <div className="control-group">
                <label className="toggle-row">
                  <span style={{ display: "inline-flex", alignItems: "center", gap: 8, fontSize: 13.5, fontWeight: 700 }}>
                    <Layers size={15} />
                    3D Three.js Mode
                  </span>
                  <input
                    type="checkbox"
                    checked={enable3D}
                    onChange={(e) => setEnable3D(e.target.checked)}
                    style={{ width: 18, height: 18, accentColor: "#38bdf8" }}
                  />
                </label>
              </div>

              <div className="control-group">
                <label className="control-label">Display Name</label>
                <input
                  type="text"
                  className="text-input"
                  value={customDisplayName}
                  placeholder={data.profile.displayName}
                  onChange={(e) => setCustomDisplayName(e.target.value)}
                />
              </div>

              <div className="control-group">
                <label className="control-label">Outro URL (optional)</label>
                <input
                  type="text"
                  className="text-input"
                  value={customOutroUrl}
                  placeholder={`github.com/${data.profile.login}`}
                  onChange={(e) => setCustomOutroUrl(e.target.value)}
                />
              </div>

              <div className="control-group">
                <label className="control-label">Custom Tagline (optional)</label>
                <input
                  type="text"
                  className="text-input"
                  value={customTagline}
                  placeholder={`${customDisplayName || data.profile.login} · ${activeYearData?.year ?? 2026} Wrapped`}
                  onChange={(e) => setCustomTagline(e.target.value)}
                />
              </div>
            </div>
          </aside>
        </main>
      ) : null}

      <footer className="footer">
        <div className="footer-left">
          <Lock size={12} style={{ verticalAlign: "middle", marginRight: 5 }} />
          Privacy-first: BYO GitHub tokens are never stored, cached, or logged.
        </div>

        <div className="footer-credit">
          <span>
            Created by{" "}
            <a
              href="https://usman-psi.vercel.app"
              target="_blank"
              rel="noreferrer"
              className="footer-author"
            >
              Usman Shehu Ahmad
            </a>{" "}
            ·{" "}
            <a
              href="https://github.com/ushcodex"
              target="_blank"
              rel="noreferrer"
            >
              @ushcodex
            </a>
          </span>
          <a
            href="https://usman-psi.vercel.app"
            target="_blank"
            rel="noreferrer"
            className="portfolio-btn"
          >
            Visit my portfolio ↗
          </a>
        </div>

        <div className="footer-right">
          <a
            href="https://github.com/ushcodex/2026-github-wrapped"
            target="_blank"
            rel="noreferrer"
          >
            Open-source template
          </a>{" "}
          · Built on{" "}
          <a
            href="https://github.com/remotion-dev/github-unwrapped"
            target="_blank"
            rel="noreferrer"
          >
            remotion-dev/github-unwrapped
          </a>
        </div>
      </footer>
    </div>
  );
};
