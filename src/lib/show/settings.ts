import type { Order } from "./slides";

export const THEMES = { classic: "Classic", kenburns: "Ken Burns" } as const;
export type ThemeName = keyof typeof THEMES;

export interface ShowSettings {
  theme: ThemeName;
  seconds: number;
  order: Order;
  captions: boolean;
  places: boolean;
  /** Play the moving part of Live Photos. */
  live: boolean;
  /** Play videos with their sound. Live Photos are always silent. */
  sound: boolean;
}

export const MIN_SECONDS = 3;
export const MAX_SECONDS = 30;
export const DEFAULT_SETTINGS: ShowSettings = {
  theme: "classic",
  seconds: 8,
  order: "earliest",
  captions: true,
  places: true,
  live: true,
  sound: true,
};

/** Reads saved settings, replacing anything missing or invalid with its default. */
export function parseSettings(json: string | null): ShowSettings {
  let saved: Partial<Record<keyof ShowSettings, unknown>> = {};
  try {
    const value: unknown = JSON.parse(json ?? "{}");
    if (value && typeof value === "object") saved = value;
  } catch {
    // Damaged settings aren't worth stopping the show for.
  }
  const d = DEFAULT_SETTINGS;
  return {
    theme: saved.theme === "classic" || saved.theme === "kenburns" ? saved.theme : d.theme,
    seconds:
      typeof saved.seconds === "number" && Number.isFinite(saved.seconds)
        ? Math.min(MAX_SECONDS, Math.max(MIN_SECONDS, Math.round(saved.seconds)))
        : d.seconds,
    order: saved.order === "earliest" || saved.order === "latest" ? saved.order : d.order,
    captions: typeof saved.captions === "boolean" ? saved.captions : d.captions,
    places: typeof saved.places === "boolean" ? saved.places : d.places,
    live: typeof saved.live === "boolean" ? saved.live : d.live,
    sound: typeof saved.sound === "boolean" ? saved.sound : d.sound,
  };
}
