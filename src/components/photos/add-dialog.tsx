"use client";

import { useEffect, useRef, useState } from "react";
import { applyAnswers, type Choice } from "@/lib/photos/choice";
import type { Item } from "@/lib/photos/pairs";
import { countItems } from "@/lib/photos/wording";

interface Props {
  year: number;
  /** The show has started, so whatever is added appears in it. */
  started: boolean;
  /** Null when trying failed uploads again: those questions have been answered. */
  choice: Choice<File> | null;
  onAdd: (items: Item<File>[]) => void;
  onClose: () => void;
}

const list = new Intl.ListFormat("en-US");
const row = "flex min-h-11 cursor-pointer items-start gap-3 py-2";
const box = "mt-0.5 size-5 shrink-0 accent-gold";

/** Everything worth asking before an upload, in one dialog. */
export function AddDialog({ year, started, choice, onAdd, onClose }: Props) {
  const dialog = useRef<HTMLDialogElement>(null);
  useEffect(() => dialog.current?.showModal(), []);
  const similar = choice?.similar.size ?? 0;
  const others = choice?.others.size ?? 0;
  const [skipSimilar, setSkipSimilar] = useState(true);
  // When everything is from another year, leaving them all out is unlikely to be the plan.
  const [skipOthers, setSkipOthers] = useState(others < (choice?.fresh.size ?? 0));

  const result = choice && applyAnswers(choice, { skipSimilar, skipOthers });
  const from = choice && (choice.otherYears.length > 3 ? "other years" : list.format(choice.otherYears.map(String)));
  return (
    <dialog
      ref={dialog}
      onClose={onClose}
      aria-labelledby="add-title"
      className="m-auto w-[min(30rem,calc(100vw-2rem))] rounded-2xl bg-panel p-6 text-paper backdrop:bg-black/70"
    >
      <h2 id="add-title" className="text-2xl font-semibold">{started ? `Add to the finished ${year} show?` : `Add to ${year}?`}</h2>
      {started && (
        <p className="mt-2 text-muted">
          The {year} show has already started. Anything you add appears in it right away, including for family who have the link.
        </p>
      )}
      {(similar > 0 || others > 0) && (
        <div className="mt-3">
          {similar > 0 && (
            <label className={row}>
              <input type="checkbox" checked={skipSimilar} onChange={(event) => setSkipSimilar(event.target.checked)} className={box} />
              <span>
                Skip {similar} that {similar === 1 ? "looks" : "look"} already added
                <span className="block text-sm text-muted">Same date and time as {similar === 1 ? "something" : "ones"} you&apos;ve added to {year}.</span>
              </span>
            </label>
          )}
          {others > 0 && (
            <label className={row}>
              <input type="checkbox" checked={skipOthers} onChange={(event) => setSkipOthers(event.target.checked)} className={box} />
              <span>Leave out {others} dated in {from}</span>
            </label>
          )}
        </div>
      )}
      <div className="mt-6 flex flex-wrap gap-3">
        <button
          type="button"
          disabled={result?.added.length === 0}
          onClick={() => {
            onAdd(result?.items ?? []);
            dialog.current?.close();
          }}
          className="min-h-11 rounded-lg bg-gold px-5 font-medium text-night disabled:opacity-40"
        >
          {result ? `Add ${countItems(result.added)}` : `Add to ${year}`}
        </button>
        <button type="button" onClick={() => dialog.current?.close()} className="min-h-11 rounded-lg border border-white/30 px-5 hover:border-gold">
          Cancel
        </button>
      </div>
    </dialog>
  );
}
