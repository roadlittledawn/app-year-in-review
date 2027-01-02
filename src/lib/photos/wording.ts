export const count = (amount: number, thing: string) => `${amount} ${thing}${amount === 1 ? "" : "s"}`;

/** "3 photos", "1 video" or "3 photos and 1 video". */
export function countItems(items: { video: unknown }[]): string {
  const videos = items.filter((item) => item.video).length;
  const photos = items.length - videos;
  return [(photos > 0 || videos === 0) && count(photos, "photo"), videos > 0 && count(videos, "video")].filter(Boolean).join(" and ");
}

/** 12.4 seconds as "0:12". */
export function clock(seconds: number): string {
  const whole = Math.round(seconds);
  return `${Math.floor(whole / 60)}:${String(whole % 60).padStart(2, "0")}`;
}

/** 62.44 seconds as "1:02.4". */
export function preciseClock(seconds: number): string {
  const tenths = Math.round(seconds * 10);
  return `${Math.floor(tenths / 600)}:${String(Math.floor((tenths % 600) / 10)).padStart(2, "0")}.${tenths % 10}`;
}
