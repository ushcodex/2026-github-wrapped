import { ThreeCanvas } from "@remotion/three";
import { useThree } from "@react-three/fiber";
import React, { useLayoutEffect, useMemo } from "react";
import {
  AbsoluteFill,
  Audio,
  Img,
  Sequence,
  interpolate,
  spring,
  staticFile,
  useCurrentFrame,
  useVideoConfig,
} from "remotion";
import { z } from "zod";
import { PlanetEnum, type Rocket, rocketSchema } from "../../src/config";
import { computeMultiYearSummary } from "../../src/lib/archetype";
import { Planet3DContent } from "../Three/Planet3D";
import { Starfield3DContent } from "../Three/Starfield3D";
import { PLANET_PALETTES, ROCKET_PALETTES } from "../Three/theme-palettes";
import { injectFont } from "../font";

injectFont();

export const MULTI_YEAR_FPS = 30;
export const MULTI_YEAR_DURATION_FRAMES = 540; // 18 seconds @ 30fps

const ACT1_END = 150; // 5s intro
const ACT2_END = 390; // 8s 3D monolith comparison

export const multiYearItemSchema = z.object({
  year: z.number().int(),
  subtitle: z.string(),
  rocket: rocketSchema,
  planet: PlanetEnum,
  totalContributions: z.number(),
  longestStreak: z.number(),
  totalPullRequests: z.number(),
  starsGiven: z.number(),
  topLanguage: z.string(),
});

export const multiYearReelSchema = z.object({
  login: z.string(),
  displayName: z.string(),
  avatarUrl: z.string().optional(),
  outroUrl: z.string().optional(),
  enable3D: z.boolean().default(true),
  rocket: rocketSchema.default("blue"),
  archetypeTitle: z.string().default("Code Explorer"),
  archetypeTagline: z.string().default(""),
  years: z.array(multiYearItemSchema).min(2).max(5),
});

export type MultiYearReelProps = z.infer<typeof multiYearReelSchema>;

const SOUNDTRACK_BY_ROCKET: Record<Rocket, string> = {
  blue: "blue_theme_music/blue_theme_music_56.mp3",
  orange: "red_theme_music/red_theme_music_56.mp3",
  yellow: "gold_theme_music/gold_theme_music_56.mp3",
};

const getOrbitalPositions = (count: number): [number, number, number][] => {
  if (count === 2) {
    return [
      [-4.4, -0.4, -2.5],
      [4.4, 0.4, -2.5],
    ];
  }
  if (count === 3) {
    return [
      [-4.6, -3.1, -2.2],
      [0, 3.6, -2.9],
      [4.6, -3.1, -2.2],
    ];
  }
  return Array.from({ length: count }, (_, i) => {
    const t = i / (count - 1);
    const angle = Math.PI * (0.12 + t * 0.76);
    const radiusX = 5.4;
    const radiusY = 3.2;
    return [
      Math.cos(Math.PI - angle) * radiusX,
      Math.sin(angle) * radiusY - 0.6,
      -2.6 - (i % 2) * 0.6,
    ];
  });
};

const ReelCameraRig: React.FC = () => {
  const frame = useCurrentFrame();
  const { camera } = useThree();

  let x = 0;
  let y = 0.6;
  let z = 14;

  if (frame < ACT1_END) {
    x = interpolate(frame, [0, ACT1_END], [-0.8, 0.4], {
      extrapolateLeft: "clamp",
      extrapolateRight: "clamp",
    });
    y = interpolate(frame, [0, ACT1_END], [1.9, 0.4], {
      extrapolateLeft: "clamp",
      extrapolateRight: "clamp",
    });
    z = interpolate(frame, [0, ACT1_END], [16.5, 11.8], {
      extrapolateLeft: "clamp",
      extrapolateRight: "clamp",
    });
  } else if (frame < ACT2_END) {
    const p = (frame - ACT1_END) / (ACT2_END - ACT1_END);
    x = interpolate(p, [0, 1], [-2.8, 2.6]);
    y = interpolate(p, [0, 1], [3.5, 2.1]);
    z = interpolate(p, [0, 1], [14.8, 12.6]);
  } else {
    const p = (frame - ACT2_END) / (MULTI_YEAR_DURATION_FRAMES - ACT2_END);
    x = interpolate(p, [0, 1], [2.6, 0]);
    y = interpolate(p, [0, 1], [2.1, 1.1]);
    z = interpolate(p, [0, 1], [12.6, 15.2]);
  }

  useLayoutEffect(() => {
    camera.position.set(x, y, z);
    camera.lookAt(0, 0, 0);
    camera.updateProjectionMatrix();
  }, [camera, x, y, z]);

  return null;
};

