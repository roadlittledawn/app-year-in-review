import { useCallback, useSyncExternalStore } from "react";
import { DEFAULT_SETTINGS, parseSettings, type ShowSettings } from "@/lib/show/settings";

const KEY = "yearinreview.show";
const listeners = new Set<() => void>();
let current: ShowSettings | null = null;

function read(): ShowSettings {
  if (!current) {
    let saved: string | null = null;
    try {
      saved = localStorage.getItem(KEY);
    } catch {
      // Storage can be blocked. Settings still work for this visit.
    }
    current = parseSettings(saved);
  }
  return current;
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => void listeners.delete(listener);
}

/** Slideshow settings, remembered on this device. */
export function useSettings() {
  const settings = useSyncExternalStore(subscribe, read, () => DEFAULT_SETTINGS);
  const update = useCallback((change: Partial<ShowSettings>) => {
    current = { ...read(), ...change };
    try {
      localStorage.setItem(KEY, JSON.stringify(current));
    } catch {
      // As above.
    }
    listeners.forEach((listener) => listener());
  }, []);
  return [settings, update] as const;
}
