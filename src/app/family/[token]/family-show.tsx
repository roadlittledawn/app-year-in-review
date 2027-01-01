"use client";

import { useMemo } from "react";
import { ShowScreen } from "@/components/show/show-screen";
import type { FamilyShow as Show } from "@/lib/photos/types";

export function FamilyShow({ show }: { show: Show }) {
  // Medium is the only copy guests get, so it takes the place of the large one that's downloaded ahead.
  const slides = useMemo(
    () => show.slides.map((slide) => ({ ...slide, urls: { large: slide.urls.medium, clip: slide.urls.clip } })),
    [show],
  );
  const count = slides.length;
  return <ShowScreen title={`${show.year} in Review`} slides={slides} message={`${count} favorite ${count === 1 ? "photo" : "photos"} from our year.`} />;
}
