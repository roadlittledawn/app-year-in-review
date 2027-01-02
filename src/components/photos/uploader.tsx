"use client";

import { useState, useSyncExternalStore } from "react";
import { api } from "@/lib/auth/client";
import { inspectChoice, type Choice } from "@/lib/photos/choice";
import { isPhoneOrTablet, leaveOutHeic, sortFiles, type Item } from "@/lib/photos/pairs";
import { canOpen, itemFingerprint } from "@/lib/photos/prepare";
import type { PhotoCheckResponse } from "@/lib/photos/types";
import { readVideoDetails, type VideoDetails } from "@/lib/photos/video-details";
import { count, countItems } from "@/lib/photos/wording";
import { readMetadata } from "@/lib/show/metadata";
import { AddDialog } from "./add-dialog";
import { TrimDialog } from "./trim-dialog";
import type { LeftOut, Upload } from "./use-uploads";

interface Props {
  authBaseUrl: string;
  year: number;
  /** The show has started, so adding anything needs confirming. */
  started: boolean;
  uploads: Upload[];
  leftOut: LeftOut;
  busy: boolean;
  onAdd: (items: Item<File>[], addToStartedShow: boolean, leftOut: LeftOut) => void;
  onRetry: (addToStartedShow: boolean) => void;
}

const PHOTOS = "image/jpeg,image/png";
/** Everything in an Apple Photos export. The extensions are for browsers that don't know the types. */
const EXPORTS = `${PHOTOS},image/heic,image/heif,.heic,.heif,video/mp4,video/quicktime,.mov`;
const never = () => () => {};

/** What an upload added, in a sentence. */
function summary(uploads: Upload[]): string {
  const done = uploads.filter((upload) => upload.status === "done");
  const added = uploads.filter((upload) => upload.added.file);
  const clips = uploads.filter((upload) => upload.added.clip).length;
  const same = done.filter((upload) => !upload.added.file && !upload.added.clip);
  return [
    added.length > 0 && `${countItems(added)} added.`,
    clips > 0 && `${count(clips, "Live Photo clip")} added.`,
    same.length > 0 && `${countItems(same)} already here, so skipped.`,
  ]
    .filter(Boolean)
    .join(" ");
}

