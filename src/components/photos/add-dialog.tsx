"use client";

import { useEffect, useRef } from "react";

export interface OtherYears {
  photoCount: number;
  otherCount: number;
  otherYears: number[];
}

interface Props {
  year: number;
  /** The show has started, so whatever is added appears in it. */
  started: boolean;
  /** Set when some of the photos are from another year. */
  others: OtherYears | null;
  onAdd: () => void;
  onLeaveOut: () => void;
  onClose: () => void;
}

const list = new Intl.ListFormat("en-US");
const primary = "min-h-11 rounded-lg bg-gold px-5 font-medium text-night";
const secondary = "min-h-11 rounded-lg border border-white/30 px-5 hover:border-gold";

function describeOthers({ photoCount, otherCount, otherYears }: OtherYears): string {
  const from = otherYears.length > 3 ? "other years" : list.format(otherYears.map(String));
  if (photoCount === 1) return `This photo's date is from ${from}.`;
  if (otherCount === photoCount) return `All ${photoCount} photos have dates from ${from}.`;
  return `${otherCount} of the ${photoCount} photos ${otherCount === 1 ? "has a date" : "have dates"} from ${from}.`;
}

/** Everything worth asking before an upload, in one dialog. */
export function AddDialog({ year, started, others, onAdd, onLeaveOut, onClose }: Props) {
  const dialog = useRef<HTMLDialogElement>(null);
  useEffect(() => dialog.current?.showModal(), []);
  const choose = (action: () => void) => () => {
    action();
    dialog.current?.close();
  };
  // Leaving out every photo is the same as canceling.
  const some = others && others.otherCount < others.photoCount ? others : null;

  return (
    <dialog
      ref={dialog}
      onClose={onClose}
      aria-labelledby="add-title"
      className="m-auto w-[min(30rem,calc(100vw-2rem))] rounded-2xl bg-panel p-6 text-paper backdrop:bg-black/70"
    >
      <h2 id="add-title" className="text-2xl font-semibold">
        {started ? `Add to the finished ${year} show?` : `Add photos from another year to ${year}?`}
      </h2>
      {started && (
        <p className="mt-2 text-muted">
          The {year} show has already started. Anything you add appears in it right away, including for family who have the link.
        </p>
      )}
      {others && <p className="mt-2">{describeOthers(others)}</p>}
      <div className="mt-6 flex flex-wrap gap-3">
        {some && (
          <button type="button" onClick={choose(onLeaveOut)} className={primary}>
            Add only the other {some.photoCount - some.otherCount}
          </button>
        )}
        <button type="button" onClick={choose(onAdd)} className={some ? secondary : primary}>
          {some ? `Add all ${some.photoCount}` : `Add to ${year}`}
        </button>
        <button type="button" onClick={() => dialog.current?.close()} className={secondary}>Cancel</button>
      </div>
    </dialog>
  );
}
