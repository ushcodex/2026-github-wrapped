/* eslint-disable react/no-array-index-key */
import {
  AbsoluteFill,
  Audio,
  Easing,
  Img,
  Sequence,
  interpolate,
  spring,
  staticFile,
  useCurrentFrame,
  useVideoConfig,
} from "remotion";

import React, { useMemo } from "react";
import { type Planet, type Rocket } from "../../src/config";
import { YEAR_TO_REVIEW } from "../../src/helpers/year";
import { Gradient } from "../Gradients/NativeGradient";
import { FPS } from "../Issues/make-ufo-positions";
import { accentColorToGradient } from "../Opening/TitleImage";
import { isMobileDevice } from "../Opening/devices";
import { PaneEffect } from "../PaneEffect";
import { ContributionSkyline3D } from "../Three/ContributionSkyline3D";
import { PANE_BACKGROUND } from "../TopLanguages/Pane";
import * as FrontRocketSource from "../TopLanguages/svgs/FrontRocketSource";
import { ContributionLabel, ContributionNumber } from "./ContributionNumber";
import { PlanetEntrance } from "./PlanetEntrance";

export const CONTRIBUTIONS_SCENE_DURATION = 7.5 * FPS;
export const CONTRIBUTIONS_SCENE_EXIT_TRANSITION = 30;
export const CONTRIBUTIONS_SCENE_ENTRANCE_TRANSITION = 3;

export const contributionSceneAssets = (): string[] => [];

const ROWS = 7;
const SIZE = 18;
const GRID_HEIGHT = ROWS * SIZE;

const getDaysInYear = (year: number) =>
  Math.round(
    (Date.UTC(year + 1, 0, 1) - Date.UTC(year, 0, 1)) / 86_400_000,
  );

// const MAX_CONTRIBUTIONS = 16;

const TOP_OFFSET = 100;

const mapRowToMove: Record<number, number> = {
  0: SIZE * 3,
  1: SIZE * 2,
  2: Number(SIZE),
  3: 0,
  4: SIZE * -1,
  5: SIZE * -2,
  6: SIZE * -3,
};

const Dot: React.FC<{
  readonly i: number;
  readonly data: number;
  readonly targetColumn: number;
  readonly maxContributions: number;
  readonly columns: number;
}> = ({ i, data, targetColumn, maxContributions, columns }) => {
  const col = Math.floor(i / 7);
  const row: number = i % 7;

  let top = 0;
  const left = 0;
  let opacity = Math.max(
    0.1,
    data >= maxContributions
      ? 1
      : data > 0
        ? Math.max(data / maxContributions, 0.25)
        : 0,
  );
  const borderRadius = 4;

  const size = SIZE;

  const color = `#070842`;

  let f = (targetColumn - col) / (columns / 3);

  f = Math.min(...[Math.abs(f), 1]);

  top = col >= targetColumn ? mapRowToMove[row] : (1 - f) * mapRowToMove[row];
  opacity = col >= targetColumn ? 0 : opacity;

  return (
    <div
      style={{
        position: "absolute",
        width: SIZE,
        height: SIZE,
        left: col * SIZE,
        top: row * SIZE,
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
      }}
    >
      <div
        style={{
          position: "absolute",
          top,
          left,
          width: size,
          height: size,
          opacity,
          padding: 2,
          borderRadius,

          display: "flex",
          alignItems: "center",
          justifyItems: "center",
        }}
      >
        <div
          style={{
            opacity: 1,
            width: "100%",
            height: "100%",
            backgroundColor: color,
            borderRadius,
          }}
        />
      </div>
    </div>
  );
};

