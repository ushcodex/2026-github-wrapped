import {
  canRenderMediaOnWeb,
  renderMediaOnWeb,
  renderStillOnWeb,
} from "@remotion/web-renderer";
import type { ComponentType } from "react";

export type ExportProgressState = {
  progress: number;
  renderedFrames: number;
  encodedFrames: number;
  estimatedSecondsLeft: number | null;
};

function downloadBlob(blob: Blob, filename: string) {
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement("a");
  anchor.href = url;
  anchor.download = filename;
  document.body.appendChild(anchor);
  anchor.click();
  anchor.remove();
  window.setTimeout(() => URL.revokeObjectURL(url), 5000);
}

export async function checkWebExportSupport(
  width = 1080,
  height = 1080,
): Promise<{ supported: boolean; reason?: string }> {
  try {
    const result = await canRenderMediaOnWeb({
      container: "mp4",
      videoCodec: "h264",
      audioCodec: "aac",
      width,
      height,
    });
    if (!result.canRender) {
      const errorMsg =
        result.issues
          .filter((i) => i.severity === "error")
          .map((i) => i.message)
          .join(" ") ||
        "Your browser does not support in-browser H.264 MP4 encoding (WebCodecs).";
      return { supported: false, reason: errorMsg };
    }
    return { supported: true };
  } catch (err) {
    return {
      supported: false,
      reason:
        err instanceof Error
          ? err.message
          : "WebCodecs MP4 export is unavailable in this browser.",
    };
  }
}

export async function exportCompositionToMp4<
  Props extends Record<string, unknown>,
>(opts: {
  id: string;
  component: ComponentType<Props>;
  inputProps: Props;
  durationInFrames: number;
  fps: number;
  width: number;
  height: number;
  filename: string;
  signal?: AbortSignal;
  onProgress?: (state: ExportProgressState) => void;
}): Promise<void> {
  const result = await renderMediaOnWeb({
    composition: {
      id: opts.id,
      component: opts.component as ComponentType<Record<string, unknown>>,
      durationInFrames: opts.durationInFrames,
      fps: opts.fps,
      width: opts.width,
      height: opts.height,
      defaultProps: opts.inputProps as Record<string, unknown>,
    },
    inputProps: opts.inputProps as Record<string, unknown>,
    container: "mp4",
    videoCodec: "h264",
    audioCodec: "aac",
    videoBitrate: "high",
    hardwareAcceleration: "no-preference",
    allowHtmlInCanvas: true,
    delayRenderTimeoutInMilliseconds: 60_000,
    signal: opts.signal ?? null,
    onProgress: (p) => {
      opts.onProgress?.({
        progress: Math.max(0, Math.min(1, p.progress)),
        renderedFrames: p.renderedFrames,
        encodedFrames: p.encodedFrames,
        estimatedSecondsLeft:
          p.renderEstimatedTime > 0
            ? Math.max(1, Math.round(p.renderEstimatedTime / 1000))
            : null,
      });
    },
  });

  const blob = await result.getBlob();
  downloadBlob(blob, opts.filename);
}

export async function exportStoryCardImage<
  Props extends Record<string, unknown>,
>(opts: {
  id: string;
  component: ComponentType<Props>;
  inputProps: Props;
  width: number;
  height: number;
  filename: string;
  format?: "jpeg" | "png";
}): Promise<void> {
  const format = opts.format ?? "jpeg";
  const result = await renderStillOnWeb({
    frame: 0,
    composition: {
      id: opts.id,
      component: opts.component as ComponentType<Record<string, unknown>>,
      durationInFrames: 1,
      fps: 30,
      width: opts.width,
      height: opts.height,
      defaultProps: opts.inputProps as Record<string, unknown>,
    },
    inputProps: opts.inputProps as Record<string, unknown>,
    allowHtmlInCanvas: true,
    delayRenderTimeoutInMilliseconds: 30_000,
  });

  const blob = await result.blob({
    format,
    quality: format === "jpeg" ? 0.94 : undefined,
  });
  downloadBlob(blob, opts.filename);
}