export function Uploader({ authBaseUrl, year, started, uploads, leftOut, busy, onAdd, onRetry }: Props) {
  const failed = uploads.filter((upload) => upload.status === "failed");
  const finished = uploads.filter((upload) => upload.status === "done" || upload.status === "failed").length;
  // Starts as photos only, so a phone never offers video, even for a moment.
  const takesVideos = useSyncExternalStore(never, () => !isPhoneOrTablet(navigator), () => false);
  const { unsupported, heicCount } = leftOut;
  const converting = uploads.filter((upload) => upload.doing);
  const [checking, setChecking] = useState(false);
  /** Waiting for an answer: a new choice of files, or another try at the ones that failed. */
  const [asking, setAsking] = useState<{ choice: Choice<File>; leftOut: LeftOut } | "retry" | null>(null);
  const [trimming, setTrimming] = useState<{ choice: Choice<File>; items: Item<File>[]; leftOut: LeftOut } | null>(null);

  const choose = async (chosen: File[]) => {
    setChecking(true);
    const sorted = await sortFiles(chosen, readVideoDetails);
    const { items, heicCount } = await leaveOutHeic(sorted.items, canOpen);
    const leftOut = { unsupported: sorted.unsupported.map((file) => file.name), heicCount };
    const choice = await inspectChoice(
      items,
      year,
      async (item) => ({
        fingerprint: await itemFingerprint(item),
        takenAt: (item.video ?? (await readMetadata(item.file))).takenAt,
        video: !!item.video,
      }),
      async (photos) => (await api<PhotoCheckResponse>(authBaseUrl, `/api/years/${year}/photos/check`, { photos })).results,
    );
    setChecking(false);
    if (choice.fresh.size > 0 && (started || choice.others.size > 0 || choice.similar.size > 0)) setAsking({ choice, leftOut });
    else trimOrAdd(choice, choice.items, leftOut);
  };
  /** New videos are trimmed before anything uploads. */
  const trimOrAdd = (choice: Choice<File>, items: Item<File>[], leftOut: LeftOut) => {
    if (items.some(isNewVideo(choice))) setTrimming({ choice, items, leftOut });
    else onAdd(items, started, leftOut);
  };
  const isNewVideo = (choice: Choice<File>) => (item: Item<File>): item is Item<File> & { video: VideoDetails } => !!item.video && choice.fresh.has(item);
  const retry = () => {
    if (started) setAsking("retry");
    else onRetry(false);
  };

  return (
    <section aria-label="Add photos" className="flex flex-col gap-3">
      <input
        type="file"
        id="add-photos"
        className="peer sr-only"
        // Asking for JPEG makes an iPhone convert its HEIC photos before handing them over.
        accept={takesVideos ? EXPORTS : PHOTOS}
        multiple
        disabled={checking || trimming !== null}
        onChange={(event) => {
          const files = [...(event.target.files ?? [])];
          event.target.value = ""; // So the same photos can be chosen again.
          if (files.length) void choose(files);
        }}
      />
      <label
        htmlFor="add-photos"
        className="grid min-h-28 cursor-pointer place-items-center rounded-xl border border-dashed border-white/30 bg-panel px-4 text-center text-lg peer-focus-visible:outline-2 peer-focus-visible:outline-offset-3 peer-focus-visible:outline-gold hover:border-gold"
      >
        {checking ? "Checking your files…" : takesVideos ? "Add photos and videos" : "Add photos"}
      </label>

      {uploads.length > 0 && (
        <>
          <progress className="h-2 w-full appearance-none overflow-hidden rounded-full bg-panel [&::-moz-progress-bar]:bg-gold [&::-webkit-progress-bar]:bg-panel [&::-webkit-progress-value]:bg-gold" value={finished} max={uploads.length} aria-label="Upload progress" />
          <p role="status" className="text-sm text-muted">
            {busy ? `${finished} of ${uploads.length} finished. Keep this page open and in view: it slows down in the background.` : summary(uploads)}
          </p>
          {converting.length > 0 && (
            <ul className="text-sm tabular-nums text-muted">
              {converting.map((upload) => (
                <li key={upload.key} className="break-words">{upload.file.name}: {upload.doing}</li>
              ))}
            </ul>
          )}
        </>
      )}

      {uploads.length === 0 && takesVideos && (
        <p className="text-sm text-muted">
          From Apple Photos, use Export Unmodified Original, then choose everything in that folder. You can trim each video before it&apos;s added. Choosing it again adds only what&apos;s missing.
        </p>
      )}

      {(unsupported.length > 0 || heicCount > 0) && (
        <div role="alert" className="flex flex-col gap-2 rounded-xl border border-gold/50 p-4 text-sm">
          {heicCount > 0 && (
            <p>
              Left out {count(heicCount, "HEIC photo")}, because this browser can&apos;t open {heicCount === 1 ? "it" : "them"}. To add{" "}
              {heicCount === 1 ? "it" : "them"}, open this page in Safari on a Mac and choose the same files again.
            </p>
          )}
          {unsupported.length > 0 && (
            <p>
              Left out {count(unsupported.length, "file")} this app can&apos;t use:{" "}
              <span className="break-words text-muted">{unsupported.join(", ")}</span>
            </p>
          )}
        </div>
      )}

      {failed.length > 0 && (
        <div role="alert" className="rounded-xl border border-red-400/50 p-4 text-sm">
          <div className="flex items-center justify-between gap-4">
            <p>{count(failed.length, "upload")} didn&apos;t finish.</p>
            <button type="button" onClick={retry} className="min-h-11 rounded-lg border border-white/30 px-4 hover:border-gold">
              Try again
            </button>
          </div>
          <ul className="mt-2 max-h-48 overflow-auto text-muted">
            {failed.map((upload) => (
              <li key={upload.key} className="py-1">
                {upload.file.name}: {upload.error}
              </li>
            ))}
          </ul>
        </div>
      )}
      {asking && (
        <AddDialog
          year={year}
          started={started}
          choice={asking === "retry" ? null : asking.choice}
          onAdd={(items) => (asking === "retry" ? onRetry(started) : trimOrAdd(asking.choice, items, asking.leftOut))}
          onClose={() => setAsking(null)}
        />
      )}
      {trimming && (
        <TrimDialog
          videos={trimming.items.filter(isNewVideo(trimming.choice))}
          onDone={(parts) => {
            const isNew = isNewVideo(trimming.choice);
            onAdd(trimming.items.flatMap((item) => (isNew(item) ? (parts.has(item) ? [{ ...item, part: parts.get(item) }] : []) : [item])), started, trimming.leftOut);
            setTrimming(null);
          }}
          onCancel={() => setTrimming(null)}
        />
      )}
    </section>
  );
}
