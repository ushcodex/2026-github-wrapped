import { ThreeCanvas } from "@remotion/three";
import { useThree } from "@react-three/fiber";
import React, { useLayoutEffect, useMemo } from "react";
import type { CalculateMetadataFunction } from "remotion";
import {
  AbsoluteFill,
  Audio,
  Img,
  OffthreadVideo,
  Series,
  interpolate,
  spring,
  staticFile,
  useCurrentFrame,
  useVideoConfig,
} from "remotion";
import { z } from "zod";
import { PlanetEnum, rocketSchema } from "../../src/config";
import { Planet3DContent } from "../Three/Planet3D";
import { Starfield3DContent } from "../Three/Starfield3D";
import { PLANET_PALETTES, ROCKET_PALETTES } from "../Three/theme-palettes";
import { injectFont } from "../font";

injectFont();

export const TRILOGY_FPS = 60;
export const INTRO_FRAMES = 5 * TRILOGY_FPS; // 300 frames
export const BUMPER_FRAMES = Math.round(2.5 * TRILOGY_FPS); // 150 frames
export const FINALE_FRAMES = Math.round(7.5 * TRILOGY_FPS); // 450 frames

export const trilogyYearSchema = z.object({
  year: z.number().int(),
  subtitle: z.string(),
  rocket: rocketSchema,
  planet: PlanetEnum,
  videoFile: z.string(),
  durationInSeconds: z.number(),
  totalContributions: z.number(),
  longestStreak: z.number(),
  totalPullRequests: z.number(),
  starsGiven: z.number(),
  topLanguage: z.string(),
});

export const trilogySchema = z.object({
  login: z.string(),
  displayName: z.string(),
  avatarUrl: z.string().optional(),
  outroUrl: z.string().optional(),
  years: z.array(trilogyYearSchema).min(1).max(5),
});

export const trilogyIntroSchema = trilogySchema;
export const trilogyFinaleSchema = trilogySchema;
export const trilogyBumperSchema = z.object({
  index: z.number().int().min(0),
  yearData: trilogyYearSchema,
});

export type TrilogyProps = z.infer<typeof trilogySchema>;

export const calculateTrilogyDuration = (props: TrilogyProps) => {
  const chaptersFrames = props.years.reduce((sum, y) => {
    return sum + BUMPER_FRAMES + Math.ceil(y.durationInSeconds * TRILOGY_FPS);
  }, 0);
  return INTRO_FRAMES + chaptersFrames + FINALE_FRAMES;
};

export const trilogyCalculateMetadata: CalculateMetadataFunction<
  TrilogyProps
> = ({ props }) => {
  return {
    durationInFrames: calculateTrilogyDuration(props),
    props,
  };
};

const IntroCameraRig: React.FC = () => {
  const frame = useCurrentFrame();
  const { camera } = useThree();

  const camZ = interpolate(frame, [0, INTRO_FRAMES], [16.5, 11.2], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
  });
  const camY = interpolate(frame, [0, INTRO_FRAMES], [1.8, 0.35], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
  });

  useLayoutEffect(() => {
    camera.position.set(0, camY, camZ);
    camera.lookAt(0, 0, 0);
    camera.updateProjectionMatrix();
  }, [camera, camY, camZ]);

  return null;
};

