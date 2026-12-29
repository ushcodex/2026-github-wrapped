import { execFileSync } from "node:child_process";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { bundle } from "@remotion/bundler";
import {
  renderMedia,
  renderStill,
  selectComposition,
} from "@remotion/renderer";
import type { CompositionParameters } from "../src/config";
import type { TrilogyProps } from "../remotion/Trilogy/TrilogyMain";

type GlRenderer = "angle" | "swangle";

const detectBrowserExecutable = (): string | undefined => {
  if (process.env.CHROME_PATH && fs.existsSync(process.env.CHROME_PATH)) {
    return process.env.CHROME_PATH;
  }
  const candidates = [
    "C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe",
    "C:\\Program Files (x86)\\Google\\Chrome\\Application\\chrome.exe",
    "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome",
    "/usr/bin/google-chrome",
    "/usr/bin/chromium",
    "/usr/bin/chromium-browser",
  ];
  return candidates.find((p) => fs.existsSync(p));
};

const BROWSER_EXECUTABLE = detectBrowserExecutable();

const userFlagIdx = process.argv.indexOf("--user");
const USER =
  (userFlagIdx !== -1 && process.argv[userFlagIdx + 1]
    ? process.argv[userFlagIdx + 1].trim()
    : "") ||
  process.env.GITHUB_USERNAME?.trim() ||
  "octocat";

const yearsFlagIdx = process.argv.indexOf("--years");
const YEARS =
  yearsFlagIdx !== -1 && process.argv[yearsFlagIdx + 1]
    ? process.argv[yearsFlagIdx + 1]
        .split(",")
        .map((y) => Number(y.trim()))
        .filter((y) => Number.isInteger(y))
    : [2024, 2025, 2026];

const TIMEOUT_MS = 120_000;

const rootDir = process.cwd();
const dataDir = path.join(rootDir, "data");
const outputDir = path.join(rootDir, "output");
const previewsDir = path.join(outputDir, "previews");
const trilogyPartsDir = path.join(outputDir, "trilogy-parts");

const args = new Set(process.argv.slice(2));
const previewsOnly = args.has("--previews-only");
const yearsOnly = args.has("--years-only");
const trilogyPreviewsOnly = args.has("--trilogy-previews-only");
const trilogyOnly = args.has("--trilogy-only");

const yearFlagIdx = process.argv.indexOf("--year");
const specificYear =
  yearFlagIdx !== -1 && process.argv[yearFlagIdx + 1]
    ? Number(process.argv[yearFlagIdx + 1])
    : null;

const probeYearIdx = process.argv.indexOf("--probe-year");
const probeYear =
  probeYearIdx !== -1 && process.argv[probeYearIdx + 1]
    ? Number(process.argv[probeYearIdx + 1])
    : null;

const readJson = <T>(filePath: string): T => {
  return JSON.parse(fs.readFileSync(filePath, "utf-8")) as T;
};

const cleanupTempDirs = (includeRemotion = false) => {
  const tmp = os.tmpdir();
  try {
    for (const entry of fs.readdirSync(tmp)) {
      if (
        entry.startsWith("puppeteer_dev_chrome_profile-") ||
        (includeRemotion && entry.startsWith("remotion-"))
      ) {
        fs.rmSync(path.join(tmp, entry), { recursive: true, force: true });
      }
    }
  } catch {
    // ignore locked temp items
  }
};

const probeDurationSeconds = (mp4Path: string): number => {
  const out = execFileSync(
    "ffprobe",
    [
      "-v",
      "error",
      "-show_entries",
      "format=duration",
      "-of",
      "default=noprint_wrappers=1:nokey=1",
      mp4Path,
    ],
    { encoding: "utf-8" },
  ).trim();
  return Number(out);
};

const createBundle = async () => {
  cleanupTempDirs(true);
  console.log("Bundling Remotion project...");
  const serveUrl = await bundle({
    entryPoint: path.join(rootDir, "remotion", "index.ts"),
  });
  console.log("Bundle ready.");
  return serveUrl;
};

const withBundle = async <T>(
  fn: (serveUrl: string) => Promise<T>,
): Promise<T> => {
  const serveUrl = await createBundle();
  try {
    return await fn(serveUrl);
  } finally {
    fs.rmSync(serveUrl, { recursive: true, force: true });
  }
};

