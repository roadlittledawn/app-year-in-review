"use client";

import { useState } from "react";
import { api } from "@/lib/auth/client";
import { pairClips } from "@/lib/photos/pairs";
import { fingerprint } from "@/lib/photos/prepare";
import type { ClipPresignResponse, MyPhoto } from "@/lib/photos/types";

interface Progress {
  total: number;
  finished: number;
  added: number;
  already: number;
  unmatched: number;
  failed: number;
}

const PARALLEL = 3;

/** Adds the moving part of Live Photos to photos that are already here. Kept apart from photo uploads. */
export function ClipUploader({ authBaseUrl, onSaved }: { authBaseUrl: string; onSaved: (photo: MyPhoto) => void }) {
  const [progress, setProgress] = useState<Progress | null>(null);
  const busy = progress !== null && progress.finished < progress.total;

  const addClip = async (photo: File, clip: File): Promise<"added" | "already" | "unmatched"> => {
    const print = await fingerprint(photo);
    const target = await api<ClipPresignResponse>(authBaseUrl, "/api/photos/clip/presign", { fingerprint: print });
    if (target.status !== "upload") return target.status === "attached" ? "already" : "unmatched";
    const response = await fetch(target.url, { method: "PUT", headers: { "Content-Type": "video/mp4" }, body: clip });
    if (!response.ok) throw new Error("The upload was interrupted.");
    const { photo: saved } = await api<{ photo: MyPhoto }>(authBaseUrl, "/api/photos/clip", { fingerprint: print });
    onSaved(saved);
    return "added";
  };

  const add = async (files: File[]) => {
    const { pairs, alone } = pairClips(files);
    const count = (change: Partial<Progress>) =>
      setProgress((old) => {
        const next = { ...old! };
        for (const [key, by] of Object.entries(change) as [keyof Progress, number][]) next[key] += by;
        return next;
      });
    setProgress({ total: pairs.length, finished: 0, added: 0, already: 0, unmatched: alone.length, failed: 0 });
    const queue = [...pairs];
    await Promise.all(
      Array.from({ length: PARALLEL }, async () => {
        for (let pair = queue.shift(); pair; pair = queue.shift()) {
          try {
            count({ [await addClip(pair.photo, pair.clip)]: 1, finished: 1 });
          } catch {
            count({ failed: 1, finished: 1 });
          }
        }
      }),
    );
  };

  return (
    <section aria-label="Live Photos" className="flex flex-col gap-2">
      <input
        type="file"
        id="add-clips"
        className="peer sr-only"
        accept="image/jpeg,image/png,video/mp4"
        multiple
        disabled={busy}
        onChange={(event) => {
          const files = [...(event.target.files ?? [])];
          event.target.value = "";
          if (files.length) void add(files);
        }}
      />
      <label
        htmlFor="add-clips"
        className="flex min-h-11 w-fit cursor-pointer items-center rounded-lg border border-white/30 px-5 peer-focus-visible:outline-2 peer-focus-visible:outline-offset-3 peer-focus-visible:outline-gold peer-disabled:opacity-40 hover:border-gold"
      >
        Add Live Photo clips
      </label>
      <p role="status" className="text-sm text-muted">
        {!progress && "On a Mac: choose the photos and their MP4 clips together. Photos already here aren't added twice."}
        {busy && `${progress.finished} of ${progress.total} clips finished. Keep this page open.`}
        {progress && !busy && [
          progress.total + progress.unmatched === 0 && "No MP4 clips in that selection.",
          progress.added > 0 && `${progress.added} clips added.`,
          progress.already > 0 && `${progress.already} already here.`,
          progress.unmatched > 0 && `${progress.unmatched} didn't match any of your photos.`,
          progress.failed > 0 && `${progress.failed} failed. Choose them again to retry.`,
        ].filter(Boolean).join(" ")}
      </p>
    </section>
  );
}
