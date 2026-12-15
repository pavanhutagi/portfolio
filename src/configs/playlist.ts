export type Track = {
  id: string;
  title: string;
  src: string;
};

/** Short generated ambient loops for the HUD mini-player. */
export const playlist: Track[] = [
  { id: "pulse-grid", title: "Pulse Grid", src: "/music/pulse-grid.wav" },
  { id: "night-drift", title: "Night Drift", src: "/music/night-drift.wav" },
  { id: "neon-shimmer", title: "Neon Shimmer", src: "/music/neon-shimmer.wav" },
];