const detectWorkingGl = async (
  serveUrl: string,
  props: CompositionParameters,
): Promise<GlRenderer> => {
  const comp = await selectComposition({
    serveUrl,
    id: "Main",
    inputProps: props,
    browserExecutable: BROWSER_EXECUTABLE,
    timeoutInMilliseconds: TIMEOUT_MS,
  });

  const testOut = path.join(previewsDir, "_gl-probe.png");
  for (const gl of ["angle", "swangle"] as GlRenderer[]) {
    try {
      await renderStill({
        composition: comp,
        serveUrl,
        output: testOut,
        inputProps: props,
        frame: 85,
        browserExecutable: BROWSER_EXECUTABLE,
        chromiumOptions: { gl },
        timeoutInMilliseconds: TIMEOUT_MS,
      });
      fs.rmSync(testOut, { force: true });
      console.log(`WebGL renderer selected: ${gl}`);
      return gl;
    } catch (err) {
      console.warn(`WebGL '${gl}' failed probe:`, (err as Error).message);
    }
  }
  throw new Error("Both 'angle' and 'swangle' WebGL renderers failed.");
};

const renderMainPreviews = async (
  serveUrl: string,
  gl: GlRenderer,
  props: CompositionParameters,
) => {
  fs.mkdirSync(previewsDir, { recursive: true });
  const comp = await selectComposition({
    serveUrl,
    id: "Main",
    inputProps: props,
    browserExecutable: BROWSER_EXECUTABLE,
    timeoutInMilliseconds: TIMEOUT_MS,
  });

  const END_SCENE_DURATION = 225;
  const CONTRIBUTIONS_SCENE_DURATION = 225;
  const CONTRIBUTIONS_SCENE_EXIT_TRANSITION = 30;

  const contribStart =
    comp.durationInFrames -
    (END_SCENE_DURATION - CONTRIBUTIONS_SCENE_EXIT_TRANSITION) -
    CONTRIBUTIONS_SCENE_DURATION;
  const contribFrame = Math.max(0, contribStart + 110);
  const endFrame = Math.max(0, comp.durationInFrames - 105);

  const targets = [
    { name: "2026-opening.png", frame: 85 },
    { name: "2026-contributions-3d.png", frame: contribFrame },
    { name: "2026-endscene-3d.png", frame: endFrame },
    {
      name: "2026-endscene-cta.png",
      frame: Math.max(0, comp.durationInFrames - 30),
    },
  ];

  for (const t of targets) {
    const out = path.join(previewsDir, t.name);
    console.log(`Rendering preview ${t.name} (frame ${t.frame})...`);
    await renderStill({
      composition: comp,
      serveUrl,
      output: out,
      inputProps: props,
      frame: t.frame,
      browserExecutable: BROWSER_EXECUTABLE,
      chromiumOptions: { gl },
      timeoutInMilliseconds: TIMEOUT_MS,
    });
  }
  console.log("Main preview stills rendered to output/previews/");
};

const probeYearFrames = async (
  serveUrl: string,
  gl: GlRenderer,
  year: number,
) => {
  cleanupTempDirs(false);
  fs.mkdirSync(previewsDir, { recursive: true });
  const props = readJson<CompositionParameters>(
    path.join(dataDir, `${USER}-${year}.json`),
  );
  const comp = await selectComposition({
    serveUrl,
    id: "Main",
    inputProps: props,
    browserExecutable: BROWSER_EXECUTABLE,
    timeoutInMilliseconds: TIMEOUT_MS,
  });

  const framesToProbe = [455, 480, 520, 580, 620].filter(
    (f) => f < comp.durationInFrames,
  );
  for (const frame of framesToProbe) {
    const out = path.join(previewsDir, `_probe-${year}-${frame}.png`);
    console.log(`Probing ${year} frame ${frame}...`);
    await renderStill({
      composition: comp,
      serveUrl,
      output: out,
      inputProps: props,
      frame,
      browserExecutable: BROWSER_EXECUTABLE,
      chromiumOptions: { gl },
      timeoutInMilliseconds: TIMEOUT_MS,
    });
    fs.rmSync(out, { force: true });
    console.log(`  OK frame ${frame}`);
  }
};

