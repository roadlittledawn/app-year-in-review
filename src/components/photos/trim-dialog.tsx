"use client";

import { useEffect, useRef, useState } from "react";
import type { VideoPart } from "@/lib/photos/convert-video";
import type { Item } from "@/lib/photos/pairs";
import { firstPart, isWhole } from "@/lib/photos/trim";
import { MAX_VIDEO_SECONDS } from "@/lib/photos/types";
import { TrimEditor } from "./trim-editor";

type Video = Item<File> & { video: NonNullable<Item<File>["video"]> };

interface Props {
  videos: Video[];
  /** The part to keep of each video. One that was skipped isn't in it. */
  onDone: (parts: Map<Item<File>, VideoPart>) => void;
  onCancel: () => void;
}

/** Goes through the chosen videos one at a time, before anything uploads. */
export function TrimDialog({ videos, onDone, onCancel }: Props) {
  const dialog = useRef<HTMLDialogElement>(null);
  useEffect(() => dialog.current?.showModal(), []);
  const [position, setPosition] = useState(0);
  const [parts, setParts] = useState<Map<Item<File>, VideoPart>>(new Map());
  const current = videos[position];
  const { seconds } = current.video;
  const [part, setPart] = useState(() => firstPart(seconds));

  const remaining = videos.slice(position);
  const canAddRest = remaining.length > 1 && remaining.every(({ video }) => video.seconds <= MAX_VIDEO_SECONDS);

  const next = (kept: Map<Item<File>, VideoPart>) => {
    const following = videos[position + 1];
    if (!following) return onDone(kept);
    setParts(kept);
    setPosition(position + 1);
    setPart(firstPart(following.video.seconds));
  };

  return (
    <dialog
      ref={dialog}
      aria-labelledby="trim-title"
      // Escape would throw away the parts already chosen. Cancel is there for that.
      // Stopped at the key too, because a second Escape closes a dialog whatever it says.
      onKeyDown={(event) => event.key === "Escape" && event.preventDefault()}
      onCancel={(event) => event.preventDefault()}
      onClose={onCancel}
      className="m-auto w-[min(56rem,calc(100vw-2rem))] overscroll-contain rounded-2xl bg-panel p-5 text-paper backdrop:bg-black/70 sm:p-8"
    >
      <div className="mb-6 flex flex-wrap items-baseline justify-between gap-x-4">
        <h2 id="trim-title" className="text-2xl font-semibold">Choose the part to keep</h2>
        <p className="text-sm break-all text-muted">
          {current.file.name}
          {videos.length > 1 && `, video ${position + 1} of ${videos.length}`}
        </p>
      </div>
      <TrimEditor key={position} file={current.file} seconds={seconds} part={part} onPart={setPart} />
      <div className="mt-8 flex flex-wrap gap-3 border-t border-white/10 pt-6">
        <button type="button" onClick={() => next(new Map(parts).set(current, part))} className="min-h-11 rounded-lg bg-gold px-5 font-medium text-night">
          {isWhole(part, seconds) ? "Add whole video" : "Add this part"}
        </button>
        {canAddRest && (
          <button
            type="button"
            onClick={() => onDone(new Map([...parts, ...remaining.map((item) => [item, firstPart(item.video.seconds)] as const)]))}
            className="min-h-11 rounded-lg border border-white/30 px-5 hover:border-gold"
          >
            Add all {remaining.length} whole
          </button>
        )}
        <button type="button" onClick={() => next(parts)} className="min-h-11 rounded-lg border border-white/30 px-5 hover:border-gold">
          Skip this video
        </button>
        <button type="button" onClick={onCancel} className="ml-auto min-h-11 rounded-lg px-4 text-muted hover:text-paper">
          Cancel
        </button>
      </div>
    </dialog>
  );
}