export const MultiYearReel: React.FC<MultiYearReelProps> = ({
  login,
  displayName,
  avatarUrl,
  outroUrl,
  enable3D = true,
  rocket = "blue",
  archetypeTitle,
  archetypeTagline,
  years,
}) => {
  const frame = useCurrentFrame();
  const { fps, width, height, durationInFrames } = useVideoConfig();
  const palette = ROCKET_PALETTES[rocket];

  const sortedYears = useMemo(
    () => [...years].sort((a, b) => a.year - b.year),
    [years],
  );

  const summary = useMemo(
    () => computeMultiYearSummary(sortedYears),
    [sortedYears],
  );

  const maxContributions = useMemo(
    () => Math.max(1, ...sortedYears.map((y) => y.totalContributions)),
    [sortedYears],
  );

  const orbitalPositions = useMemo(
    () => getOrbitalPositions(sortedYears.length),
    [sortedYears.length],
  );

  const spread = 6.2 / Math.max(sortedYears.length - 1, 1);
  const barWidth = sortedYears.length <= 3 ? 1.45 : sortedYears.length === 4 ? 1.15 : 0.92;

  const act1Opacity = interpolate(
    frame,
    [0, 16, ACT1_END - 20, ACT1_END],
    [0, 1, 1, 0],
    { extrapolateLeft: "clamp", extrapolateRight: "clamp" },
  );
  const act1CardIn = spring({
    fps,
    frame,
    delay: 8,
    durationInFrames: 32,
    config: { damping: 16, mass: 0.8 },
  });

  const act2Opacity = interpolate(
    frame,
    [ACT1_END - 6, ACT1_END + 18, ACT2_END - 18, ACT2_END],
    [0, 1, 1, 0],
    { extrapolateLeft: "clamp", extrapolateRight: "clamp" },
  );

  const act3Opacity = interpolate(
    frame,
    [ACT2_END - 6, ACT2_END + 20],
    [0, 1],
    { extrapolateLeft: "clamp", extrapolateRight: "clamp" },
  );
  const act3CardIn = spring({
    fps,
    frame: Math.max(0, frame - ACT2_END),
    delay: 6,
    durationInFrames: 32,
    config: { damping: 18 },
  });

  const show3DBars = frame >= ACT1_END - 10;
  const growthText =
    summary.yoyGrowthPct >= 0
      ? `+${summary.yoyGrowthPct}%`
      : `${summary.yoyGrowthPct}%`;

  return (
    <AbsoluteFill
      style={{
        background: `radial-gradient(circle at 50% 35%, #161844 0%, #06091f 62%, #02030d 100%)`,
        fontFamily: "Mona Sans",
      }}
    >
      <Audio
        src={staticFile(SOUNDTRACK_BY_ROCKET[rocket])}
        volume={(f) =>
          interpolate(
            f,
            [Math.max(0, durationInFrames - 45), durationInFrames],
            [0.85, 0],
            { extrapolateLeft: "clamp", extrapolateRight: "clamp" },
          )
        }
      />
      <Sequence from={ACT1_END - 10}>
        <Audio src={staticFile("first-whoosh.mp3")} volume={0.45} />
      </Sequence>
      <Sequence from={ACT2_END - 10}>
        <Audio src={staticFile("landing.mp3")} startFrom={160} volume={0.5} />
      </Sequence>

      {enable3D ? (
        <ThreeCanvas
          width={width}
          height={height}
          camera={{ position: [0, 1.5, 16], fov: 48 }}
          gl={{ antialias: true, alpha: true, preserveDrawingBuffer: true }}
        >
          <ReelCameraRig />
          <ambientLight intensity={0.52} color="#cbd5e1" />
          <directionalLight position={[8, 14, 10]} intensity={2.0} color="#ffffff" />
          <pointLight position={[-7, 4, 4]} intensity={1.9} color={palette.primary} />
          <pointLight position={[7, 4, 4]} intensity={1.9} color="#facc15" />

          <Starfield3DContent
            rocket={rocket}
            starCount={1200}
            speedMultiplier={frame < ACT1_END ? 1.2 : 0.75}
            warpFactor={
              frame > ACT1_END - 20 && frame < ACT1_END + 10 ? 1.4 : 0.1
            }
            seedPrefix="multi-year-reel"
          />

          {!show3DBars &&
            sortedYears.map((y, idx) => (
              <Planet3DContent
                key={y.year}
                planet={y.planet}
                position={orbitalPositions[idx]}
                radius={sortedYears.length >= 4 ? 0.92 : 1.15}
                withRing
                speedMultiplier={0.9 + idx * 0.18}
              />
            ))}

          {show3DBars && (
            <group position={[0, -0.35, 0]}>
              <mesh position={[0, -2.15, 0]}>
                <boxGeometry args={[10.8, 0.32, 4.2]} />
                <meshStandardMaterial
                  color="#0b1029"
                  metalness={0.82}
                  roughness={0.25}
                  emissive="#1e293b"
                  emissiveIntensity={0.25}
                />
              </mesh>
              {sortedYears.map((y, idx) => {
                const p = PLANET_PALETTES[y.planet];
                const barGrow = spring({
                  fps,
                  frame: Math.max(0, frame - ACT1_END),
                  delay: 8 + idx * 14,
                  durationInFrames: 42,
                  config: { damping: 14, mass: 0.7 },
                });
                const xPos = (idx - (sortedYears.length - 1) / 2) * spread;
                const targetH =
                  0.65 + (y.totalContributions / maxContributions) * 3.45;
                const h = Math.max(0.12, targetH * barGrow);

                return (
                  <group key={y.year} position={[xPos, 0, 0]}>
                    <mesh position={[0, h / 2 - 2.0, 0]}>
                      <boxGeometry args={[barWidth, h, barWidth]} />
                      <meshStandardMaterial
                        color={p.primary}
                        emissive={p.emissive}
                        emissiveIntensity={0.55}
                        metalness={0.35}
                        roughness={0.22}
                      />
                    </mesh>
                    <Planet3DContent
                      planet={y.planet}
                      position={[0, h - 1.28, 0]}
                      radius={sortedYears.length >= 4 ? 0.38 : 0.48}
                      withRing={false}
                      speedMultiplier={1.25}
                    />
                  </group>
                );
              })}
            </group>
          )}
        </ThreeCanvas>
      ) : null}

      {/* Act 1: Intro */}
      {frame < ACT1_END && (
        <AbsoluteFill
          style={{
            justifyContent: "center",
            alignItems: "center",
            opacity: act1Opacity,
            transform: `translateY(${interpolate(act1CardIn, [0, 1], [48, 0])}px) scale(${interpolate(act1CardIn, [0, 1], [0.92, 1])})`,
          }}
        >
          <div
            style={{
              background: "rgba(8, 12, 36, 0.78)",
              border: "2px solid rgba(255, 255, 255, 0.22)",
              borderRadius: 36,
              padding: "44px 56px",
              display: "flex",
              flexDirection: "column",
              alignItems: "center",
              textAlign: "center",
              maxWidth: 880,
              boxShadow: "0 24px 80px rgba(0, 0, 0, 0.6)",
            }}
          >
            <Img
              src={avatarUrl || `https://github.com/${login}.png`}
              style={{
                width: 128,
                height: 128,
                borderRadius: 30,
                border: "3px solid rgba(255, 255, 255, 0.35)",
                marginBottom: 20,
              }}
            />
            <div
              style={{
                fontSize: 22,
                fontWeight: 700,
                letterSpacing: 4,
                color: palette.accent,
                textTransform: "uppercase",
                marginBottom: 10,
              }}
            >
              {summary.eraLabel} · {summary.firstYear}–{summary.lastYear}
            </div>
            <div
              style={{
                fontSize: 62,
                fontWeight: 900,
                color: "#ffffff",
                lineHeight: 1.08,
              }}
            >
              {displayName || login}
            </div>
            <div
              style={{
                fontSize: 26,
                fontWeight: 600,
                color: "rgba(255, 255, 255, 0.72)",
                marginTop: 8,
              }}
            >
              @{login}
            </div>
            <div
              style={{
                display: "flex",
                flexWrap: "wrap",
                justifyContent: "center",
                gap: 12,
                marginTop: 26,
              }}
            >
              {sortedYears.map((y) => {
                const p = PLANET_PALETTES[y.planet];
                return (
                  <div
                    key={y.year}
                    style={{
                      padding: "8px 22px",
                      borderRadius: 999,
                      background: "rgba(255, 255, 255, 0.08)",
                      border: `2px solid ${p.primary}`,
                      color: p.accent,
                      fontSize: 26,
                      fontWeight: 800,
                    }}
                  >
                    {y.year}
                  </div>
                );
              })}
            </div>
          </div>
        </AbsoluteFill>
      )}

      {/* Act 2: Comparison */}
      {frame >= ACT1_END - 6 && frame < ACT2_END && (
        <AbsoluteFill style={{ opacity: act2Opacity, pointerEvents: "none" }}>
          <div
            style={{
              position: "absolute",
              top: 56,
              left: 0,
              right: 0,
              textAlign: "center",
            }}
          >
            <div
              style={{
                fontSize: 22,
                fontWeight: 700,
                letterSpacing: 4,
                color: "#fde047",
                textTransform: "uppercase",
              }}
            >
              {summary.firstYear} → {summary.lastYear} Trajectory
            </div>
            <div
              style={{
                fontSize: 58,
                fontWeight: 900,
                color: "#ffffff",
                marginTop: 6,
              }}
            >
              {growthText} Contribution Growth
            </div>
          </div>

          {/* 2D fallback bars when 3D is toggled off */}
          {!enable3D ? (
            <div
              style={{
                position: "absolute",
                left: 80,
                right: 80,
                bottom: 240,
                height: 440,
                display: "flex",
                alignItems: "flex-end",
                justifyContent: "space-around",
                gap: 24,
              }}
            >
              {sortedYears.map((y, idx) => {
                const p = PLANET_PALETTES[y.planet];
                const barGrow = spring({
                  fps,
                  frame: Math.max(0, frame - ACT1_END),
                  delay: 8 + idx * 14,
                  durationInFrames: 42,
                  config: { damping: 14 },
                });
                const h = Math.max(
                  28,
                  (y.totalContributions / maxContributions) * 380 * barGrow,
                );
                return (
                  <div
                    key={y.year}
                    style={{
                      width: 110,
                      height: h,
                      borderRadius: 20,
                      background: `linear-gradient(180deg, ${p.accent} 0%, ${p.primary} 100%)`,
                      boxShadow: `0 0 36px ${p.emissive}66`,
                    }}
                  />
                );
              })}
            </div>
          ) : null}

          <div
            style={{
              position: "absolute",
              left: 56,
              right: 56,
              bottom: 52,
              display: "flex",
              gap: 14,
            }}
          >
            {sortedYears.map((y, idx) => {
              const p = PLANET_PALETTES[y.planet];
              const countProgress = interpolate(
                frame - ACT1_END,
                [12 + idx * 10, 62 + idx * 10],
                [0, 1],
                { extrapolateLeft: "clamp", extrapolateRight: "clamp" },
              );
              const isPeak = y.year === summary.peakYear;
              return (
                <div
                  key={y.year}
                  style={{
                    flex: 1,
                    background: "rgba(6, 10, 30, 0.84)",
                    border: `2px solid ${isPeak ? "#facc15" : "rgba(255,255,255,0.16)"}`,
                    borderRadius: 22,
                    padding: "16px 12px",
                    textAlign: "center",
                  }}
                >
                  <div
                    style={{
                      fontSize: 20,
                      fontWeight: 800,
                      color: isPeak ? "#fde047" : p.accent,
                    }}
                  >
                    {y.year} {isPeak ? "★" : ""}
                  </div>
                  <div
                    style={{
                      fontSize: sortedYears.length >= 5 ? 32 : 40,
                      fontWeight: 900,
                      color: "#ffffff",
                      marginTop: 2,
                    }}
                  >
                    {Math.round(y.totalContributions * countProgress)}
                  </div>
                  <div
                    style={{
                      fontSize: 15,
                      color: "rgba(255,255,255,0.68)",
                      marginTop: 4,
                      whiteSpace: "nowrap",
                      overflow: "hidden",
                      textOverflow: "ellipsis",
                    }}
                  >
                    {y.topLanguage}
                  </div>
                </div>
              );
            })}
          </div>
        </AbsoluteFill>
      )}

      {/* Act 3: Finale Summary & Archetype */}
      {frame >= ACT2_END - 6 && (
        <AbsoluteFill
          style={{
            justifyContent: "center",
            alignItems: "center",
            opacity: act3Opacity,
            transform: `translateY(${interpolate(act3CardIn, [0, 1], [40, 0])}px)`,
          }}
        >
          <div
            style={{
              width: 900,
              background: "rgba(6, 10, 30, 0.88)",
              border: "2px solid rgba(255, 255, 255, 0.22)",
              borderRadius: 34,
              padding: "46px 52px",
              boxShadow: "0 24px 80px rgba(0, 0, 0, 0.65)",
              textAlign: "center",
            }}
          >
            <div
              style={{
                display: "inline-block",
                padding: "8px 22px",
                borderRadius: 999,
                background: "rgba(250, 204, 21, 0.16)",
                border: "1.5px solid rgba(250, 204, 21, 0.55)",
                color: "#fde047",
                fontSize: 22,
                fontWeight: 800,
                letterSpacing: 2,
                textTransform: "uppercase",
                marginBottom: 16,
              }}
            >
              {archetypeTitle}
            </div>
            <div
              style={{
                fontSize: 52,
                fontWeight: 900,
                color: "#ffffff",
                lineHeight: 1.1,
              }}
            >
              {summary.totalContributions.toLocaleString()} Total Contributions
            </div>
            {archetypeTagline ? (
              <div
                style={{
                  fontSize: 24,
                  color: "rgba(255, 255, 255, 0.72)",
                  marginTop: 12,
                  marginBottom: 30,
                }}
              >
                {archetypeTagline}
              </div>
            ) : (
              <div style={{ height: 28 }} />
            )}

            <div
              style={{
                display: "grid",
                gridTemplateColumns: "1fr 1fr 1fr",
                gap: 18,
                marginBottom: 34,
              }}
            >
              <div
                style={{
                  background: "rgba(255,255,255,0.06)",
                  borderRadius: 20,
                  padding: "20px 16px",
                }}
              >
                <div style={{ fontSize: 40, fontWeight: 900, color: "#38bdf8" }}>
                  {summary.totalPullRequests}
                </div>
                <div style={{ fontSize: 18, color: "rgba(255,255,255,0.72)" }}>
                  Pull Requests
                </div>
              </div>
              <div
                style={{
                  background: "rgba(255,255,255,0.06)",
                  borderRadius: 20,
                  padding: "20px 16px",
                }}
              >
                <div style={{ fontSize: 40, fontWeight: 900, color: "#fb923c" }}>
                  {summary.bestStreak}d
                </div>
                <div style={{ fontSize: 18, color: "rgba(255,255,255,0.72)" }}>
                  Best Streak
                </div>
              </div>
              <div
                style={{
                  background: "rgba(255,255,255,0.06)",
                  borderRadius: 20,
                  padding: "20px 16px",
                }}
              >
                <div style={{ fontSize: 40, fontWeight: 900, color: "#facc15" }}>
                  {summary.peakYear}
                </div>
                <div style={{ fontSize: 18, color: "rgba(255,255,255,0.72)" }}>
                  Peak Year
                </div>
              </div>
            </div>

            <div
              style={{
                paddingTop: 22,
                borderTop: "1px solid rgba(255,255,255,0.14)",
                display: "flex",
                justifyContent: "space-between",
                alignItems: "center",
              }}
            >
              <div style={{ textAlign: "left" }}>
                <div style={{ fontSize: 28, fontWeight: 800, color: "#ffffff" }}>
                  {displayName || login}
                </div>
                <div style={{ fontSize: 20, fontWeight: 600, color: "#93c5fd" }}>
                  {outroUrl?.trim() || `github.com/${login}`}
                </div>
              </div>
              <div
                style={{
                  fontSize: 22,
                  fontWeight: 800,
                  color: palette.accent,
                }}
              >
                {summary.firstYear}–{summary.lastYear}
              </div>
            </div>
          </div>
        </AbsoluteFill>
      )}
    </AbsoluteFill>
  );
};
