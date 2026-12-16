"use client";

import { useEffect, useMemo, useRef, useState } from "react";

import { useFrame } from "@react-three/fiber";
import {
  BackSide,
  CanvasTexture,
  Color,
  Group,
  ShaderMaterial,
  Sprite,
  SRGBColorSpace,
  Vector3,
} from "three";

type Vec3 = [number, number, number];

function mulberry32(seed: number) {
  let state = seed;
  return () => {
    state = (state + 0x6d2b79f5) | 0;
    let t = Math.imul(state ^ (state >>> 15), 1 | state);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function paintDisc(
  draw: (ctx: CanvasRenderingContext2D, size: number) => void,
  size: number,
) {
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = size;
  const ctx = canvas.getContext("2d");
  if (!ctx) return null;
  draw(ctx, size);
  const texture = new CanvasTexture(canvas);
  texture.colorSpace = SRGBColorSpace;
  texture.needsUpdate = true;
  return texture;
}

function paintMoon(ctx: CanvasRenderingContext2D, size: number) {
  const c = size / 2;
  ctx.clearRect(0, 0, size, size);
  ctx.save();
  ctx.beginPath();
  ctx.arc(c, c, c - 1, 0, Math.PI * 2);
  ctx.clip();

  const g = ctx.createRadialGradient(c * 0.92, c * 0.88, c * 0.15, c, c, c);
  g.addColorStop(0, "#fffaf3");
  g.addColorStop(0.55, "#f3eee6");
  g.addColorStop(0.86, "#e4ddd2");
  g.addColorStop(1, "#c9c2b6");
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, size, size);

  const rand = mulberry32(11);
  ctx.fillStyle = "rgba(92, 90, 84, 0.38)";
  const maria: Array<[number, number, number, number, number]> = [
    [0.4, 0.44, 0.2, 0.14, 0.5],
    [0.58, 0.5, 0.16, 0.11, -0.4],
    [0.47, 0.64, 0.18, 0.09, 0.2],
    [0.66, 0.38, 0.09, 0.07, 0.8],
    [0.34, 0.58, 0.08, 0.06, -0.2],
  ];
  for (const [x, y, rx, ry, rot] of maria) {
    ctx.beginPath();
    ctx.ellipse(x * size, y * size, rx * size, ry * size, rot, 0, Math.PI * 2);
    ctx.fill();
  }

  for (let i = 0; i < 56; i++) {
    const ang = rand() * Math.PI * 2;
    const dist = Math.sqrt(rand()) * c * 0.86;
    const x = c + Math.cos(ang) * dist;
    const y = c + Math.sin(ang) * dist;
    const cr = 1.2 + rand() * 6.5;
    ctx.beginPath();
    ctx.arc(x, y, cr, 0, Math.PI * 2);
    ctx.fillStyle = `rgba(70, 68, 62, ${0.12 + rand() * 0.22})`;
    ctx.fill();
    ctx.lineWidth = 0.7;
    ctx.strokeStyle = `rgba(255, 250, 242, ${0.18 + rand() * 0.28})`;
    ctx.stroke();
  }
  ctx.restore();
}

function useDiscTexture(draw: (ctx: CanvasRenderingContext2D, size: number) => void, size: number) {
  const [texture, setTexture] = useState<CanvasTexture | null>(null);
  useEffect(() => {
    const next = paintDisc(draw, size);
    if (!next) return;
    setTexture(next);
    return () => next.dispose();
  }, [draw, size]);
  return texture;
}

const nightVertex = /* glsl */ `
  varying vec3 vWorld;
  void main() {
    vec4 world = modelMatrix * vec4(position, 1.0);
    vWorld = world.xyz;
    gl_Position = projectionMatrix * viewMatrix * world;
  }
`;

const nightFragment = /* glsl */ `
  uniform vec3 uHorizon;
  uniform vec3 uZenith;
  uniform vec3 uMoon;
  varying vec3 vWorld;
  void main() {
    vec3 dir = normalize(vWorld);
    float h = dir.y;
    float t = smoothstep(-0.08, 0.62, h);
    vec3 col = mix(uHorizon, uZenith, t);
    float airglow = exp(-pow((h - 0.04) * 14.0, 2.0));
    col += vec3(0.035, 0.045, 0.07) * airglow;
    float moon = pow(max(dot(dir, normalize(uMoon)), 0.0), 12.0);
    col += vec3(0.07, 0.09, 0.13) * moon;
    gl_FragColor = vec4(col, 1.0);
  }
`;

const starVertex = /* glsl */ `
  attribute vec3 color;
  attribute float aSize;
  attribute float aPhase;
  varying vec3 vColor;
  varying float vPhase;
  void main() {
    vColor = color;
    vPhase = aPhase;
    vec4 mv = modelViewMatrix * vec4(position, 1.0);
    gl_PointSize = aSize * (1400.0 / max(1.0, -mv.z));
    gl_Position = projectionMatrix * mv;
  }
`;

const starFragment = /* glsl */ `
  uniform float uTime;
  varying vec3 vColor;
  varying float vPhase;
  void main() {
    vec2 p = gl_PointCoord - vec2(0.5);
    float d = length(p);
    if (d > 0.5) discard;
    float core = smoothstep(0.5, 0.08, d);
    float twinkle = 0.82 + 0.18 * sin(uTime * 0.7 + vPhase);
    gl_FragColor = vec4(vColor, core * twinkle * 0.55);
  }
`;

function StarField() {
  const material = useRef<ShaderMaterial>(null);
  const geometry = useMemo(() => {
    const count = 700;
    const rand = mulberry32(7);
    const positions = new Float32Array(count * 3);
    const colors = new Float32Array(count * 3);
    const sizes = new Float32Array(count);
    const phases = new Float32Array(count);
    const color = new Color();
    let n = 0;
    while (n < count) {
      const z = rand() * 2 - 1;
      const t = rand() * Math.PI * 2;
      const r = Math.sqrt(Math.max(0, 1 - z * z));
      const y = z;
      if (y < -0.15) continue;
      const radius = 540;
      positions[n * 3] = r * Math.cos(t) * radius;
      positions[n * 3 + 1] = y * radius;
      positions[n * 3 + 2] = r * Math.sin(t) * radius;
      const roll = rand();
      if (roll < 0.12) color.set("#c9d8ff");
      else if (roll < 0.22) color.set("#ffe2c2");
      else color.set("#f4f6ff");
      const mag = Math.pow(rand(), 2.4);
      color.multiplyScalar(0.45 + mag * 0.7);
      colors[n * 3] = color.r;
      colors[n * 3 + 1] = color.g;
      colors[n * 3 + 2] = color.b;
      sizes[n] = 0.45 + mag * 2.4;
      phases[n] = rand() * Math.PI * 2;
      n += 1;
    }
    return { positions, colors, sizes, phases, count: n };
  }, []);

  useFrame(({ clock }) => {
    if (!material.current) return;
    material.current.uniforms.uTime.value = clock.elapsedTime;
  });

  const uniforms = useMemo(() => ({ uTime: { value: 0 } }), []);

  return (
    <points frustumCulled={false}>
      <bufferGeometry>
        <bufferAttribute attach="attributes-position" args={[geometry.positions, 3]} />
        <bufferAttribute attach="attributes-color" args={[geometry.colors, 3]} />
        <bufferAttribute attach="attributes-aSize" args={[geometry.sizes, 1]} />
        <bufferAttribute attach="attributes-aPhase" args={[geometry.phases, 1]} />
      </bufferGeometry>
      <shaderMaterial
        ref={material}
        args={[{ uniforms, vertexShader: starVertex, fragmentShader: starFragment }]}
        transparent
        depthWrite={false}
      />
    </points>
  );
}

/**
 * Angular half-width of the daylight sun as it actually reads on screen.
 * The shader disc is 0.53°, and tone mapping blooms it to about 1.18°.
 */
const SOLAR_RADIUS = 0.009;
/** drei Sky dome radius. The daylight sun is painted on this shell. */
const SKY_DISTANCE = 1000;
const MOON_DISTANCE = 360;

/** Clear night: airglow horizon, stars, and a full moon the size of the sun. */
export function NightSky({ moon }: { moon: Vec3 }) {
  const moonMap = useDiscTexture(paintMoon, 512);
  const groupRef = useRef<Group>(null);
  const discRef = useRef<Sprite>(null);
  const anchor = useMemo(() => new Vector3(...moon).normalize().multiplyScalar(SKY_DISTANCE), [moon]);
  const toSun = useMemo(() => new Vector3(), []);
  const uniforms = useMemo(
    () => ({
      uHorizon: { value: new Color("#24344f") },
      uZenith: { value: new Color("#070910") },
      uMoon: { value: new Vector3(...moon) },
    }),
    [moon],
  );

  useFrame(({ camera }) => {
    const group = groupRef.current;
    const disc = discRef.current;
    if (!group || !disc) return;
    toSun.copy(anchor).sub(camera.position);
    const reach = toSun.length() || 1;
    toSun.multiplyScalar(1 / reach);
    group.position.copy(camera.position).addScaledVector(toSun, MOON_DISTANCE);
    const diameter = 2 * MOON_DISTANCE * Math.tan(SOLAR_RADIUS);
    disc.scale.set(diameter, diameter, 1);
  });

  return (
    <group>
      <mesh scale={680} frustumCulled={false}>
        <sphereGeometry args={[1, 32, 24]} />
        <shaderMaterial
          args={[{ uniforms, vertexShader: nightVertex, fragmentShader: nightFragment }]}
          side={BackSide}
          depthWrite={false}
        />
      </mesh>
      <StarField />
      {moonMap ? (
        <group ref={groupRef}>
          <sprite ref={discRef} renderOrder={2}>
            <spriteMaterial map={moonMap} transparent depthWrite={false} fog={false} />
          </sprite>
        </group>
      ) : null}
    </group>
  );
}
