import { ThreeCanvas } from "@remotion/three";
import React, { useEffect, useMemo } from "react";
import { AbsoluteFill, random, useCurrentFrame, useVideoConfig } from "remotion";
import * as THREE from "three";
import type { Rocket } from "../../src/config";
import { ROCKET_PALETTES } from "./theme-palettes";

const createStarSpriteTexture = (): THREE.CanvasTexture | null => {
  if (typeof document === "undefined") return null;
  const canvas = document.createElement("canvas");
  canvas.width = 64;
  canvas.height = 64;
  const ctx = canvas.getContext("2d");
  if (!ctx) return null;

  const grad = ctx.createRadialGradient(32, 32, 0, 32, 32, 32);
  grad.addColorStop(0, "rgba(255, 255, 255, 1)");
  grad.addColorStop(0.35, "rgba(255, 255, 255, 0.85)");
  grad.addColorStop(0.7, "rgba(255, 255, 255, 0.2)");
  grad.addColorStop(1, "rgba(255, 255, 255, 0)");
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 64, 64);

  const tex = new THREE.CanvasTexture(canvas);
  tex.needsUpdate = true;
  return tex;
};

export const Starfield3DContent: React.FC<{
  readonly rocket?: Rocket;
  readonly starCount?: number;
  readonly speedMultiplier?: number;
  readonly warpFactor?: number;
  readonly seedPrefix?: string;
}> = ({
  rocket = "blue",
  starCount = 900,
  speedMultiplier = 1,
  warpFactor = 0,
  seedPrefix = "starfield",
}) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const palette = ROCKET_PALETTES[rocket];

  const t = (frame / fps) * speedMultiplier;

  const { starGeo, nebulaGeo, starTex } = useMemo(() => {
    const positions = new Float32Array(starCount * 3);
    const colors = new Float32Array(starCount * 3);
    const baseColor = new THREE.Color(palette.starTint);
    const white = new THREE.Color("#ffffff");

    for (let i = 0; i < starCount; i++) {
      const i3 = i * 3;
      const angle = random(`${seedPrefix}-a-${i}`) * Math.PI * 2;
      const radius = 3 + Math.pow(random(`${seedPrefix}-r-${i}`), 0.7) * 38;
      positions[i3] = Math.cos(angle) * radius;
      positions[i3 + 1] = Math.sin(angle) * radius;
      positions[i3 + 2] = (random(`${seedPrefix}-z-${i}`) - 0.5) * 140;

      const mix = random(`${seedPrefix}-c-${i}`);
      const c = white.clone().lerp(baseColor, mix * 0.8);
      colors[i3] = c.r;
      colors[i3 + 1] = c.g;
      colors[i3 + 2] = c.b;
    }

    const sGeo = new THREE.BufferGeometry();
    sGeo.setAttribute("position", new THREE.BufferAttribute(positions, 3));
    sGeo.setAttribute("color", new THREE.BufferAttribute(colors, 3));

    // Subtle colored nebula dust cloud points
    const nebulaCount = 160;
    const nebPos = new Float32Array(nebulaCount * 3);
    for (let i = 0; i < nebulaCount; i++) {
      const i3 = i * 3;
      nebPos[i3] = (random(`${seedPrefix}-nx-${i}`) - 0.5) * 44;
      nebPos[i3 + 1] = (random(`${seedPrefix}-ny-${i}`) - 0.5) * 44;
      nebPos[i3 + 2] = -15 - random(`${seedPrefix}-nz-${i}`) * 70;
    }
    const nGeo = new THREE.BufferGeometry();
    nGeo.setAttribute("position", new THREE.BufferAttribute(nebPos, 3));

    return { starGeo: sGeo, nebulaGeo: nGeo, starTex: createStarSpriteTexture() };
  }, [starCount, palette.starTint, seedPrefix]);

  useEffect(() => {
    return () => {
      starGeo.dispose();
      nebulaGeo.dispose();
      starTex?.dispose();
    };
  }, [starGeo, nebulaGeo, starTex]);

  const zTravel = (t * (8 + warpFactor * 28)) % 70;
  const roll = t * 0.08;
  const stretchZ = 1 + warpFactor * 4.5;

  return (
    <group rotation={[0, 0, roll]}>
      <group position={[0, 0, zTravel]}>
        <points geometry={starGeo} scale={[1, 1, stretchZ]}>
          <pointsMaterial
            size={0.28 + warpFactor * 0.08}
            map={starTex ?? undefined}
            alphaTest={0.01}
            vertexColors
            transparent
            opacity={0.92}
            sizeAttenuation
            depthWrite={false}
          />
        </points>
        <points geometry={starGeo} position={[0, 0, -70]} scale={[1, 1, stretchZ]}>
          <pointsMaterial
            size={0.28 + warpFactor * 0.08}
            map={starTex ?? undefined}
            alphaTest={0.01}
            vertexColors
            transparent
            opacity={0.92}
            sizeAttenuation
            depthWrite={false}
          />
        </points>
      </group>
      <points geometry={nebulaGeo}>
        <pointsMaterial
          size={3.2}
          map={starTex ?? undefined}
          color={palette.nebulaTint}
          transparent
          opacity={0.18}
          sizeAttenuation
          depthWrite={false}
          blending={THREE.AdditiveBlending}
        />
      </points>
    </group>
  );
};

export const Starfield3D: React.FC<{
  readonly rocket?: Rocket;
  readonly opacity?: number;
  readonly speedMultiplier?: number;
  readonly warpFactor?: number;
  readonly starCount?: number;
  readonly seedPrefix?: string;
}> = ({
  rocket = "blue",
  opacity = 1,
  speedMultiplier = 1,
  warpFactor = 0,
  starCount = 900,
  seedPrefix = "starfield",
}) => {
  const { width, height } = useVideoConfig();

  return (
    <AbsoluteFill style={{ opacity, pointerEvents: "none" }}>
      <ThreeCanvas
        width={width}
        height={height}
        camera={{ position: [0, 0, 14], fov: 60 }}
        gl={{ antialias: true, alpha: true, preserveDrawingBuffer: true }}
      >
        <Starfield3DContent
          rocket={rocket}
          speedMultiplier={speedMultiplier}
          warpFactor={warpFactor}
          starCount={starCount}
          seedPrefix={seedPrefix}
        />
      </ThreeCanvas>
    </AbsoluteFill>
  );
};
