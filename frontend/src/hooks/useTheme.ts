import { useCallback, useEffect, useSyncExternalStore } from "react";

type Theme = "light" | "dark";
const THEME_STORAGE_KEY = "wattwise-theme";

let currentTheme: Theme = (() => {
  if (typeof window === "undefined") return "light";
  const stored = localStorage.getItem(THEME_STORAGE_KEY);
  return stored === "dark" ? "dark" : "light";
})();

const listeners = new Set<() => void>();

function applyThemeToDocument(next: Theme) {
  if (typeof document !== "undefined") {
    const root = document.documentElement;
    root.classList.remove("light", "dark");
    root.classList.add(next);
  }
  if (typeof window !== "undefined") {
    localStorage.setItem(THEME_STORAGE_KEY, next);
  }
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

function getSnapshot(): Theme {
  return currentTheme;
}

export function useTheme() {
  const theme = useSyncExternalStore(subscribe, getSnapshot, (): Theme => "light");

  useEffect(() => {
    applyThemeToDocument(theme);
  }, [theme]);

  const setTheme = useCallback((next: Theme | ((prev: Theme) => Theme)) => {
    const resolved = typeof next === "function" ? next(currentTheme) : next;
    if (resolved !== currentTheme) {
      currentTheme = resolved;
      applyThemeToDocument(resolved);
      listeners.forEach((l) => l());
    }
  }, []);

  const toggleTheme = useCallback(() => {
    setTheme((prev) => (prev === "light" ? "dark" : "light"));
  }, [setTheme]);

  return { theme, setTheme, toggleTheme };
}
