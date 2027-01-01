"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { ShowScreen } from "@/components/show/show-screen";
import { api } from "@/lib/auth/client";
import type { ShowResponse } from "@/lib/photos/types";

export function SharedShow({ authBaseUrl, year }: { authBaseUrl: string; year: number }) {
  const [show, setShow] = useState<ShowResponse | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    api<ShowResponse>(authBaseUrl, `/api/years/${year}/show`).then(setShow, (problem: unknown) =>
      setError(problem instanceof Error ? problem.message : "Something went wrong"),
    );
  }, [authBaseUrl, year]);

  return (
    <ShowScreen
      title={`${year} in Review`}
      slides={show?.slides}
      message={error ? `${error}.` : show ? `${show.slides.length} photos, from both of you.` : "Getting the show ready…"}
      error={error !== null}
      footer={<Link href={`/${year}`} className="underline hover:text-paper">Back to my photos</Link>}
    />
  );
}
