"use client";

import { useEffect, useRef } from "react";

import { playlist } from "@/configs/playlist";
import { useAppStore } from "@/store/use-app-store";

import { IconNext, IconPlay, IconPrev, IconStop } from "./icons";

/** Keeps the shared Audio element in sync with the store. Renders nothing. */
export function MusicAudio() {
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const trackIndex = useAppStore((s) => s.trackIndex);
  const isPlaying = useAppStore((s) => s.isPlaying);
  const track = playlist[trackIndex] ?? playlist[0];

  useEffect(() => {
    const audio = new Audio();
    audio.loop = true;
    audio.preload = "auto";
    audio.volume = 0.55;
    audioRef.current = audio;
    return () => {
      audio.pause();
      audio.removeAttribute("src");
      audio.load();
      audioRef.current = null;
    };
  }, []);

  useEffect(() => {
    const audio = audioRef.current;
    if (!audio || !track) return;

    let cancelled = false;
    const nextSrc = new URL(track.src, window.location.origin).href;
    const srcChanged = audio.src !== nextSrc;

    if (srcChanged) {
      audio.src = track.src;
      audio.load();
    }

    if (!isPlaying) {
      audio.pause();
      audio.currentTime = 0;
      return;
    }

    const tryPlay = () => {
      if (cancelled) return;
      void audio.play().catch(() => {
        if (!cancelled) useAppStore.getState().stop();
      });
    };

    if (audio.readyState >= HTMLMediaElement.HAVE_CURRENT_DATA) {
      tryPlay();
    } else {
      audio.addEventListener("canplay", tryPlay, { once: true });
    }

    return () => {
      cancelled = true;
      audio.removeEventListener("canplay", tryPlay);
    };
  }, [track, trackIndex, isPlaying]);

  return null;
}

export function MusicControls() {
  const isPlaying = useAppStore((s) => s.isPlaying);
  const trackIndex = useAppStore((s) => s.trackIndex);
  const play = useAppStore((s) => s.play);
  const stop = useAppStore((s) => s.stop);
  const nextTrack = useAppStore((s) => s.nextTrack);
  const prevTrack = useAppStore((s) => s.prevTrack);
  const track = playlist[trackIndex] ?? playlist[0];

  return (
    <div className={`hud-player${isPlaying ? " is-live" : ""}`} role="group" aria-label="Music player">
      <div className="hud-player-controls">
        <button
          type="button"
          className="hud-player-btn hud-hit"
          aria-label="Previous track"
          title="Previous track ([)"
          onClick={prevTrack}
          onPointerDown={(e) => e.stopPropagation()}
        >
          <IconPrev />
        </button>
        <button
          type="button"
          className="hud-player-btn hud-hit"
          aria-label={isPlaying ? "Stop music" : "Play music"}
          title="Play / Stop (M)"
          onClick={() => (isPlaying ? stop() : play())}
          onPointerDown={(e) => e.stopPropagation()}
        >
          {isPlaying ? <IconStop /> : <IconPlay />}
        </button>
        <button
          type="button"
          className="hud-player-btn hud-hit"
          aria-label="Next track"
          title="Next track (])"
          onClick={nextTrack}
          onPointerDown={(e) => e.stopPropagation()}
        >
          <IconNext />
        </button>
      </div>
      <div className="hud-player-readout">
        <span className="hud-player-kicker">
          {isPlaying ? "Live" : "Audio"}
          <span className="hud-player-eq" aria-hidden="true">
            <i />
            <i />
            <i />
            <i />
          </span>
        </span>
        <span className="hud-player-title" title={track.title}>
          {track.title}
        </span>
      </div>
    </div>
  );
}
