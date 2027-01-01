"use client";

import { useState, useSyncExternalStore } from "react";
import { checkYears, type YearCheck } from "@/lib/photos/other-years";
import { isPhoneOrTablet, leaveOutHeic } from "@/lib/photos/pairs";
import { canOpen } from "@/lib/photos/prepare";
import { readMetadata } from "@/lib/show/metadata";
import { AddDialog } from "./add-dialog";
import type { LeftOut, Upload } from "./use-uploads";

interface Props {
  year: number;
  /** The show has started, so adding anything needs confirming. */
  started: boolean;
  uploads: Upload[];
  leftOut: LeftOut;
  busy: boolean;
  onAdd: (files: File[], addToStartedShow: boolean, heicCount: number) => void;
  onRetry: (addToStartedShow: boolean) => void;
}

const PHOTOS = "image/jpeg,image/png";
/** Everything in an Apple Photos export. The extensions are for browsers that don't know the types. */
const EXPORTS = `${PHOTOS},image/heic,image/heif,.heic,.heif,video/mp4,video/quicktime,.mov`;
const never = () => () => {};

const count = (amount: number, thing: string) => `${amount} ${thing}${amount === 1 ? "" : "s"}`;

/** What an upload added, in a sentence. */
function summary(uploads: Upload[]): string {
  const done = uploads.filter((upload) => upload.status === "done");
  const photos = uploads.filter((upload) => upload.added.photo).length;
  const clips = uploads.filter((upload) => upload.added.clip).length;
  const same = done.filter((upload) => !upload.added.photo && !upload.added.clip).length;
  return [
    photos > 0 && `${count(photos, "photo")} added.`,
    clips > 0 && `${count(clips, "Live Photo clip")} added.`,
    same > 0 && `${count(same, "photo")} already here, so skipped.`,
  ]
    .filter(Boolean)
    .join(" ");
}

export function Uploader({ year, started, uploads, leftOut, busy, onAdd, onRetry }: Props) {
  const failed = uploads.filter((upload) => upload.status === "failed");
  const finished = uploads.filter((upload) => upload.status === "done" || upload.status === "failed").length;
  // Starts as photos only, so a phone never offers video, even for a moment.
  const takesClips = useSyncExternalStore(never, () => !isPhoneOrTablet(navigator), () => false);
  const { unmatched, unsupported, heicCount } = leftOut;
  const [checking, setChecking] = useState(false);
  /** Waiting for an answer: a new choice of files, or another try at the ones that failed. */
  const [asking, setAsking] = useState<(YearCheck<File> & { heicCount: number }) | "retry" | null>(null);

  const choose = async (chosen: File[]) => {
    setChecking(true);
    const { files, heicCount } = await leaveOutHeic(chosen, canOpen);
    const check = await checkYears(files, year, async (photo) => (await readMetadata(photo)).takenAt);
    setChecking(false);
    if (check.photoCount > 0 && (started || check.otherCount > 0)) setAsking({ ...check, heicCount });
    else onAdd(files, false, heicCount);
  };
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
        accept={takesClips ? EXPORTS : PHOTOS}
        multiple
        disabled={checking}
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
        {checking ? "Checking dates…" : "Add photos"}
      </label>

      {uploads.length > 0 && (
        <>
          <progress className="h-2 w-full appearance-none overflow-hidden rounded-full bg-panel [&::-moz-progress-bar]:bg-gold [&::-webkit-progress-bar]:bg-panel [&::-webkit-progress-value]:bg-gold" value={finished} max={uploads.length} aria-label="Upload progress" />
          <p role="status" className="text-sm text-muted">
            {busy ? `${finished} of ${uploads.length} finished. Keep this page open and in view: it slows down in the background.` : summary(uploads)}
          </p>
        </>
      )}

      {uploads.length === 0 && takesClips && (
        <p className="text-sm text-muted">
          From Apple Photos, use Export Unmodified Original, then choose everything in that folder. Choosing it again adds only what&apos;s missing.
        </p>
      )}

      {(unmatched.length > 0 || unsupported.length > 0 || heicCount > 0) && (
        <div role="alert" className="flex flex-col gap-2 rounded-xl border border-gold/50 p-4 text-sm">
          {heicCount > 0 && (
            <p>
              Left out {count(heicCount, "HEIC photo")}, because this browser can&apos;t open {heicCount === 1 ? "it" : "them"}. To add{" "}
              {heicCount === 1 ? "it" : "them"}, open this page in Safari on a Mac and choose the same files again.
            </p>
          )}
          {unmatched.length > 0 && (
            <p>
              Left out {count(unmatched.length, "clip")} with no photo of the same name chosen:{" "}
              <span className="break-words text-muted">{unmatched.join(", ")}</span>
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
                {upload.photo.name}: {upload.error}
              </li>
            ))}
          </ul>
        </div>
      )}
      {asking && (
        <AddDialog
          year={year}
          started={started}
          others={asking !== "retry" && asking.otherCount > 0 ? asking : null}
          onAdd={() => (asking === "retry" ? onRetry(started) : onAdd(asking.files, started, asking.heicCount))}
          onLeaveOut={() => asking !== "retry" && onAdd(asking.withoutOthers, started, asking.heicCount)}
          onClose={() => setAsking(null)}
        />
      )}
    </section>
  );
}
