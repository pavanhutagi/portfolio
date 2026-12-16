"use client";

import { create } from "zustand";

import { playlist } from "@/configs/playlist";

export type ThemeMode = "dark" | "light";

type AppState = {
  theme: ThemeMode;
  toggleTheme: () => void;
  setTheme: (theme: ThemeMode) => void;

  trackIndex: number;
  isPlaying: boolean;
  play: () => void;
  stop: () => void;
  nextTrack: () => void;
  prevTrack: () => void;

  /** First-person bike on the far-edge loop. */
  riding: boolean;
  nearBike: boolean;
  setRiding: (riding: boolean) => void;
  setNearBike: (nearBike: boolean) => void;
};

function readStoredTheme(): ThemeMode {
  if (typeof window === "undefined") return "dark";
  const stored = window.localStorage.getItem("portfolio-theme");
  return stored === "light" || stored === "dark" ? stored : "dark";
}

/** App UI state — theme + mini music player. */
export const useAppStore = create<AppState>((set, get) => ({
  theme: "dark",
  setTheme: (theme) => {
    if (typeof window !== "undefined") {
      window.localStorage.setItem("portfolio-theme", theme);
      document.documentElement.dataset.theme = theme;
    }
    set({ theme });
  },
  toggleTheme: () => {
    const next = get().theme === "dark" ? "light" : "dark";
    get().setTheme(next);
  },

  trackIndex: 0,
  isPlaying: false,
  play: () => set({ isPlaying: true }),
  stop: () => set({ isPlaying: false }),
  nextTrack: () =>
    set((state) => ({
      trackIndex: (state.trackIndex + 1) % playlist.length,
      isPlaying: true,
    })),
  prevTrack: () =>
    set((state) => ({
      trackIndex: (state.trackIndex - 1 + playlist.length) % playlist.length,
      isPlaying: true,
    })),

  riding: false,
  nearBike: false,
  setRiding: (riding) => {
    if (get().riding === riding) return;
    set({ riding });
  },
  setNearBike: (nearBike) => {
    if (get().nearBike === nearBike) return;
    set({ nearBike });
  },
}));

/** Hydrate theme from localStorage after mount (avoids SSR mismatch). */
export function hydrateTheme() {
  const theme = readStoredTheme();
  useAppStore.getState().setTheme(theme);
}
