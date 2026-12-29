# GitHub Wrapped 3D Studio

An open-source, self-hostable **3D GitHub Wrapped Studio** built with **Remotion 4.0.549**, **Three.js (`@remotion/three`)**, and **in-browser MP4 export (`@remotion/web-renderer`)**.

Generate cinematic wrapped films for **any single year**, a default **3-Year Trilogy**, or a **custom 2–5 year Evolution Reel** — complete with 3D starfields, procedural planets, glowing contribution skylines, Developer Archetypes, customizable branding, and instant **1080×1920 Story Cards**.

> **Privacy-first & zero database required.** Lookup any public GitHub user instantly, or let visitors optionally supply their own token (`X-GitHub-Token` header) to include private repositories — tokens are never stored, cached, or logged.

---

## What's Added Beyond Standard GitHub Unwrapped

| Feature | Standard Unwrapped | GitHub Wrapped 3D Studio |
| --- | --- | --- |
| **Visuals** | 2D animations | **3D Three.js** starfield, `InstancedMesh` 53×7 contribution skyline & procedural ringed planets (with a 2D toggle) |
| **Year Range** | Single hardcoded year | **Dynamic picker** from account `createdAt` year — Single Year, **3-Year Trilogy**, or **2–5 Year Evolution Reel** |
| **Multi-Year Film** | None | Browser-exportable **3D Evolution Reel** (18s @ 30fps) + local **60fps Trilogy CLI** with chapter bumpers & finale |
| **Insights** | Raw stats | **Developer Archetype** engine (*Streak Titan*, *PR Catalyst*, *Midnight Architect*, *Polyglot Voyager*, etc.) + YoY growth |
| **Customization** | Fixed outro | Custom Display Name, Outro URL/Tagline, Rocket theme, Planet override, 3D toggle, Shareable URLs & README snippet |
| **Backend** | MongoDB + Lambda | Zero-DB **Vercel Node.js Functions** (`/api/stats` with 3-tier GraphQL/public fallback + CORS-safe `/api/avatar`) |
| **Client Export** | Single video | **100% browser-side** MP4 (`renderMediaOnWeb`) & 1080×1920 Story Card (`renderStillOnWeb`) via WebCodecs |

---

## Quick Start (Deploy to Vercel)

1. Click **Use this template** on GitHub to create your own repository (or fork it).
2. Import the repository into **Vercel** (auto-detected as **Vite** + Node.js Functions).
3. *(Optional, recommended)* Add a **public-read-only** `GITHUB_TOKEN` in **Project Settings → Environment Variables** (a Fine-Grained PAT with **zero** repository permissions raises public GraphQL lookup limits to 5,000 req/hr). Without it, the app automatically falls back to public contributions + REST API mode.
4. Deploy! Every push to `main` builds and publishes automatically.

> **Security note:** Never put a broad `repo`-scoped personal token in a public server's `GITHUB_TOKEN`. Visitors who want their private repositories included can enter their own token in the app's **BYO Token** drawer (sent per-request over HTTPS, `Cache-Control: no-store`).

---

## Local Development (`pnpm`)

Prerequisites: Node.js `24.x` (or `20+`) and `pnpm`.

```bash
pnpm install
pnpm dev            # Launch the Vite web studio at http://localhost:5173
pnpm remotion       # Open Remotion Studio to inspect/tweak compositions
pnpm typecheck      # Run TypeScript check across web, api, remotion, scripts
pnpm build          # Production build into dist/
```

To test the serverless `/api/*` functions locally, run `vercel dev` (using the Vercel CLI).

---

## Local 60fps Trilogy CLI Pipeline

In addition to instant client-side browser exports, you can render ultra-crisp 1080×1080 **60fps stitched Trilogies** locally using Chrome + FFmpeg:

```bash
# 1. Fetch multi-year stats (requires GITHUB_TOKEN env var or authenticated `gh` CLI)
pnpm fetch-stats -- --user <github-username> --years 2024,2025,2026

# 2. Render each year + 3D intro, chapter bumpers, finale & FFmpeg 60fps stitch
pnpm render:all -- --user <github-username> --years 2024,2025,2026
```

Rendered videos are written to `output/` (gitignored).

---

## Project Structure

```text
api/
  stats.ts                  # Zero-DB Vercel Function: 3-tier GraphQL/public multi-year stats
  avatar.ts                 # CORS-safe same-origin avatar proxy for HTML-in-canvas export
remotion/
  Main.tsx                  # Full single-year video with 3D upgrades & dynamic 56s audio fade-out
  MultiYear/MultiYearReel.tsx # Browser-exportable 2–5 year 3D Evolution Reel
  Trilogy/TrilogyMain.tsx   # 60fps multi-chapter Trilogy composition for local CLI renders
  IGStory/                  # Dynamic 1080×1920 Story Card composition
  Three/                    # Starfield3D, ContributionSkyline3D, Planet3D, theme palettes
src/
  config.ts                 # Zod schemas & composition parameter helpers
  lib/archetype.ts          # Deterministic Developer Archetype & multi-year summary engine
  lib/github-stats.ts       # Shared GraphQL (private/public) + zero-token fallback fetcher
web/src/
  App.tsx                   # Interactive Studio UI, year picker, customization & export bar
  lib/exportVideo.ts        # @remotion/web-renderer MP4 & Story Card exporter
scripts/
  fetch-user-stats.ts       # Parameterized local multi-year fetcher
  render-all.ts             # Parameterized local chunked 60fps renderer
```

---

## Upstream Attribution & Audio Licensing

- Based on [`remotion-dev/github-unwrapped`](https://github.com/remotion-dev/github-unwrapped) (incorporating the Dec 2026 `Remotion 4.0.549` client-side rendering fixes: dynamic leap-year day counts and Wheel back-face culling).
- **Audio notice:** Background music tracks (`public/*_theme_music/*_56.mp3`) originate from upstream SmartSound-licensed assets provided for the GitHub Unwrapped project. If you redistribute or monetize a fork, please verify or replace the audio tracks with music licensed for your use case.

## License

Code is released under the **MIT License**.