const renderYearVideo = async (
  serveUrl: string,
  gl: GlRenderer,
  year: number,
) => {
  const props = readJson<CompositionParameters>(
    path.join(dataDir, `${USER}-${year}.json`),
  );
  const comp = await selectComposition({
    serveUrl,
    id: "Main",
    inputProps: props,
    browserExecutable: BROWSER_EXECUTABLE,
    timeoutInMilliseconds: TIMEOUT_MS,
  });

  const outMp4 = path.join(outputDir, `${USER}-${year}.mp4`);
  const chunksDir = path.join(outputDir, `chunks-${year}`);
  fs.mkdirSync(outputDir, { recursive: true });
  fs.mkdirSync(chunksDir, { recursive: true });

  const CHUNK_SIZE = 500;
  const totalFrames = comp.durationInFrames;
  const chunkFiles: string[] = [];

  console.log(
    `\nRendering ${year} (${totalFrames} frames @ ${comp.fps}fps in ${Math.ceil(
      totalFrames / CHUNK_SIZE,
    )} chunks, rocket=${props.rocket}, planet=${props.planet}) -> ${outMp4}`,
  );

  for (
    let start = 0, part = 0;
    start < totalFrames;
    start += CHUNK_SIZE, part++
  ) {
    const end = Math.min(totalFrames - 1, start + CHUNK_SIZE - 1);
    const chunkPath = path.join(chunksDir, `part-${part}.mp4`);
    chunkFiles.push(chunkPath);

    if (fs.existsSync(chunkPath) && fs.statSync(chunkPath).size > 10_000) {
      console.log(
        `  [${year}] Chunk ${part + 1}: frames ${start}..${end} (already rendered, skipping)`,
      );
      continue;
    }

    cleanupTempDirs(false);
    console.log(`  [${year}] Chunk ${part + 1}: frames ${start}..${end}`);
    let lastBucket = -1;
    await renderMedia({
      composition: comp,
      serveUrl,
      codec: "h264",
      crf: 18,
      imageFormat: "jpeg",
      jpegQuality: 85,
      pixelFormat: "yuv420p",
      outputLocation: chunkPath,
      inputProps: props,
      frameRange: [start, end],
      concurrency: 1,
      offthreadVideoCacheSizeInBytes: 64 * 1024 * 1024,
      browserExecutable: BROWSER_EXECUTABLE,
      chromiumOptions: { gl },
      timeoutInMilliseconds: TIMEOUT_MS,
      onProgress: ({ progress }) => {
        const bucket = Math.floor(progress * 5);
        if (bucket > lastBucket) {
          lastBucket = bucket;
          console.log(
            `    [${year} part ${part + 1}] ${Math.round(progress * 100)}%`,
          );
        }
      },
    });
  }

  const listPath = path.join(chunksDir, "concat.txt");
  fs.writeFileSync(
    listPath,
    chunkFiles.map((f) => `file '${f.replace(/'/g, "'\\''")}'`).join("\n"),
  );
  console.log(`  [${year}] Stitching ${chunkFiles.length} chunks -> ${outMp4}`);
  execFileSync(
    "ffmpeg",
    [
      "-y",
      "-f",
      "concat",
      "-safe",
      "0",
      "-i",
      listPath,
      "-c:v",
      "copy",
      "-c:a",
      "aac",
      "-b:a",
      "192k",
      "-movflags",
      "+faststart",
      outMp4,
    ],
    { stdio: "inherit" },
  );
  fs.rmSync(chunksDir, { recursive: true, force: true });
  console.log(`Finished ${outMp4}`);
};

const renderTrilogyPreviews = async (
  serveUrl: string,
  gl: GlRenderer,
  trilogyProps: TrilogyProps,
) => {
  fs.mkdirSync(previewsDir, { recursive: true });

  const introComp = await selectComposition({
    serveUrl,
    id: "TrilogyIntro",
    inputProps: trilogyProps,
    browserExecutable: BROWSER_EXECUTABLE,
    timeoutInMilliseconds: TIMEOUT_MS,
  });
  await renderStill({
    composition: introComp,
    serveUrl,
    output: path.join(previewsDir, "trilogy-intro.png"),
    inputProps: trilogyProps,
    frame: 150,
    browserExecutable: BROWSER_EXECUTABLE,
    chromiumOptions: { gl },
    timeoutInMilliseconds: TIMEOUT_MS,
  });
  console.log("Rendered trilogy-intro.png");

  const bumperProps = { index: 2, yearData: trilogyProps.years[2] };
  const bumperComp = await selectComposition({
    serveUrl,
    id: "TrilogyBumper",
    inputProps: bumperProps,
    browserExecutable: BROWSER_EXECUTABLE,
    timeoutInMilliseconds: TIMEOUT_MS,
  });
  await renderStill({
    composition: bumperComp,
    serveUrl,
    output: path.join(previewsDir, "trilogy-bumper.png"),
    inputProps: bumperProps,
    frame: 75,
    browserExecutable: BROWSER_EXECUTABLE,
    chromiumOptions: { gl },
    timeoutInMilliseconds: TIMEOUT_MS,
  });
  console.log("Rendered trilogy-bumper.png");

  const finaleComp = await selectComposition({
    serveUrl,
    id: "TrilogyFinale",
    inputProps: trilogyProps,
    browserExecutable: BROWSER_EXECUTABLE,
    timeoutInMilliseconds: TIMEOUT_MS,
  });
  await renderStill({
    composition: finaleComp,
    serveUrl,
    output: path.join(previewsDir, "trilogy-finale.png"),
    inputProps: trilogyProps,
    frame: Math.max(0, finaleComp.durationInFrames - 120),
    browserExecutable: BROWSER_EXECUTABLE,
    chromiumOptions: { gl },
    timeoutInMilliseconds: TIMEOUT_MS,
  });
  console.log("Rendered trilogy-finale.png");
};

