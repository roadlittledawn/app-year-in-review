"use client";

import { useEffect, useLayoutEffect, useRef, type CSSProperties } from "react";
import type { Clip } from "@/lib/show/clip";
import type { ThemeName } from "@/lib/show/settings";

/** One photo on screen, already decoded. */
export interface Frame {
  key: number;
  slideId: string;
  image: HTMLImageElement;
  /** The moving part of a Live Photo, which plays once over the still and fades to it, or a whole video. */
  clip: Clip | null;
  /** Its clip is a video, which shouldn't be zoomed or moved around. */
  isVideo: boolean;
  leaving: boolean;
}

/** A theme only draws frames. Loading and timing belong to the player. */
export interface ThemeProps {
  frames: Frame[];
  seconds: number;
  playing: boolean;
}

/** Puts the decoded element itself on the page, so the browser doesn't decode it again. */
function Photo(props: { frame: Frame; playing: boolean; className: string; style?: CSSProperties }) {
  const { frame, playing, className, style } = props;
  const { image, clip, leaving } = frame;
  const ref = useRef<HTMLDivElement>(null);
  useLayoutEffect(() => {
    const node = ref.current;
    node?.replaceChildren(image, ...(clip ? [clip.element] : []));
    clip?.rewind();
    return () => {
      if (image.parentNode === node) image.remove();
      if (clip?.element.parentNode === node) clip?.element.remove();
    };
  }, [image, clip]);
  useEffect(() => {
    if (playing && !leaving) clip?.play();
    else clip?.pause();
  }, [clip, playing, leaving]);
  return <div ref={ref} className={className} style={style} />;
}

const layer = (frame: Frame) => `absolute inset-0 ${frame.leaving ? "show-fade-out" : "show-fade-in"}`;

function Whole({ frame, playing }: { frame: Frame; playing: boolean }) {
  return (
    <div className={layer(frame)}>
      <Photo frame={frame} playing={playing} className="absolute inset-0 object-contain" />
    </div>
  );
}

function Classic({ frames, playing }: ThemeProps) {
  return frames.map((frame) => <Whole key={frame.key} frame={frame} playing={playing} />);
}

const DRIFTS = [
  [-1.5, -1],
  [1.5, -1],
  [-1.5, 1],
  [1.5, 1],
];

function KenBurns({ frames, seconds, playing }: ThemeProps) {
  return frames.map((frame) => {
    if (frame.isVideo) return <Whole key={frame.key} frame={frame} playing={playing} />;
    const { naturalWidth: w, naturalHeight: h } = frame.image;
    const screen = window.innerWidth / window.innerHeight;
    const shape = w / h;
    // Fill the screen only when that trims little. Portraits stay whole and just move.
    const fills = Math.max(shape / screen, screen / shape) < 1.4;
    const [x, y] = DRIFTS[frame.key % DRIFTS.length];
    const zoomsIn = frame.key % 2 === 0;
    return (
      <div key={frame.key} className={layer(frame)}>
        <Photo
          frame={frame}
          playing={playing}
          className={`show-drift absolute inset-0 ${fills ? "object-cover" : "object-contain"}`}
          style={
            {
              "--drift-from": zoomsIn ? "scale(1)" : `scale(1.12) translate(${x}%, ${y}%)`,
              "--drift-to": zoomsIn ? `scale(1.12) translate(${x}%, ${y}%)` : "scale(1)",
              animationDuration: `${seconds + 2}s`,
              animationPlayState: playing || frame.leaving ? "running" : "paused",
            } as CSSProperties
          }
        />
      </div>
    );
  });
}

export function Theme({ name, ...props }: ThemeProps & { name: ThemeName }) {
  return name === "kenburns" ? <KenBurns {...props} /> : <Classic {...props} />;
}
