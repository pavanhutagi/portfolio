"use client";

import { useLayoutEffect, useRef } from "react";

import { useFrame, useThree } from "@react-three/fiber";

/** Keep the WebGL buffer matched to the visible canvas size. */
export function ViewportSizer() {
  const gl = useThree((s) => s.gl);
  const setSize = useThree((s) => s.setSize);
  const setDpr = useThree((s) => s.setDpr);
  const frames = useRef(0);

  const sync = () => {
    const canvas = gl.domElement;
    const target =
      document.getElementById("fps-canvas") ??
      canvas.parentElement?.parentElement ??
      canvas.parentElement;
    if (!target) return;

    const width = Math.max(2, target.clientWidth || window.innerWidth);
    const height = Math.max(2, target.clientHeight || window.innerHeight);
    const dpr = Math.min(window.devicePixelRatio || 1, 1.5);
    const bw = Math.floor(width * dpr);
    const bh = Math.floor(height * dpr);
    if (canvas.width === bw && canvas.height === bh) return;

    setDpr(dpr);
    setSize(width, height);
    gl.setPixelRatio(dpr);
    gl.setSize(width, height, false);
    canvas.style.width = "100%";
    canvas.style.height = "100%";
    canvas.style.display = "block";
  };

  useLayoutEffect(() => {
    sync();
    const host = document.getElementById("fps-canvas");
    const ro = host ? new ResizeObserver(sync) : null;
    if (host && ro) ro.observe(host);
    window.addEventListener("resize", sync);
    return () => {
      ro?.disconnect();
      window.removeEventListener("resize", sync);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [gl, setSize, setDpr]);

  useFrame(() => {
    if (frames.current > 90) return;
    frames.current += 1;
    sync();
  });

  return null;
}