export const TrilogyIntro: React.FC<{
  readonly login: string;
  readonly displayName: string;
  readonly avatarUrl?: string;
  readonly years: TrilogyProps["years"];
}> = ({ login, displayName, avatarUrl, years }) => {
  const frame = useCurrentFrame();
  const { fps, width, height } = useVideoConfig();

  const cardIn = spring({
    fps,
    frame,
    delay: 18,
    durationInFrames: 45,
    config: { damping: 18, mass: 0.8 },
  });

  const fadeOut = interpolate(
    frame,
    [INTRO_FRAMES - 30, INTRO_FRAMES],
    [1, 0],
    { extrapolateLeft: "clamp", extrapolateRight: "clamp" },
  );

  const planetPositions: [number, number, number][] = useMemo(() => {
    const count = years.length;
    if (count === 1) return [[0, 3.6, -2.8]];
    if (count === 2) {
      return [
        [-4.5, -0.5, -2.4],
        [4.5, 0.5, -2.4],
      ];
    }
    if (count === 3) {
      return [
        [-4.6, -3.35, -2.2],
        [0, 3.75, -2.8],
        [4.6, -3.35, -2.2],
      ];
    }
    return years.map((_, i) => {
      const t = i / (count - 1);
      const angle = Math.PI * (0.12 + t * 0.76);
      return [
        Math.cos(Math.PI - angle) * 5.2,
        Math.sin(angle) * 3.1 - 0.5,
        -2.5 - (i % 2) * 0.5,
      ];
    });
  }, [years]);

  return (
    <AbsoluteFill
      style={{
        background:
          "radial-gradient(circle at 50% 35%, #111842 0%, #05071b 65%, #02030d 100%)",
        opacity: fadeOut,
      }}
    >
      <Audio src={staticFile("rocket-launch.mp3")} volume={0.55} />
      <ThreeCanvas
        width={width}
        height={height}
        camera={{ position: [0, 1.5, 16], fov: 50 }}
        gl={{ antialias: true, alpha: true, preserveDrawingBuffer: true }}
      >
        <IntroCameraRig />
        <ambientLight intensity={0.5} color="#93c5fd" />
        <directionalLight position={[8, 12, 10]} intensity={2.0} color="#ffffff" />
        <pointLight position={[-8, -4, 4]} intensity={1.8} color="#38bdf8" />
        <pointLight position={[8, -4, 4]} intensity={1.8} color="#facc15" />
        <Starfield3DContent
          rocket="yellow"
          starCount={1500}
          speedMultiplier={1.1}
          warpFactor={interpolate(frame, [INTRO_FRAMES - 45, INTRO_FRAMES], [0, 1.4], {
            extrapolateLeft: "clamp",
            extrapolateRight: "clamp",
          })}
          seedPrefix="trilogy-intro"
        />
        {years.map((y, idx) => (
          <Planet3DContent
            key={y.year}
            planet={y.planet}
            position={planetPositions[idx]}
            radius={years.length >= 4 ? 0.95 : 1.2}
            withRing
            speedMultiplier={0.9 + idx * 0.2}
          />
        ))}
      </ThreeCanvas>

      <AbsoluteFill
        style={{
          justifyContent: "center",
          alignItems: "center",
          fontFamily: "Mona Sans",
          transform: `translateY(${interpolate(cardIn, [0, 1], [60, 0])}px) scale(${interpolate(cardIn, [0, 1], [0.92, 1])})`,
          opacity: cardIn,
        }}
      >
        <div
          style={{
            background: "rgba(8, 12, 36, 0.72)",
            backdropFilter: "blur(16px)",
            border: "2px solid rgba(255, 255, 255, 0.22)",
            borderRadius: 36,
            padding: "44px 56px",
            display: "flex",
            flexDirection: "column",
            alignItems: "center",
            boxShadow: "0 24px 80px rgba(0, 0, 0, 0.65)",
            maxWidth: 880,
            textAlign: "center",
          }}
        >
          <Img
            src={avatarUrl || `https://github.com/${login}.png`}
            style={{
              width: 132,
              height: 132,
              borderRadius: 32,
              border: "3px solid rgba(255, 255, 255, 0.35)",
              marginBottom: 22,
            }}
          />
          <div
            style={{
              fontSize: 22,
              fontWeight: 700,
              letterSpacing: 4,
              color: "#93c5fd",
              textTransform: "uppercase",
              marginBottom: 10,
            }}
          >
            {years.length === 3
              ? "GitHub Wrapped Trilogy"
              : `${years.length}-Year GitHub Evolution`}
          </div>
          <div
            style={{
              fontSize: 64,
              fontWeight: 800,
              color: "#ffffff",
              lineHeight: 1.08,
            }}
          >
            {displayName}
          </div>
          <div
            style={{
              fontSize: 28,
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
              gap: 16,
              marginTop: 28,
            }}
          >
            {years.map((y) => {
              const p = PLANET_PALETTES[y.planet];
              return (
                <div
                  key={y.year}
                  style={{
                    padding: "10px 24px",
                    borderRadius: 999,
                    background: "rgba(255, 255, 255, 0.08)",
                    border: `2px solid ${p.primary}`,
                    color: p.accent,
                    fontSize: 28,
                    fontWeight: 800,
                    letterSpacing: 1,
                  }}
                >
                  {y.year}
                </div>
              );
            })}
          </div>
        </div>
      </AbsoluteFill>
    </AbsoluteFill>
  );
};

const ROMAN_NUMERALS = ["I", "II", "III", "IV", "V"];
const CHAPTER_SOUNDS = [
  "first-whoosh.mp3",
  "second-whoosh.mp3",
  "third-whoosh.mp3",
];

