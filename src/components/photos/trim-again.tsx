"use client";

import { useEffect, useRef, useState } from "react";
import { api } from "@/lib/auth/client";
import type { VideoPart } from "@/lib/photos/convert-video";
import { prepareVideo, sendVideo } from "@/lib/photos/send";
import { firstPart, isWhole } from "@/lib/photos/trim";
import type { MyPhoto, TrimPresignResponse } from "@/lib/photos/types";
import { TrimEditor } from "./trim-editor";

interface Props {
  photo: MyPhoto & { clipUrl: string; videoSeconds: number };
  authBaseUrl: string;
  year: number;
  onSaved: (photo: MyPhoto) => void;
  onClose: () => void;
}

/** Makes a video that's already here shorter. */
export function TrimAgain({ photo, authBaseUrl, year, onSaved, onClose }: Props) {
  const { clipUrl, videoSeconds: seconds } = photo;
  const dialog = useRef<HTMLDialogElement>(null);
  const [file, setFile] = useState<Blob | null>(null);
  const [part, setPart] = useState<VideoPart>(() => firstPart(seconds));
  const [doing, setDoing] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => dialog.current?.showModal(), []);
  useEffect(() => {
    const stop = new AbortController();
    fetch(clipUrl, { signal: stop.signal })
      .then(async (response) => {
        if (!response.ok) throw new Error(`Video answered ${response.status}`);
        setFile(await response.blob());
      })
      .catch(() => stop.signal.aborted || setError("The video couldn't be loaded. Close this and try again."));
    return () => stop.abort();
  }, [clipUrl]);

  const busy = doing !== null;
  useEffect(() => {
    if (!busy) return;
    const warn = (event: BeforeUnloadEvent) => event.preventDefault();
    window.addEventListener("beforeunload", warn);
    return () => window.removeEventListener("beforeunload", warn);
  }, [busy]);

  const save = async (video: Blob) => {
    setError(null);
    setDoing("converting");
    try {
      const prepared = await prepareVideo(video, part, setDoing);
      setDoing("uploading");
      const path = `/api/years/${year}/photos/${photo.id}/trim`;
      const { urls } = await api<TrimPresignResponse>(authBaseUrl, `${path}/presign`, {});
      await sendVideo(urls, prepared);
      const saved = await api<{ photo: MyPhoto }>(authBaseUrl, path, { videoSeconds: prepared.seconds });
      onSaved(saved.photo);
    } catch (problem) {
      setError(`${problem instanceof Error ? problem.message : "Something went wrong."} The video hasn't changed.`);
      setDoing(null);
    }
  };

  return (
    <dialog
      ref={dialog}
      aria-labelledby="trim-again-title"
      // Closing it partway would hide whether the new cut was saved.
      onKeyDown={(event) => busy && event.key === "Escape" && event.preventDefault()}
      onCancel={(event) => {
        event.stopPropagation();
        if (busy) event.preventDefault();
      }}
      onClose={(event) => {
        event.stopPropagation();
        onClose();
      }}
      className="m-auto w-[min(56rem,calc(100vw-2rem))] overscroll-contain rounded-2xl bg-panel p-5 text-paper backdrop:bg-black/70 sm:p-8"
    >
      <h2 id="trim-again-title" className="mb-6 text-2xl font-semibold">Choose the part to keep</h2>
      {file ? (
        <div inert={busy} className={busy ? "opacity-50" : ""}>
          <TrimEditor file={file} seconds={seconds} part={part} onPart={setPart} />
        </div>
      ) : (
        !error && <p role="status" className="text-muted">Loading the video…</p>
      )}
      <p className="mt-6 text-sm text-muted">
        What you cut can&apos;t be brought back here. To get it back, you&apos;d delete this video and add the original again.
      </p>
      {error && <p role="alert" className="mt-3 text-sm text-red-300">{error}</p>}
      <div className="mt-6 flex flex-wrap items-center gap-3 border-t border-white/10 pt-6">
        <button
          type="button"
          disabled={!file || busy || isWhole(part, seconds)}
          onClick={() => file && void save(file)}
          className="min-h-11 rounded-lg bg-gold px-5 font-medium text-night disabled:opacity-40"
        >
          Keep only this part
        </button>
        <button type="button" disabled={busy} onClick={() => dialog.current?.close()} className="min-h-11 rounded-lg border border-white/30 px-5 hover:border-gold disabled:opacity-40">
          Cancel
        </button>
        {busy && <p role="status" className="text-sm tabular-nums text-muted">Saving: {doing}. Keep this page in view.</p>}
      </div>
    </dialog>
  );
}
