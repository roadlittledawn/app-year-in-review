"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { ShowScreen } from "@/components/show/show-screen";
import { api } from "@/lib/auth/client";
import type { ShowResponse, ShowSlide } from "@/lib/photos/types";
import { countItems } from "@/lib/photos/wording";

interface Props {
  authBaseUrl: string;
  year: number;
  /** Plays only the signed-in person's photos, before the reveal. */
  preview?: boolean;
}

function describe(slides: ShowSlide[], preview: boolean): string {
  const photos = countItems(slides.map(({ videoSeconds }) => ({ video: videoSeconds })));
  if (!preview) return `${photos}, from both of you.`;
  if (slides.length === 0) return "There's nothing to preview yet. Add some photos first.";
  return `This is a preview with only your ${photos}. Nothing has been revealed, and the show hasn't started.`;
}

export function YearShow({ authBaseUrl, year, preview = false }: Props) {
  const [show, setShow] = useState<ShowResponse | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    api<ShowResponse>(authBaseUrl, `/api/years/${year}/${preview ? "preview" : "show"}`).then(setShow, (problem: unknown) =>
      setError(problem instanceof Error ? problem.message : "Something went wrong"),
    );
  }, [authBaseUrl, preview, year]);

  return (
    <ShowScreen
      title={preview ? `Your ${year} preview` : `${year} in Review`}
      slides={show?.slides}
      message={error ? `${error}.` : show ? describe(show.slides, preview) : `Getting the ${preview ? "preview" : "show"} ready…`}
      error={error !== null}
      footer={<Link href={`/${year}`} className="underline hover:text-paper">Back to my photos</Link>}
    />
  );
}