const renderSegment = async ({
  serveUrl,
  gl,
  id,
  inputProps,
  outPath,
  label,
}: {
  serveUrl: string;
  gl: GlRenderer;
  id: string;
  inputProps: Record<string, unknown>;
  outPath: string;
  label: string;
}) => {
  cleanupTempDirs(false);
  const comp = await selectComposition({
    serveUrl,
    id,
    inputProps,
    browserExecutable: BROWSER_EXECUTABLE,
    timeoutInMilliseconds: TIMEOUT_MS,
  });
  console.log(
    `Rendering 60fps segment [${label}] (${comp.durationInFrames} frames) -> ${outPath}`,
  );
  let lastBucket = -1;
  await renderMedia({
    composition: comp,
    serveUrl,
    codec: "h264",
    crf: 18,
    imageFormat: "jpeg",
    jpegQuality: 85,
    pixelFormat: "yuv420p",
    outputLocation: outPath,
    inputProps,
    concurrency: 1,
    offthreadVideoCacheSizeInBytes: 64 * 1024 * 1024,
    browserExecutable: BROWSER_EXECUTABLE,
    chromiumOptions: { gl },
    timeoutInMilliseconds: TIMEOUT_MS,
    onProgress: ({ progress }) => {
      const bucket = Math.floor(progress * 4);
      if (bucket > lastBucket) {
        lastBucket = bucket;
        console.log(`  [${label}] ${Math.round(progress * 100)}%`);
      }
    },
  });
};

