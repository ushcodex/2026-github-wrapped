# GitHub Wrapped 3D Studio

![License: MIT](https://img.shields.io/badge/license-MIT-38bdf8.svg)
![Remotion 4.0.549](https://img.shields.io/badge/Remotion-4.0.549-818cf8.svg)
![Three.js](https://img.shields.io/badge/Three.js-3D%20WebGL-000000.svg?logo=threedotjs)
![Vercel](https://img.shields.io/badge/Vercel-deployed-000000.svg?logo=vercel)
![GitHub stars](https://img.shields.io/github/stars/ushcodex/2026-github-wrapped?style=social)

An open-source, self-hostable **3D GitHub Wrapped Studio** built with **Remotion 4.0.549**, **Three.js (`@remotion/three`)**, and **in-browser MP4 export (`@remotion/web-renderer`)**.

Generate cinematic wrapped films for **a single year**, your default **3-Year Trilogy**, or a **custom 2–5 year Evolution Reel** — complete with 3D starfields, procedural ringed planets, glowing contribution skylines, Developer Archetypes, customizable branding, and instant **1080×1920 Story Cards**.

[**▶ Live Demo**](https://2026-github-wrapped.vercel.app) &nbsp;·&nbsp; [![Deploy with Vercel](https://vercel.com/button)](https://vercel.com/new/clone?repository-url=https%3A%2F%2Fgithub.com%2Fushcodex%2F2026-github-wrapped&env=GITHUB_TOKEN&envDescription=Optional%20zero-permission%20GitHub%20PAT%20for%20higher%20rate%20limits&project-name=github-wrapped-3d)

![GitHub Wrapped 3D Studio — Evolution Reel & Developer Insights](docs/screenshots/02-evolution-reel.png)

> **Privacy-first & zero database required.** Enter your GitHub username to get started instantly, or optionally supply your own token (`X-GitHub-Token` header) to include private repositories — tokens are never stored, cached, or logged.

---

## How to Make Your Own Wrapped (3 Steps)

### 1. Open the live site and enter your GitHub username
Visit **[2026-github-wrapped.vercel.app](https://2026-github-wrapped.vercel.app)**, enter your GitHub username, and click **Generate My Wrapped**. No account login or OAuth app approval is required.

![Step 1 — Enter your GitHub username](docs/screenshots/01-enter-username.png)

### 2. Pick your era (1–5 years) and customize the 3D scene
The Studio automatically detects your account's `createdAt` year so you can choose a **3-Year Trilogy** (default), a **Single Year**, or a **Custom Era (2–5 years)**. Tweak the rocket theme, planet surface, 3D Three.js toggle, display name, and outro tagline with live preview.

![Step 2 — Single-year video preview and customization controls](docs/screenshots/03-single-year.png)

### 3. Export MP4 video, Story Card, or share your link
Export **1080×1080 H.264+AAC MP4** videos (current year or full Evolution Reel) and a **1080×1920 Story Card** directly in your browser using `@remotion/web-renderer` (WebCodecs) — your rendered media never leaves your device.

![Step 3 — 1080x1920 Story Card preview and export bar](docs/screenshots/04-story-card.png)

<details>
<summary><strong>Include private repositories (optional BYO token)</strong></summary>

Click **Include Private Repos (BYO Token)** below the username input and paste a personal GitHub token (`read:user`, `repo`). It is sent over HTTPS via the `X-GitHub-Token` header for that single request only (`Cache-Control: no-store, private`) and is never stored, logged, or cached.

</details>

<details>
<summary><strong>Mobile view</strong></summary>

<img src="docs/screenshots/05-mobile.png" alt="Mobile view of GitHub Wrapped 3D Studio" width="320" />

</details>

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

## Quick Start (Deploy Your Own on Vercel)

1. Click **Deploy with Vercel** above (or **Use this template** on GitHub to create your own repo).
2. *(Optional, recommended)* Add a **public-read-only** `GITHUB_TOKEN` in **Project Settings → Environment Variables** (a Fine-Grained PAT with **zero** repository permissions raises public GraphQL lookup limits to 5,000 req/hr). Without it, the app automatically falls back to public contributions + REST API mode.
3. Deploy! Every push to `main` builds and publishes automatically.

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
docs/screenshots/           # Step-by-step live UI screenshots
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

## Author

Created by **Usman Shehu Ahmad**, chemical engineer and systems builder.

- Portfolio: [usman-psi.vercel.app](https://usman-psi.vercel.app)
- GitHub: [@ushcodex](https://github.com/ushcodex)

If this helped you, a ⭐ helps others find it.

## License

Code is released under the **MIT License**.
