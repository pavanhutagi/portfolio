"use client";

import { useEffect, useState } from "react";

import {
  CanvasTexture,
  LinearSRGBColorSpace,
  RepeatWrapping,
  SRGBColorSpace,
  type Texture,
} from "three";

export type DeckTextures = {
  map: Texture;
  roughnessMap: Texture;
  normalMap: Texture;
};

function hash(ix: number, iy: number) {
  const n = Math.sin(ix * 127.1 + iy * 311.7) * 43758.5453;
  return n - Math.floor(n);
}

function smooth(t: number) {
  return t * t * (3 - 2 * t);
}

function valueNoise(x: number, y: number) {
  const x0 = Math.floor(x);
  const y0 = Math.floor(y);
  const fx = smooth(x - x0);
  const fy = smooth(y - y0);
  const a = hash(x0, y0);
  const b = hash(x0 + 1, y0);
  const c = hash(x0, y0 + 1);
  const d = hash(x0 + 1, y0 + 1);
  return a + (b - a) * fx + (c - a) * fy + (a - b - c + d) * fx * fy;
}

function buildDeckTextures(): DeckTextures {
  const size = 256;
  const color = document.createElement("canvas");
  const rough = document.createElement("canvas");
  color.width = rough.width = size;
  color.height = rough.height = size;
  const cctx = color.getContext("2d");
  const rctx = rough.getContext("2d");
  if (!cctx || !rctx) {
    throw new Error("2D canvas is unavailable");
  }

  const cimg = cctx.createImageData(size, size);
  const rimg = rctx.createImageData(size, size);
  const heights = new Float32Array(size * size);
  const panel = 64;

  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const i = (y * size + x) * 4;
      const seamX = Math.min(x % panel, panel - (x % panel)) / 6;
      const seamY = Math.min(y % panel, panel - (y % panel)) / 6;
      const seam = Math.min(1, Math.min(seamX, seamY));
      const n = valueNoise(x * 0.08, y * 0.08);
      const fine = valueNoise(x * 0.35, y * 0.35);
      const shade = 196 + n * 14 + fine * 4 - (1 - seam) * 42;
      cimg.data[i] = shade;
      cimg.data[i + 1] = shade + 2;
      cimg.data[i + 2] = shade + 6;
      cimg.data[i + 3] = 255;

      const roughness = 168 + (1 - seam) * 60 + fine * 16;
      rimg.data[i] = rimg.data[i + 1] = rimg.data[i + 2] = Math.min(255, roughness);
      rimg.data[i + 3] = 255;
      heights[y * size + x] = seam * 0.9 + n * 0.06 + fine * 0.03;
    }
  }
  cctx.putImageData(cimg, 0, 0);
  rctx.putImageData(rimg, 0, 0);

  const normal = document.createElement("canvas");
  normal.width = normal.height = size;
  const nctx = normal.getContext("2d");
  if (!nctx) throw new Error("2D canvas is unavailable");
  const nimg = nctx.createImageData(size, size);
  const sample = (x: number, y: number) => {
    const xx = (x + size) % size;
    const yy = (y + size) % size;
    return heights[yy * size + xx];
  };
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const i = (y * size + x) * 4;
      const dx = sample(x + 1, y) - sample(x - 1, y);
      const dy = sample(x, y + 1) - sample(x, y - 1);
      const strength = 1.8;
      let nx = -dx * strength;
      let ny = -dy * strength;
      let nz = 1;
      const len = Math.hypot(nx, ny, nz) || 1;
      nx /= len;
      ny /= len;
      nz /= len;
      nimg.data[i] = (nx * 0.5 + 0.5) * 255;
      nimg.data[i + 1] = (ny * 0.5 + 0.5) * 255;
      nimg.data[i + 2] = (nz * 0.5 + 0.5) * 255;
      nimg.data[i + 3] = 255;
    }
  }
  nctx.putImageData(nimg, 0, 0);

  const map = new CanvasTexture(color);
  const roughnessMap = new CanvasTexture(rough);
  const normalMap = new CanvasTexture(normal);
  map.colorSpace = SRGBColorSpace;
  roughnessMap.colorSpace = LinearSRGBColorSpace;
  normalMap.colorSpace = LinearSRGBColorSpace;
  for (const tex of [map, roughnessMap, normalMap]) {
    tex.wrapS = tex.wrapT = RepeatWrapping;
    tex.repeat.set(12, 12);
    tex.needsUpdate = true;
  }
  return { map, roughnessMap, normalMap };
}

/** Tiled metal-panel color, roughness, and normal maps for the platform. */
export function useDeckTextures(): DeckTextures | null {
  const [textures, setTextures] = useState<DeckTextures | null>(null);

  useEffect(() => {
    const created = buildDeckTextures();
    setTextures(created);
    return () => {
      created.map.dispose();
      created.roughnessMap.dispose();
      created.normalMap.dispose();
    };
  }, []);

  return textures;
}
