"use client";

import { useMemo } from "react";
import { ShowScreen } from "@/components/show/show-screen";
import type { FamilyShow as Show } from "@/lib/photos/types";
import { countItems } from "@/lib/photos/wording";

/** Guests may be on a phone's data plan, and may not watch to the end. */
const DOWNLOAD_AHEAD = 15;

export function FamilyShow({ show }: { show: Show }) {
  // Medium is the only copy guests get, so it takes the place of the large one that's downloaded ahead.
  const slides = useMemo(
    () => show.slides.map((slide) => ({ ...slide, urls: { large: slide.urls.medium, clip: slide.urls.clip } })),
    [show],
  );
  return (
    <ShowScreen
      title={`${show.year} in Review`}
      slides={slides}
      message={`${countItems(slides.map(({ videoSeconds }) => ({ video: videoSeconds })))} from our year.`}
      downloadAhead={DOWNLOAD_AHEAD}
    />
  );
}
