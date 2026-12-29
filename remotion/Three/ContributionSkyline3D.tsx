import { ThreeCanvas } from "@remotion/three";
import { useThree } from "@react-three/fiber";
import React, { useLayoutEffect, useMemo, useRef } from "react";
import {
  AbsoluteFill,
  interpolate,
  spring,
  useCurrentFrame,
  useVideoConfig,
} from "remotion";
import * as THREE from "three";
import type { Planet, Rocket } from "../../src/config";
import { Starfield3DContent } from "./Starfield3D";
import { PLANET_PALETTES, ROCKET_PALETTES } from "./theme-palettes";

const DAYS_PER_WEEK = 7;
const MAX_COLUMNS = 53;

const SkylineMesh: React.FC<{
  readonly contributionData: number[];
  readonly rocket: Rocket;
  readonly planet: Planet;
}> = ({ contributionData, rocket, planet }) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const { camera } = useThree();
  const meshRef = useRef<THREE.InstancedMesh>(null);

  const rocketPalette = ROCKET_PALETTES[rocket];
  const planetPalette = PLANET_PALETTES[planet];

  const days = useMemo(() => {
    const sliced = contributionData.slice(0, MAX_COLUMNS * DAYS_PER_WEEK);
    while (sliced.length < 364) {
      sliced.push(0);
    }
    return sliced;
  }, [contributionData]);

  const maxCount = useMemo(() => {
    return Math.max(1, ...days);
  }, [days]);

  const totalCols = Math.ceil(days.length / DAYS_PER_WEEK);

  // Cinematic orbital camera sweep driven deterministically by frame
  const orbitAngle = interpolate(frame, [0, 225], [-0.46, 0.34], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
  });
  const camRadius = interpolate(frame, [0, 225], [34, 30], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
  });
  const camY = interpolate(frame, [0, 225], [12.5, 15.0], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
  });

  useLayoutEffect(() => {
    camera.position.set(
      Math.sin(orbitAngle) * camRadius,
      camY,
      Math.cos(orbitAngle) * camRadius,
    );
    camera.lookAt(0, 0.2, 0);
    camera.updateProjectionMatrix();
  }, [camera, orbitAngle, camRadius, camY]);

  useLayoutEffect(() => {
    const mesh = meshRef.current;
    if (!mesh) return;

    const dummy = new THREE.Object3D();
    const lowColor = new THREE.Color("#1e293b");
    const midColor = new THREE.Color(rocketPalette.secondary);
    const highColor = new THREE.Color(planetPalette.accent);
    const color = new THREE.Color();

    const spacingX = 0.56;
    const spacingZ = 0.7;

    for (let i = 0; i < days.length; i++) {
      const col = Math.floor(i / DAYS_PER_WEEK);
      const row = i % DAYS_PER_WEEK;
      const count = days[i];

      const waveProgress = spring({
        fps,
        frame,
        delay: Math.floor(col * 0.85),
        durationInFrames: 26,
        config: { damping: 14, mass: 0.7 },
      });

      // Normalize height so low-activity years still have dramatic readable peaks
      const ratio = count > 0 ? Math.pow(count / maxCount, 0.72) : 0;
      const targetHeight = count > 0 ? 0.45 + ratio * 3.8 : 0.12;
      const currentHeight = Math.max(0.06, targetHeight * waveProgress);

      const x = (col - totalCols / 2) * spacingX;
      const z = (row - (DAYS_PER_WEEK - 1) / 2) * spacingZ;

      dummy.position.set(x, currentHeight / 2 - 4.7, z);
      dummy.scale.set(1, currentHeight, 1);
      dummy.updateMatrix();
      mesh.setMatrixAt(i, dummy.matrix);

      if (count <= 0) {
        color.copy(lowColor);
      } else if (ratio < 0.5) {
        color.copy(midColor).lerp(new THREE.Color(rocketPalette.primary), ratio * 2);
      } else {
        color.copy(new THREE.Color(rocketPalette.primary)).lerp(highColor, (ratio - 0.5) * 2);
      }
      mesh.setColorAt(i, color);
    }

    mesh.instanceMatrix.needsUpdate = true;
    if (mesh.instanceColor) {
      mesh.instanceColor.needsUpdate = true;
    }
  }, [days, maxCount, totalCols, frame, fps, rocketPalette, planetPalette]);

  return (
    <>
      <ambientLight intensity={0.6} color={rocketPalette.ambient} />
      <directionalLight position={[12, 24, 14]} intensity={1.8} color="#ffffff" />
      <pointLight
        position={[-14, 10, -8]}
        intensity={2.4}
        distance={50}
        color={rocketPalette.primary}
      />
      <pointLight
        position={[14, 6, 10]}
        intensity={1.8}
        distance={45}
        color={planetPalette.emissive}
      />

      <Starfield3DContent
        rocket={rocket}
        starCount={1100}
        speedMultiplier={0.75}
        seedPrefix="contrib-skyline"
      />

      {/* Sleek glowing grid baseplate */}
      <mesh position={[0, -4.85, 0]} receiveShadow>
        <boxGeometry args={[totalCols * 0.58 + 1.5, 0.24, DAYS_PER_WEEK * 0.72 + 1.5]} />
        <meshStandardMaterial
          color="#090d24"
          metalness={0.75}
          roughness={0.3}
          emissive={rocketPalette.secondary}
          emissiveIntensity={0.22}
        />
      </mesh>

      <instancedMesh ref={meshRef} args={[undefined, undefined, days.length]}>
        <boxGeometry args={[0.42, 1, 0.52]} />
        <meshStandardMaterial
          metalness={0.35}
          roughness={0.22}
          emissive={rocketPalette.emissive}
          emissiveIntensity={0.35}
        />
      </instancedMesh>
    </>
  );
};

export const ContributionSkyline3D: React.FC<{
  readonly contributionData: number[];
  readonly rocket: Rocket;
  readonly planet: Planet;
  readonly opacity?: number;
}> = ({ contributionData, rocket, planet, opacity = 1 }) => {
  const { width, height } = useVideoConfig();

  return (
    <AbsoluteFill style={{ opacity, pointerEvents: "none" }}>
      <ThreeCanvas
        width={width}
        height={height}
        camera={{ position: [0, 11, 26], fov: 46 }}
        gl={{ antialias: true, alpha: true, preserveDrawingBuffer: true }}
      >
        <SkylineMesh
          contributionData={contributionData}
          rocket={rocket}
          planet={planet}
        />
      </ThreeCanvas>
    </AbsoluteFill>
  );
};
