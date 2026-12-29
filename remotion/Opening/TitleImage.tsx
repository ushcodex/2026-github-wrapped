import React from "react";
import {
  Img,
  interpolate,
  spring,
  staticFile,
  useCurrentFrame,
  useVideoConfig,
} from "remotion";
import { z } from "zod";
import { openingSceneStartAngle, rocketSchema } from "../../src/config";
import type { GradientType } from "../Gradients/available-gradients";
import { PANE_BORDER } from "../TopLanguages/Pane";

export const openingTitleSchema = z.object({
  login: z.string(),
  startAngle: openingSceneStartAngle,
  rocket: rocketSchema,
  year: z.number().int().optional(),
  displayName: z.string().optional(),
  enable3D: z.boolean().optional(),
  useLocalAvatar: z.boolean().optional(),
  avatarUrl: z.string().optional(),
});

const TITLE_IMAGE_INNER_BORDER_RADIUS = 30;
const TITLE_IMAGE_BORDER_PADDING = 20;

export const accentColorToGradient = (): GradientType => {
  return "blueRadial";
};

export const getAvatarImage = (
  login: string,
  useLocalAvatar = false,
  avatarUrl?: string,
) => {
  if (avatarUrl) {
    return avatarUrl;
  }

  if (useLocalAvatar) {
    return staticFile(`avatar-${login.toLowerCase()}.png`);
  }

  return `https://github.com/${login}.png`;
};

export const TitleImage: React.FC<z.infer<typeof openingTitleSchema>> = ({
  login,
  useLocalAvatar = false,
  avatarUrl,
}) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();

  const flip = spring({
    fps,
    frame,
    config: {},
    delay: 50,
  });

  const flipRad = interpolate(flip, [0, 1], [Math.PI, 0]);

  return (
    <div
      style={{
        height: 160,
        width: 160,
        marginRight: TITLE_IMAGE_BORDER_PADDING,
        perspective: 1000,
        position: "relative",
      }}
    >
      <Img
        src={getAvatarImage(login, useLocalAvatar, avatarUrl)}
        style={{
          width: 160,
          borderRadius: TITLE_IMAGE_INNER_BORDER_RADIUS,
          height: 160,
          border: PANE_BORDER,
          transform: `rotateY(${flipRad}rad)`,
          backfaceVisibility: "hidden",
          position: "absolute",
        }}
      />
    </div>
  );
};
