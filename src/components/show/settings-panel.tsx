"use client";

import { MAX_SECONDS, MIN_SECONDS, THEMES, type ShowSettings, type ThemeName } from "@/lib/show/settings";

interface Props {
  settings: ShowSettings;
  onChange: (change: Partial<ShowSettings>) => void;
}

function Choice<T extends string>(props: {
  legend: string;
  name: string;
  value: T;
  options: [T, string][];
  onChange: (value: T) => void;
}) {
  return (
    <fieldset>
      <legend className="mb-2 text-sm text-muted">{props.legend}</legend>
      <div className="flex gap-2">
        {props.options.map(([value, label]) => (
          <label
            key={value}
            className="flex min-h-11 flex-1 cursor-pointer items-center justify-center rounded-lg border border-white/15 px-4 has-checked:border-gold has-checked:bg-gold has-checked:text-night has-focus-visible:outline-2 has-focus-visible:outline-offset-3 has-focus-visible:outline-gold"
          >
            <input
              type="radio"
              className="sr-only"
              name={props.name}
              checked={props.value === value}
              onChange={() => props.onChange(value)}
            />
            {label}
          </label>
        ))}
      </div>
    </fieldset>
  );
}

function Toggle(props: { label: string; checked: boolean; onChange: (checked: boolean) => void }) {
  return (
    <label className="flex min-h-11 cursor-pointer items-center gap-3">
      <input
        type="checkbox"
        className="size-5 accent-gold"
        checked={props.checked}
        onChange={(event) => props.onChange(event.target.checked)}
      />
      {props.label}
    </label>
  );
}

export function SettingsPanel({ settings, onChange }: Props) {
  return (
    <div className="flex flex-col gap-5">
      <Choice<ThemeName>
        legend="Theme"
        name="theme"
        value={settings.theme}
        options={Object.entries(THEMES) as [ThemeName, string][]}
        onChange={(theme) => onChange({ theme })}
      />
      <Choice
        legend="Order"
        name="order"
        value={settings.order}
        options={[
          ["earliest", "Earliest first"],
          ["latest", "Latest first"],
        ]}
        onChange={(order) => onChange({ order })}
      />
      <label className="block">
        <span className="mb-2 flex justify-between text-sm text-muted">
          Time per photo <span className="text-paper">{settings.seconds} seconds</span>
        </span>
        <input
          type="range"
          className="h-11 w-full accent-gold"
          min={MIN_SECONDS}
          max={MAX_SECONDS}
          value={settings.seconds}
          onChange={(event) => onChange({ seconds: Number(event.target.value) })}
        />
      </label>
      <div className="flex flex-wrap gap-x-8">
        <Toggle label="Captions" checked={settings.captions} onChange={(captions) => onChange({ captions })} />
        <Toggle label="Places" checked={settings.places} onChange={(places) => onChange({ places })} />
        <Toggle label="Live Photos" checked={settings.live} onChange={(live) => onChange({ live })} />
        <Toggle label="Video sound" checked={settings.sound} onChange={(sound) => onChange({ sound })} />
      </div>
    </div>
  );
}
