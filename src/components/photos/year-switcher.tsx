import type { YearsResponse } from "@/lib/photos/types";
import { StartYear } from "./start-year";

interface Props extends YearsResponse {
  authBaseUrl: string;
  current: number;
}

/** Every started year, and a button for the next one when it's time. */
export function YearSwitcher({ authBaseUrl, current, years, canStart }: Props) {
  if (years.length < 2 && canStart === null) return null;
  return (
    <div className="mb-8 flex flex-wrap items-center gap-3">
      <nav aria-label="Years">
        <ul className="flex flex-wrap gap-2">
          {years.map(({ year }) => (
            <li key={year}>
              {/* A full page load, not next/link: that would skip the browser's warning during an upload. */}
              <a
                href={`/${year}`}
                aria-current={year === current ? "page" : undefined}
                className="grid min-h-11 place-items-center rounded-full border border-white/30 px-5 hover:border-gold aria-[current=page]:border-gold aria-[current=page]:bg-gold aria-[current=page]:font-medium aria-[current=page]:text-night"
              >
                {year}
              </a>
            </li>
          ))}
        </ul>
      </nav>
      {canStart !== null && <StartYear authBaseUrl={authBaseUrl} year={canStart} small />}
    </div>
  );
}
