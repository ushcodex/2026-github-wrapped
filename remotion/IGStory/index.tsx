import React from "react";
import { AbsoluteFill, Img, staticFile } from "remotion";
import type { z } from "zod";
import type { ogImageSchema } from "../../src/config";
import { DEFAULT_YEAR } from "../../src/helpers/year";
import { Gradient } from "../Gradients/NativeGradient";
import { Overlay } from "./Overlay";

export const IgStoryContent: React.FC<z.infer<typeof ogImageSchema>> = ({
  year = DEFAULT_YEAR,
  displayName,
  avatarUrl,
  issues,
  contributionData: graphData,
  stars,
  pullRequests,
  weekdays,
  login,
  topLanguage,
  longestStreak,
  totalContributions,
}) => {
  return (
    <AbsoluteFill>
      <Overlay
        year={year}
        displayName={displayName}
        avatarUrl={avatarUrl}
        contributionData={graphData}
        issues={issues}
        login={login}
        weekdays={weekdays}
        pullRequests={pullRequests}
        stars={stars}
        topLanguage={topLanguage}
        longestStreak={longestStreak}
        totalContributions={totalContributions}
      />
    </AbsoluteFill>
  );
};

export const IgStory: React.FC<z.infer<typeof ogImageSchema>> = (props) => {
  const year = props.year ?? DEFAULT_YEAR;

  return (
    <AbsoluteFill>
      <AbsoluteFill>
        <Gradient gradient="blueRadial" />
      </AbsoluteFill>
      <AbsoluteFill>
        <Img
          style={{
            height: 1500,
            position: "absolute",
            top: 1350,
            marginLeft: -150,
            transform: `rotate(5deg)`,
          }}
          src={staticFile("shining.png")}
        />
      </AbsoluteFill>

      <AbsoluteFill
        style={{
          transform: `matrix3d(1.907027, 0.231449, 0, 0.000273, 
      -0.004041, 1.552152, 0, -0.000021, 
      0, 0, 1, 0, 
      127, 212, 0, 1)`,
          width: 600,
          height: 900,
          marginLeft: -100,
          marginTop: 0,
          transformOrigin: "0 0 0",
        }}
      >
        <IgStoryContent {...props} />
      </AbsoluteFill>
      <AbsoluteFill
        style={{
          alignItems: "center",
          paddingTop: 56,
          gap: 14,
          display: "flex",
          flexDirection: "column",
        }}
      >
        <div
          style={{
            backgroundImage:
              "linear-gradient(270.02deg, #d9d9ff 3.63%, #fff 99.87%)",
            backgroundClip: "text",
            WebkitBackgroundClip: "text",
            WebkitTextFillColor: "transparent",
            fontFamily: "Mona Sans",
            fontSize: 50,
            textAlign: "center",
            fontWeight: "bolder",
          }}
        >
          #GitHubWrapped · {year}
        </div>
        {props.archetypeTitle ? (
          <div
            style={{
              fontFamily: "Mona Sans",
              fontSize: 28,
              fontWeight: 700,
              color: "#e0e7ff",
              background: "rgba(255, 255, 255, 0.12)",
              border: "1.5px solid rgba(255, 255, 255, 0.28)",
              padding: "8px 24px",
              borderRadius: 999,
              letterSpacing: 1.2,
            }}
          >
            {props.archetypeTitle}
          </div>
        ) : null}
      </AbsoluteFill>
    </AbsoluteFill>
  );
};
