"use client";

import { useEffect } from "react";

import { hydrateTheme, useAppStore } from "@/store/use-app-store";

import { MusicAudio, MusicControls } from "./MusicPlayer";
import { ThemeToggle } from "./ThemeToggle";

type HudOverlayProps = {
  /** Free-cursor mode (unlocked): icons are clickable. */
  interactive: boolean;
};

export function HudOverlay({ interactive }: HudOverlayProps) {
  const toggleTheme = useAppStore((s) => s.toggleTheme);
  const isPlaying = useAppStore((s) => s.isPlaying);
  const play = useAppStore((s) => s.play);
  const stop = useAppStore((s) => s.stop);
  const nextTrack = useAppStore((s) => s.nextTrack);
  const prevTrack = useAppStore((s) => s.prevTrack);
  const riding = useAppStore((s) => s.riding);
  const nearBike = useAppStore((s) => s.nearBike);
  useEffect(() => {
    hydrateTheme();
  }, []);

  useEffect(() => {
    document.body.classList.toggle("is-walking", !interactive);
    return () => document.body.classList.remove("is-walking");
  }, [interactive]);

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.metaKey || event.ctrlKey || event.altKey) return;
      const target = event.target as HTMLElement | null;
      if (target && (target.tagName === "INPUT" || target.tagName === "TEXTAREA")) return;

      switch (event.code) {
        case "KeyT":
          event.preventDefault();
          toggleTheme();
          break;
        case "KeyM":
          event.preventDefault();
          if (isPlaying) stop();
          else play();
          break;
        case "BracketLeft":
          event.preventDefault();
          prevTrack();
          break;
        case "BracketRight":
          event.preventDefault();
          nextTrack();
          break;
        default:
          break;
      }
    };

    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [toggleTheme, isPlaying, play, stop, nextTrack, prevTrack]);

  return (
    <>
      <MusicAudio />
      <div className={`hud-root${interactive ? " is-interactive" : ""}`}>
        <div className="hud-vignette" />

        <div className="hud-dock-left" aria-label="HUD controls">
          <div className="hud-icon-stack">
            <ThemeToggle />
          </div>
          <MusicControls />
        </div>

        <div className="hud-dock-right" aria-label="HUD status">
          {riding ? (
            <p className="hud-prompt">
              Hop off<span>[E]</span>
            </p>
          ) : nearBike ? (
            <p className="hud-prompt">
              Hop on<span>[E]</span>
            </p>
          ) : interactive ? (
            <p className="hud-prompt">
              Walk<span>[Click world]</span>
            </p>
          ) : (
            <p className="hud-prompt">
              Free cursor<span>[Esc]</span>
            </p>
          )}
        </div>
      </div>
    </>
  );
}
