"use client";

import { useAppStore } from "@/store/use-app-store";

import { IconMoon, IconSun } from "./icons";

export function ThemeToggle() {
  const theme = useAppStore((s) => s.theme);
  const toggleTheme = useAppStore((s) => s.toggleTheme);
  const isDark = theme === "dark";

  return (
    <button
      type="button"
      className={`hud-icon hud-hit${isDark ? " is-active" : ""}`}
      aria-label={isDark ? "Switch to light theme" : "Switch to dark theme"}
      title="Toggle theme (T)"
      onClick={toggleTheme}
      onPointerDown={(e) => e.stopPropagation()}
    >
      {isDark ? <IconMoon /> : <IconSun />}
    </button>
  );
}