export const ContributionsScene: React.FC<{
  readonly contributionData: number[];
  readonly total: number;
  readonly longestStreak: number;
  readonly rocket: Rocket;
  readonly planet: Planet;
  readonly username: string;
  readonly year?: number;
  readonly enable3D?: boolean;
}> = ({
  contributionData,
  total,
  rocket,
  planet,
  username,
  longestStreak,
  year = YEAR_TO_REVIEW,
  enable3D = true,
}) => {
  const f = useCurrentFrame();
  const { fps } = useVideoConfig();

  const daysInYear = getDaysInYear(year);
  const count = Math.min(daysInYear, Math.max(contributionData.length, daysInYear));
  const columns = Math.ceil(count / ROWS);
  const gridWidth = columns * SIZE;

  const frame = f / 1.5;

  const targetColumn = interpolate(
    frame / 0.5,
    [0, 120],
    [-100, columns + 20],
    {
      extrapolateRight: "clamp",
      easing: Easing.bezier(0.2, -0.02, 0.32, 1),
    },
  );

  let number = interpolate(frame / 0.5, [25, 85], [0, total]);

  number = number > total ? total : number < 0 ? 0 : number;

  const maxContributions = useMemo(() => {
    return Math.max(...[Math.max(...contributionData), 1]);
  }, [contributionData]);

  const opacity = interpolate(frame, [0, 20, 120, 140], [0, 1, 1, 0], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
  });

  const constantScale = interpolate(frame, [0, 150], [0.8, 1]);
  const scaleIn =
    spring({
      fps,
      frame,
      config: {
        damping: 200,
      },
    }) * constantScale;

  const disappear = spring({
    fps,
    frame,
    config: {
      damping: 200,
    },
    delay: 90,
  });

  return (
    <AbsoluteFill>
      <AbsoluteFill style={{ opacity, transform: `rotate(180deg)` }}>
        <Gradient gradient={accentColorToGradient()} />
      </AbsoluteFill>

      {enable3D ? (
        <ContributionSkyline3D
          contributionData={contributionData}
          rocket={rocket}
          planet={planet}
          opacity={opacity * 0.95}
        />
      ) : null}

      <AbsoluteFill>
        {isMobileDevice() ? null : (
          <Sequence>
            <Audio startFrom={10} src={staticFile("contribution-rocket.mp3")} />
          </Sequence>
        )}
        {frame > 80 && <PlanetEntrance planet={planet} frame={frame} />}
      </AbsoluteFill>
      <AbsoluteFill
        style={{
          scale: String(scaleIn + interpolate(disappear, [0, 1], [0, 3])),
          transform:
            "translateY(" +
            (interpolate(disappear, [0, 1], [0, 500]) +
              (enable3D ? -205 : 0)) +
            "px)",
        }}
      >
        <AbsoluteFill
          style={{
            justifyContent: "center",
            alignItems: "center",
            zIndex: 0,
          }}
        >
          <PaneEffect
            padding={20}
            pinkHighlightOpacity={1}
            whiteHighlightOpacity={1}
            innerRadius={20}
            style={{}}
          >
            <div
              style={{
                display: "flex",
                flexDirection: "row",
                paddingBottom: 20,
                paddingTop: 5,
              }}
            >
              <div style={{ textAlign: "left", paddingLeft: 10 }}>
                <ContributionNumber currentNumber={year} suffix="" />
                <ContributionLabel>@{username}</ContributionLabel>
              </div>
              <div style={{ flex: 1 }} />
              <div style={{ textAlign: "right" }}>
                <ContributionNumber
                  currentNumber={Math.floor(longestStreak)}
                  suffix="d"
                />
                <ContributionLabel>Longest streak</ContributionLabel>
              </div>
              <div
                style={{ textAlign: "right", marginLeft: 80, marginRight: 20 }}
              >
                <ContributionNumber
                  currentNumber={Math.floor(number)}
                  suffix=""
                />
                <ContributionLabel>Contributions</ContributionLabel>
              </div>
            </div>
            <div
              style={{
                width: gridWidth,
                height: GRID_HEIGHT,
                background: PANE_BACKGROUND,
                padding: 20,
                boxSizing: "content-box",
                borderRadius: 20,
              }}
            />
          </PaneEffect>
        </AbsoluteFill>
        <AbsoluteFill
          style={{
            justifyContent: "center",
            alignItems: "center",
            zIndex: 1,
          }}
        >
          <div
            style={{
              position: "relative",
              width: gridWidth,
              height: GRID_HEIGHT,
              marginTop: TOP_OFFSET,
            }}
          >
            {new Array(count).fill(0).map((_, i) => (
              <Dot
                key={i}
                i={i}
                data={contributionData[i] ?? 0}
                targetColumn={targetColumn}
                maxContributions={maxContributions}
                columns={columns}
              />
            ))}
          </div>
          {frame > 10 ? (
            <AbsoluteFill
              style={{
                left: targetColumn * SIZE + 120,
                top: 440 + TOP_OFFSET / 2,
                position: "absolute",
              }}
            >
              <Img
                src={FrontRocketSource.getFrontRocketSource(rocket)}
                style={{
                  width: 732 / 8,
                  height: 1574 / 8,
                  transform: "rotate(90deg)",
                }}
              />
            </AbsoluteFill>
          ) : null}
        </AbsoluteFill>
      </AbsoluteFill>
    </AbsoluteFill>
  );
};