const renderTrilogyVideo = async (
  serveUrl: string,
  gl: GlRenderer,
  trilogyProps: TrilogyProps,
) => {
  fs.mkdirSync(trilogyPartsDir, { recursive: true });

  // Ensure all 3 yearly MP4s exist and update exact durations in trilogy.json
  const updatedYears = trilogyProps.years.map((y) => {
    const mp4 = path.join(outputDir, `${USER}-${y.year}.mp4`);
    if (!fs.existsSync(mp4)) {
      throw new Error(`Missing rendered year video: ${mp4}`);
    }
    return {
      ...y,
      durationInSeconds: Number(probeDurationSeconds(mp4).toFixed(3)),
    };
  });
  const updatedTrilogy: TrilogyProps = { ...trilogyProps, years: updatedYears };
  fs.writeFileSync(
    path.join(dataDir, `${USER}-trilogy.json`),
    JSON.stringify(updatedTrilogy, null, 2),
  );

  const introMp4 = path.join(trilogyPartsDir, "intro.mp4");
  const finaleMp4 = path.join(trilogyPartsDir, "finale.mp4");

  await renderSegment({
    serveUrl,
    gl,
    id: "TrilogyIntro",
    inputProps: updatedTrilogy,
    outPath: introMp4,
    label: "Intro",
  });

  const orderedInputs: string[] = [introMp4];
  for (let i = 0; i < updatedYears.length; i++) {
    const y = updatedYears[i];
    const bumperMp4 = path.join(trilogyPartsDir, `bumper-${y.year}.mp4`);
    await renderSegment({
      serveUrl,
      gl,
      id: "TrilogyBumper",
      inputProps: { index: i, yearData: y },
      outPath: bumperMp4,
      label: `Bumper ${y.year}`,
    });
    orderedInputs.push(bumperMp4);
    orderedInputs.push(path.join(outputDir, `${USER}-${y.year}.mp4`));
  }

  await renderSegment({
    serveUrl,
    gl,
    id: "TrilogyFinale",
    inputProps: updatedTrilogy,
    outPath: finaleMp4,
    label: "Finale",
  });
  orderedInputs.push(finaleMp4);

  const firstY = YEARS[0] ?? 2024;
  const lastY = YEARS[YEARS.length - 1] ?? firstY;
  const finalOut = path.join(outputDir, `${USER}-trilogy-${firstY}-${lastY}.mp4`);
  console.log(`\nStitching ${orderedInputs.length} clips into 60fps Trilogy -> ${finalOut}`);

  const ffArgs: string[] = ["-y"];
  for (const p of orderedInputs) {
    ffArgs.push("-i", p);
  }

  const filterParts: string[] = [];
  const concatLabels: string[] = [];
  for (let i = 0; i < orderedInputs.length; i++) {
    filterParts.push(
      `[${i}:v]fps=60,scale=1080:1080,setsar=1,format=yuv420p[v${i}]`,
    );
    filterParts.push(
      `[${i}:a]aresample=48000,aformat=sample_fmts=fltp:channel_layouts=stereo[a${i}]`,
    );
    concatLabels.push(`[v${i}][a${i}]`);
  }
  filterParts.push(
    `${concatLabels.join("")}concat=n=${orderedInputs.length}:v=1:a=1[v][a]`,
  );

  ffArgs.push(
    "-filter_complex",
    filterParts.join(";"),
    "-map",
    "[v]",
    "-map",
    "[a]",
    "-c:v",
    "libx264",
    "-crf",
    "18",
    "-preset",
    "medium",
    "-pix_fmt",
    "yuv420p",
    "-c:a",
    "aac",
    "-b:a",
    "192k",
    "-movflags",
    "+faststart",
    finalOut,
  );

  execFileSync("ffmpeg", ffArgs, { stdio: "inherit" });
  console.log(`Finished ${finalOut}`);
  fs.rmSync(trilogyPartsDir, { recursive: true, force: true });
};

const main = async () => {
  const latestYear = YEARS[YEARS.length - 1] ?? 2026;
  const latestPropsPath = path.join(dataDir, `${USER}-${latestYear}.json`);
  const trilogyPropsPath = path.join(dataDir, `${USER}-trilogy.json`);
  if (!fs.existsSync(latestPropsPath) || !fs.existsSync(trilogyPropsPath)) {
    console.error(
      `Missing data files for "${USER}". Run: pnpm fetch-stats -- --user ${USER} --years ${YEARS.join(",")}`,
    );
    process.exit(1);
  }
  const latestProps = readJson<CompositionParameters>(latestPropsPath);
  const trilogyProps = readJson<TrilogyProps>(trilogyPropsPath);

  if (previewsOnly) {
    await withBundle(async (serveUrl) => {
      const gl = await detectWorkingGl(serveUrl, latestProps);
      await renderMainPreviews(serveUrl, gl, latestProps);
    });
    return;
  }

  if (probeYear) {
    await withBundle(async (serveUrl) => {
      await probeYearFrames(serveUrl, "angle", probeYear);
    });
    return;
  }

  if (specificYear) {
    await withBundle(async (serveUrl) => {
      await renderYearVideo(serveUrl, "angle", specificYear);
    });
    return;
  }

  if (yearsOnly) {
    await withBundle(async (serveUrl) => {
      for (const y of YEARS) {
        await renderYearVideo(serveUrl, "angle", y);
      }
    });
    return;
  }

  if (trilogyPreviewsOnly) {
    await withBundle(async (serveUrl) => {
      await renderTrilogyPreviews(serveUrl, "angle", trilogyProps);
    });
    return;
  }

  if (trilogyOnly) {
    await withBundle(async (serveUrl) => {
      await renderTrilogyVideo(serveUrl, "angle", trilogyProps);
    });
    return;
  }

  await withBundle(async (serveUrl) => {
    const gl = await detectWorkingGl(serveUrl, latestProps);
    await renderMainPreviews(serveUrl, gl, latestProps);
    for (const y of YEARS) {
      await renderYearVideo(serveUrl, gl, y);
    }
    await renderTrilogyPreviews(serveUrl, gl, trilogyProps);
    await renderTrilogyVideo(serveUrl, gl, trilogyProps);
  });
};

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