export const ChapterBumper: React.FC<{
  readonly index: number;
  readonly yearData: TrilogyProps["years"][number];
}> = ({ index, yearData }) => {
  const frame = useCurrentFrame();
  const { fps, width, height } = useVideoConfig();
  const palette = ROCKET_PALETTES[yearData.rocket];

  const pop = spring({
    fps,
    frame,
    delay: 8,
    durationInFrames: 36,
    config: { damping: 16, mass: 0.7 },
  });

  const fade = interpolate(
    frame,
    [0, 18, BUMPER_FRAMES - 24, BUMPER_FRAMES],
    [0, 1, 1, 0],
    { extrapolateLeft: "clamp", extrapolateRight: "clamp" },
  );

  const warp = interpolate(
    frame,
    [0, BUMPER_FRAMES / 2, BUMPER_FRAMES],
    [1.8, 0.5, 2.2],
    { extrapolateLeft: "clamp", extrapolateRight: "clamp" },
  );

  const sfx = CHAPTER_SOUNDS[index % CHAPTER_SOUNDS.length];

  return (
    <AbsoluteFill
      style={{
        backgroundColor: "#040615",
        opacity: fade,
      }}
    >
      <Audio src={staticFile(sfx)} volume={0.65} />
      <ThreeCanvas
        width={width}
        height={height}
        camera={{ position: [0, 0, 12], fov: 55 }}
        gl={{ antialias: true, alpha: true, preserveDrawingBuffer: true }}
      >
        <ambientLight intensity={0.5} color={palette.ambient} />
        <directionalLight position={[6, 6, 8]} intensity={1.9} color="#ffffff" />
        <pointLight position={[-6, -4, 4]} intensity={1.8} color={palette.emissive} />
        <Starfield3DContent
          rocket={yearData.rocket}
          starCount={1300}
          speedMultiplier={1.6}
          warpFactor={warp}
          seedPrefix={`bumper-${yearData.year}`}
        />
        <Planet3DContent
          planet={yearData.planet}
          position={[0, 0, -4.5]}
          radius={2.6}
          withRing
          speedMultiplier={1.4}
        />
      </ThreeCanvas>

      <AbsoluteFill
        style={{
          justifyContent: "center",
          alignItems: "center",
          fontFamily: "Mona Sans",
          textAlign: "center",
          transform: `scale(${interpolate(pop, [0, 1], [0.85, 1])})`,
        }}
      >
        <div
          style={{
            background: "rgba(5, 8, 24, 0.65)",
            border: `2px solid ${palette.primary}`,
            borderRadius: 32,
            padding: "36px 64px",
            boxShadow: `0 0 60px ${palette.emissive}44`,
          }}
        >
          <div
            style={{
              fontSize: 26,
              fontWeight: 700,
              letterSpacing: 6,
              color: palette.accent,
              textTransform: "uppercase",
            }}
          >
            Chapter {ROMAN_NUMERALS[index] ?? index + 1} · {yearData.subtitle}
          </div>
          <div
            style={{
              fontSize: 148,
              fontWeight: 900,
              lineHeight: 1.0,
              marginTop: 8,
              backgroundImage: `linear-gradient(135deg, #ffffff 15%, ${palette.primary} 65%, ${palette.accent} 100%)`,
              WebkitBackgroundClip: "text",
              WebkitTextFillColor: "transparent",
            }}
          >
            {yearData.year}
          </div>
          <div
            style={{
              fontSize: 26,
              fontWeight: 600,
              color: "rgba(255, 255, 255, 0.88)",
              marginTop: 12,
            }}
          >
            {yearData.totalContributions} Contributions · Top Language: {yearData.topLanguage}
          </div>
        </div>
      </AbsoluteFill>
    </AbsoluteFill>
  );
};

const FinaleCameraRig: React.FC = () => {
  const frame = useCurrentFrame();
  const { camera } = useThree();

  const x = interpolate(frame, [0, FINALE_FRAMES], [-2.2, 1.8], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
  });
  const y = interpolate(frame, [0, FINALE_FRAMES], [3.4, 2.4], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
  });
  const z = interpolate(frame, [0, FINALE_FRAMES], [14.5, 12.2], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
  });

  useLayoutEffect(() => {
    camera.position.set(x, y, z);
    camera.lookAt(0, 0.0, 0);
    camera.updateProjectionMatrix();
  }, [camera, x, y, z]);

  return null;
};

