import React, { useMemo } from "react";
import type { CalculateMetadataFunction } from "remotion";
import {
  AbsoluteFill,
  Audio,
  Sequence,
  Series,
  interpolate,
  random,
  staticFile,
  useVideoConfig,
} from "remotion";
import type { z } from "zod";
import type { Rocket } from "../src/config";
import { type compositionSchema } from "../src/config";
import { VIDEO_FPS } from "../types/constants";
import {
  CONTRIBUTIONS_SCENE_DURATION,
  CONTRIBUTIONS_SCENE_ENTRANCE_TRANSITION,
  CONTRIBUTIONS_SCENE_EXIT_TRANSITION,
  ContributionsScene,
} from "./Contributions";
import { END_SCENE_DURATION, EndScene } from "./EndScene";
import { ISSUES_EXIT_DURATION, Issues, getIssuesDuration } from "./Issues";
import {
  OPENING_SCENE_LENGTH,
  OPENING_SCENE_OUT_OVERLAP,
  OpeningScene,
} from "./Opening";
import { isMobileDevice } from "./Opening/devices";
import {
  StarsAndProductivity,
  getStarsAndProductivityDuration,
} from "./StarsAndProductivity";
import { AllPlanets, getDurationOfAllPlanets } from "./TopLanguages/AllPlanets";
import { TOP_LANGUAGES_EXIT_DURATION } from "./TopLanguages/PlaneScaleWiggle";
import { injectFont } from "./font";

type Schema = z.infer<typeof compositionSchema>;

injectFont();

export const calculateDuration = ({
  topLanguages,
  issuesClosed,
  issuesOpened,
  starsGiven,
}: z.infer<typeof compositionSchema>) => {
  const topLanguagesScene = topLanguages
    ? getDurationOfAllPlanets({
        topLanguages,
        fps: VIDEO_FPS,
      }) - TOP_LANGUAGES_EXIT_DURATION
    : 0;

  return (
    topLanguagesScene +
    getIssuesDuration({ issuesClosed, issuesOpened }) -
    ISSUES_EXIT_DURATION +
    CONTRIBUTIONS_SCENE_DURATION -
    CONTRIBUTIONS_SCENE_ENTRANCE_TRANSITION +
    END_SCENE_DURATION -
    CONTRIBUTIONS_SCENE_EXIT_TRANSITION +
    getStarsAndProductivityDuration({ starsGiven }) +
    OPENING_SCENE_LENGTH -
    OPENING_SCENE_OUT_OVERLAP
  );
};

export const mainCalculateMetadataScene: CalculateMetadataFunction<
  z.infer<typeof compositionSchema>
> = ({ props }) => {
  return {
    durationInFrames: calculateDuration(props),
    props,
  };
};

const getSoundtrack = (_durationInFrames: number, rocket: Rocket) => {
  const tracks: Record<Rocket, string> = {
    blue: "/blue_theme_music/blue_theme_music_56.mp3",
    orange: "/red_theme_music/red_theme_music_56.mp3",
    yellow: "/gold_theme_music/gold_theme_music_56.mp3",
  };

  return staticFile(tracks[rocket]);
};

export const getMainAssetsToPrefetch = (
  durationInFrames: number,
  rocket: Rocket,
) => {
  return [getSoundtrack(durationInFrames, rocket)];
};

export const Main: React.FC<Schema> = ({
  year = 2026,
  displayName = "",
  enable3D = true,
  useLocalAvatar = false,
  avatarUrl,
  outroUrl,
  customTagline,
  corner,
  topLanguages,
  showHelperLine,
  login,
  planet,
  starsGiven,
  issuesClosed,
  issuesOpened,
  topWeekday,
  totalPullRequests,
  topHour,
  graphData,
  openingSceneStartAngle,
  rocket,
  contributionData,
  sampleStarredRepos,
  totalContributions,
  longestStreak,
}) => {
  const { durationInFrames } = useVideoConfig();

  const soundTrack = useMemo(() => {
    return getSoundtrack(durationInFrames, rocket);
  }, [durationInFrames, rocket]);

  return (
    <AbsoluteFill
      style={{
        backgroundColor: "#060842",
      }}
    >
      <Audio
        src={soundTrack}
        volume={(f) =>
          interpolate(
            f,
            [Math.max(0, durationInFrames - 45), durationInFrames],
            [1, 0],
            { extrapolateLeft: "clamp", extrapolateRight: "clamp" },
          )
        }
      />
      <Series>
        <Series.Sequence durationInFrames={OPENING_SCENE_LENGTH}>
          <OpeningScene
            startAngle={openingSceneStartAngle}
            login={login}
            rocket={rocket}
            year={year}
            displayName={displayName}
            enable3D={enable3D}
            useLocalAvatar={useLocalAvatar}
            avatarUrl={avatarUrl}
          />
        </Series.Sequence>
        {topLanguages ? (
          <Series.Sequence
            durationInFrames={getDurationOfAllPlanets({
              topLanguages,
              fps: VIDEO_FPS,
            })}
            offset={-OPENING_SCENE_OUT_OVERLAP}
          >
            <AllPlanets
              corner={corner}
              topLanguages={topLanguages}
              showHelperLine={showHelperLine}
              login={login}
              rocket={rocket}
              octocatSeed={random(login)}
            />
          </Series.Sequence>
        ) : null}
        <Series.Sequence
          durationInFrames={getIssuesDuration({ issuesClosed, issuesOpened })}
          offset={
            topLanguages
              ? -TOP_LANGUAGES_EXIT_DURATION
              : -OPENING_SCENE_OUT_OVERLAP
          }
        >
          <Issues
            rocket={rocket}
            openIssues={issuesOpened}
            closedIssues={issuesClosed}
          />
        </Series.Sequence>
        <Series.Sequence
          durationInFrames={getStarsAndProductivityDuration({ starsGiven })}
          offset={-ISSUES_EXIT_DURATION}
        >
          <StarsAndProductivity
            starsGiven={starsGiven}
            showCockpit
            topWeekday={topWeekday}
            topHour={topHour}
            graphData={graphData}
            totalPullRequests={totalPullRequests}
            login={login}
            sampleStarredRepos={sampleStarredRepos}
          />
        </Series.Sequence>

        <Series.Sequence
          durationInFrames={CONTRIBUTIONS_SCENE_DURATION}
          offset={-CONTRIBUTIONS_SCENE_ENTRANCE_TRANSITION}
        >
          <AbsoluteFill style={{ background: "black" }}>
            <ContributionsScene
              longestStreak={longestStreak}
              total={totalContributions}
              rocket={rocket}
              contributionData={contributionData}
              planet={planet}
              username={login}
              year={year}
              enable3D={enable3D}
            />
          </AbsoluteFill>
        </Series.Sequence>
        <Series.Sequence
          durationInFrames={END_SCENE_DURATION}
          offset={-CONTRIBUTIONS_SCENE_EXIT_TRANSITION}
        >
          <EndScene
            planet={planet}
            rocket={rocket}
            year={year}
            login={login}
            displayName={displayName}
            outroUrl={outroUrl}
            customTagline={customTagline}
            enable3D={enable3D}
          />
        </Series.Sequence>
      </Series>
      {isMobileDevice() ? null : (
        <Sequence from={durationInFrames - 230}>
          <Audio startFrom={170} src={staticFile("landing.mp3")} />
        </Sequence>
      )}
    </AbsoluteFill>
  );
};
