import { BadRequest, type Services } from "./service";
import type { YearSummary, YearsResponse } from "./types";

export interface YearRepo {
  /** Every started year, newest first. */
  list(): Promise<YearSummary[]>;
  /** Does nothing when the year has already been started. */
  start(year: number): Promise<void>;
}

// Where we live. The server's own clock is on UTC, which reaches the new year hours too early.
const yearFormat = new Intl.DateTimeFormat("en-US", { year: "numeric", timeZone: "America/Los_Angeles" });

/** The current calendar year, unless it or a later one has been started. */
function startable(years: YearSummary[], now: Date): number | null {
  const current = Number(yearFormat.format(now));
  return years.every(({ year }) => year < current) ? current : null;
}

export async function listYears(s: Pick<Services, "years">, now = new Date()): Promise<YearsResponse> {
  const years = await s.years.list();
  return { years, canStart: startable(years, now) };
}

/** The year is named in the request, so a page left open over New Year can't start a different one. */
export async function startYear(s: Pick<Services, "years">, body: unknown, now = new Date()): Promise<YearsResponse> {
  const year = (body as { year?: unknown } | null)?.year;
  if (typeof year !== "number") throw new BadRequest("year isn't valid");
  const { years, canStart } = await listYears(s, now);
  // Already started is fine: the other person may have just pressed the button too.
  if (!years.some((started) => started.year === year)) {
    if (year !== canStart) throw new BadRequest("That year can't be started");
    await s.years.start(year);
  }
  return listYears(s, now);
}