export const TrilogyFinale: React.FC<{
  readonly login: string;
  readonly displayName: string;
  readonly outroUrl?: string;
  readonly years: TrilogyProps["years"];
}> = ({ login, displayName, outroUrl, years }) => {
  const frame = useCurrentFrame();
  const { fps, width, height } = useVideoConfig();

  const maxContributions = useMemo(() => {
    return Math.max(1, ...years.map((y) => y.totalContributions));
  }, [years]);

  const totalContribs = useMemo(
    () => years.reduce((s, y) => s + y.totalContributions, 0),
    [years],
  );
  const totalPRs = useMemo(
    () => years.reduce((s, y) => s + y.totalPullRequests, 0),
    [years],
  );
  const peakStreak = useMemo(
    () => Math.max(0, ...years.map((y) => y.longestStreak)),
    [years],
  );

  const firstContribs = Math.max(1, years[0]?.totalContributions ?? 1);
  const lastContribs = years[years.length - 1]?.totalContributions ?? firstContribs;
  const growthPct = Math.round(((lastContribs - firstContribs) / firstContribs) * 100);

  const headerIn = spring({
    fps,
    frame,
    delay: 15,
    durationInFrames: 45,
    config: { damping: 20 },
  });

  const cardIn = spring({
    fps,
    frame,
    delay: 90,
    durationInFrames: 50,
    config: { damping: 20 },
  });

  const spread = 6.4 / Math.max(years.length - 1, 1);
  const barWidth = years.length <= 3 ? 1.55 : years.length === 4 ? 1.2 : 0.96;
  const firstYear = years[0]?.year ?? 2024;
  const lastYear = years[years.length - 1]?.year ?? firstYear;

  return (
    <AbsoluteFill
      style={{
        background:
          "radial-gradient(circle at 50% 40%, #1a153a 0%, #07091f 65%, #02030c 100%)",
      }}
    >
      <Audio startFrom={150} src={staticFile("landing.mp3")} volume={0.65} />
      <ThreeCanvas
        width={width}
        height={height}
        camera={{ position: [0, 3, 12], fov: 46 }}
        gl={{ antialias: true, alpha: true, preserveDrawingBuffer: true }}
      >
        <FinaleCameraRig />
        <ambientLight intensity={0.55} color="#94a3b8" />
        <directionalLight position={[8, 16, 12]} intensity={2.1} color="#ffffff" />
        <pointLight position={[-6, 6, 4]} intensity={2.2} color="#38bdf8" />
        <pointLight position={[6, 6, 4]} intensity={2.2} color="#facc15" />

        <Starfield3DContent
          rocket="yellow"
          starCount={1400}
          speedMultiplier={0.7}
          seedPrefix="trilogy-finale"
        />

        {/* Metallic Stage Baseplate */}
        <mesh position={[0, -2.35, 0]}>
          <boxGeometry args={[11, 0.35, 4.4]} />
          <meshStandardMaterial
            color="#0b1029"
            metalness={0.8}
            roughness={0.25}
            emissive="#1e293b"
            emissiveIntensity={0.3}
          />
        </mesh>

        {/* 3D Glowing Monolith Bars for all selected years */}
        {years.map((y, idx) => {
          const p = PLANET_PALETTES[y.planet];
          const grow = spring({
            fps,
            frame,
            delay: 35 + idx * 18,
            durationInFrames: 55,
            config: { damping: 14, mass: 0.7 },
          });
          const targetH = 0.7 + (y.totalContributions / maxContributions) * 3.4;
          const h = Math.max(0.1, targetH * grow);
          const xPos =
            years.length === 1 ? 0 : (idx - (years.length - 1) / 2) * spread;

          return (
            <group key={y.year} position={[xPos, 0, 0]}>
              <mesh position={[0, h / 2 - 2.25, 0]}>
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
                position={[0, h - 1.4, 0]}
                radius={years.length >= 4 ? 0.42 : 0.52}
                withRing={false}
                speedMultiplier={1.2}
              />
            </group>
          );
        })}
      </ThreeCanvas>

      {/* Top Header */}
      <AbsoluteFill
        style={{
          alignItems: "center",
          paddingTop: 56,
          fontFamily: "Mona Sans",
          opacity: headerIn,
          transform: `translateY(${interpolate(headerIn, [0, 1], [-30, 0])}px)`,
          pointerEvents: "none",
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
          {years.length === 3 ? "3-Year Evolution" : `${years.length}-Year Evolution`} · {firstYear} → {lastYear}
        </div>
        <div
          style={{
            fontSize: 54,
            fontWeight: 900,
            color: "#ffffff",
            marginTop: 6,
          }}
        >
          {growthPct >= 0 ? `+${growthPct}%` : `${growthPct}%`} Contribution Growth
        </div>
      </AbsoluteFill>

      {/* Bottom Summary & Personal Branding Card */}
      <AbsoluteFill
        style={{
          justifyContent: "flex-end",
          alignItems: "center",
          paddingBottom: 52,
          fontFamily: "Mona Sans",
          opacity: cardIn,
          transform: `translateY(${interpolate(cardIn, [0, 1], [40, 0])}px)`,
          pointerEvents: "none",
        }}
      >
        <div
          style={{
            background: "rgba(6, 10, 30, 0.84)",
            border: "2px solid rgba(255, 255, 255, 0.2)",
            borderRadius: 28,
            padding: "26px 42px",
            width: 920,
            boxShadow: "0 20px 60px rgba(0, 0, 0, 0.65)",
          }}
        >
          <div
            style={{
              display: "flex",
              justifyContent: "space-between",
              marginBottom: 18,
              paddingBottom: 16,
              borderBottom: "1px solid rgba(255, 255, 255, 0.14)",
            }}
          >
            {years.map((y) => {
              const p = PLANET_PALETTES[y.planet];
              return (
                <div key={y.year} style={{ textAlign: "center", flex: 1 }}>
                  <div style={{ fontSize: 22, fontWeight: 700, color: p.accent }}>
                    {y.year}
                  </div>
                  <div style={{ fontSize: 38, fontWeight: 900, color: "#ffffff" }}>
                    {y.totalContributions}
                  </div>
                  <div style={{ fontSize: 16, color: "rgba(255,255,255,0.65)" }}>
                    {y.topLanguage} · {y.longestStreak}d streak
                  </div>
                </div>
              );
            })}
          </div>
          <div
            style={{
              display: "flex",
              justifyContent: "space-between",
              alignItems: "center",
            }}
          >
            <div style={{ color: "#ffffff" }}>
              <div style={{ fontSize: 28, fontWeight: 800 }}>{displayName || login}</div>
              <div style={{ fontSize: 20, color: "#93c5fd", fontWeight: 600 }}>
                {outroUrl?.trim() || `github.com/${login}`}
              </div>
            </div>
            <div style={{ display: "flex", gap: 32, textAlign: "right" }}>
              <div>
                <div style={{ fontSize: 30, fontWeight: 900, color: "#facc15" }}>
                  {totalContribs}
                </div>
                <div style={{ fontSize: 15, color: "rgba(255,255,255,0.7)" }}>
                  Total Contribs
                </div>
              </div>
              <div>
                <div style={{ fontSize: 30, fontWeight: 900, color: "#38bdf8" }}>
                  {totalPRs}
                </div>
                <div style={{ fontSize: 15, color: "rgba(255,255,255,0.7)" }}>
                  Total PRs
                </div>
              </div>
              <div>
                <div style={{ fontSize: 30, fontWeight: 900, color: "#fb923c" }}>
                  {peakStreak}d
                </div>
                <div style={{ fontSize: 15, color: "rgba(255,255,255,0.7)" }}>
                  Peak Streak
                </div>
              </div>
            </div>
          </div>
        </div>
      </AbsoluteFill>
    </AbsoluteFill>
  );
};

export const TrilogyMain: React.FC<TrilogyProps> = ({
  login,
  displayName,
  avatarUrl,
  outroUrl,
  years,
}) => {
  return (
    <AbsoluteFill style={{ backgroundColor: "#040615" }}>
      <Series>
        <Series.Sequence durationInFrames={INTRO_FRAMES}>
          <TrilogyIntro
            login={login}
            displayName={displayName}
            avatarUrl={avatarUrl}
            years={years}
          />
        </Series.Sequence>
        {years.map((y, idx) => (
          <React.Fragment key={y.year}>
            <Series.Sequence durationInFrames={BUMPER_FRAMES}>
              <ChapterBumper index={idx} yearData={y} />
            </Series.Sequence>
            <Series.Sequence
              durationInFrames={Math.ceil(y.durationInSeconds * TRILOGY_FPS)}
            >
              <OffthreadVideo src={staticFile(y.videoFile)} />
            </Series.Sequence>
          </React.Fragment>
        ))}
        <Series.Sequence durationInFrames={FINALE_FRAMES}>
          <TrilogyFinale
            login={login}
            displayName={displayName}
            outroUrl={outroUrl}
            years={years}
          />
        </Series.Sequence>
      </Series>
    </AbsoluteFill>
  );
};
