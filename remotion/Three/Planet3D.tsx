import { ThreeCanvas } from "@remotion/three";
import React, { useEffect, useMemo } from "react";
import { AbsoluteFill, random, useCurrentFrame, useVideoConfig } from "remotion";
import * as THREE from "three";
import type { Planet, Rocket } from "../../src/config";
import { Starfield3DContent } from "./Starfield3D";
import { PLANET_PALETTES } from "./theme-palettes";

const createPlanetTexture = (planet: Planet): THREE.CanvasTexture | null => {
  if (typeof document === "undefined") return null;
  const palette = PLANET_PALETTES[planet];
  const canvas = document.createElement("canvas");
  canvas.width = 512;
  canvas.height = 256;
  const ctx = canvas.getContext("2d");
  if (!ctx) return null;

  const grad = ctx.createLinearGradient(0, 0, 0, canvas.height);
  grad.addColorStop(0, palette.surfaceStops[0]);
  grad.addColorStop(0.5, palette.surfaceStops[1]);
  grad.addColorStop(1, palette.surfaceStops[2]);
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, canvas.width, canvas.height);

  // Deterministic atmospheric bands
  for (let i = 0; i < 18; i++) {
    const y = random(`band-y-${planet}-${i}`) * canvas.height;
    const h = 4 + random(`band-h-${planet}-${i}`) * 18;
    const alpha = 0.08 + random(`band-a-${planet}-${i}`) * 0.16;
    ctx.fillStyle =
      i % 2 === 0
        ? `rgba(255, 255, 255, ${alpha})`
        : `rgba(0, 0, 0, ${alpha * 1.1})`;
    ctx.fillRect(0, y, canvas.width, h);
  }

  // Deterministic surface craters / storms
  for (let i = 0; i < 24; i++) {
    const x = random(`spot-x-${planet}-${i}`) * canvas.width;
    const y = random(`spot-y-${planet}-${i}`) * canvas.height;
    const r = 6 + random(`spot-r-${planet}-${i}`) * 22;
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fillStyle =
      i % 3 === 0 ? "rgba(255, 255, 255, 0.14)" : "rgba(0, 0, 0, 0.14)";
    ctx.fill();
  }

  const texture = new THREE.CanvasTexture(canvas);
  texture.wrapS = THREE.RepeatWrapping;
  texture.wrapT = THREE.ClampToEdgeWrapping;
  texture.needsUpdate = true;
  return texture;
};

export const Planet3DContent: React.FC<{
  readonly planet: Planet;
  readonly position?: [number, number, number];
  readonly radius?: number;
  readonly withRing?: boolean;
  readonly speedMultiplier?: number;
}> = ({
  planet,
  position = [0, 0, 0],
  radius = 2.4,
  withRing = true,
  speedMultiplier = 1,
}) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const palette = PLANET_PALETTES[planet];
  const t = (frame / fps) * speedMultiplier;

  const texture = useMemo(() => createPlanetTexture(planet), [planet]);

  useEffect(() => {
    return () => {
      texture?.dispose();
    };
  }, [texture]);

  const satellites = useMemo(
    () => [
      { orbitR: radius * 1.65, speed: 1.1, size: radius * 0.09, tilt: 0.3, phase: 0 },
      { orbitR: radius * 1.95, speed: -0.75, size: radius * 0.07, tilt: -0.45, phase: 2.1 },
      { orbitR: radius * 2.25, speed: 0.55, size: radius * 0.06, tilt: 0.65, phase: 4.2 },
    ],
    [radius],
  );

  return (
    <group position={position}>
      {/* Core Planet Sphere */}
      <mesh rotation={[0.18, t * 0.45, 0.08]}>
        <sphereGeometry args={[radius, 48, 36]} />
        <meshStandardMaterial
          map={texture ?? undefined}
          color={texture ? "#ffffff" : palette.primary}
          roughness={0.48}
          metalness={0.18}
          emissive={palette.secondary}
          emissiveIntensity={0.22}
        />
      </mesh>

      {/* Atmospheric Glow Halo */}
      <mesh scale={1.09}>
        <sphereGeometry args={[radius, 36, 28]} />
        <meshBasicMaterial
          color={palette.emissive}
          transparent
          opacity={0.18}
          side={THREE.BackSide}
          blending={THREE.AdditiveBlending}
          depthWrite={false}
        />
      </mesh>

      {/* Planetary Ring */}
      {withRing ? (
        <mesh rotation={[Math.PI * 0.42, 0.25, t * 0.12]}>
          <ringGeometry args={[radius * 1.32, radius * 1.78, 64]} />
          <meshBasicMaterial
            color={palette.ringColor}
            transparent
            opacity={0.34}
            side={THREE.DoubleSide}
            depthWrite={false}
          />
        </mesh>
      ) : null}

      {/* Orbiting Micro-Satellites */}
      {satellites.map((sat, idx) => {
        const angle = t * sat.speed + sat.phase;
        const sx = Math.cos(angle) * sat.orbitR;
        const sz = Math.sin(angle) * sat.orbitR;
        const sy = Math.sin(angle * 2) * sat.orbitR * Math.sin(sat.tilt) * 0.35;
        return (
          <mesh key={idx} position={[sx, sy, sz]}>
            <sphereGeometry args={[sat.size, 16, 16]} />
            <meshStandardMaterial
              color={palette.accent}
              emissive={palette.emissive}
              emissiveIntensity={1.5}
            />
          </mesh>
        );
      })}
    </group>
  );
};

export const Planet3DBackdrop: React.FC<{
  readonly planet: Planet;
  readonly rocket?: Rocket;
  readonly opacity?: number;
}> = ({ planet, rocket = "blue", opacity = 1 }) => {
  const { width, height } = useVideoConfig();
  const palette = PLANET_PALETTES[planet];

  return (
    <AbsoluteFill style={{ opacity, pointerEvents: "none" }}>
      <ThreeCanvas
        width={width}
        height={height}
        camera={{ position: [0, 0.6, 10], fov: 50 }}
        gl={{ antialias: true, alpha: true, preserveDrawingBuffer: true }}
      >
        <ambientLight intensity={0.45} color={palette.ambient} />
        <directionalLight position={[8, 6, 10]} intensity={2.1} color="#ffffff" />
        <pointLight position={[-7, -4, 4]} intensity={1.6} color={palette.emissive} />
        <Starfield3DContent
          rocket={rocket}
          starCount={1100}
          speedMultiplier={0.55}
          seedPrefix={`endscene-${planet}`}
        />
        <Planet3DContent
          planet={planet}
          position={[2.1, 1.95, -2.4]}
          radius={1.35}
          withRing
          speedMultiplier={0.75}
        />
      </ThreeCanvas>
    </AbsoluteFill>
  );
};
