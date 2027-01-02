const OPEN_MS = 5000;

/** Plays over its photo: the moving part of a Live Photo, which is silent and then fades to the photo, or a whole video. */
export interface Clip {
  element: HTMLVideoElement;
  rewind(): void;
  play(): void;
  pause(): void;
  /** Fades away to show the photo. */
  hide(): void;
  setMuted(muted: boolean): void;
  release(): void;
}

export interface ClipOptions {
  isVideo: boolean;
  /** The browser won't play sound yet, so the video is playing without it. */
  onSoundRefused: () => void;
}

export async function createClip(blob: Blob, { isVideo, onSoundRefused }: ClipOptions): Promise<Clip> {
  const url = URL.createObjectURL(blob);
  const element = document.createElement("video");
  const release = () => {
    element.pause();
    element.removeAttribute("src");
    element.load();
    URL.revokeObjectURL(url);
  };
  element.muted = true;
  element.playsInline = true;
  element.preload = "auto";
  element.disablePictureInPicture = true;
  element.setAttribute("aria-hidden", "true");
  element.className = "absolute inset-0 size-full transition-opacity duration-500";
  element.style.objectFit = "inherit";
  try {
    await new Promise<void>((resolve, reject) => {
      const timer = setTimeout(() => reject(new Error("Clip took too long to open")), OPEN_MS);
      element.oncanplaythrough = () => (clearTimeout(timer), resolve());
      element.onerror = () => (clearTimeout(timer), reject(new Error("Clip can't be opened")));
      element.src = url;
    });
  } catch (error) {
    release();
    throw error;
  }
  const hide = () => {
    element.style.opacity = "0";
  };
  if (!isVideo) element.onended = hide; // A video stays on its last frame while the next slide fades in.
  element.onerror = hide;
  const play = (): Promise<void> =>
    element.play().catch((error: DOMException) => {
      if (error.name === "AbortError") return;
      if (error.name === "NotAllowedError" && !element.muted) {
        element.muted = true;
        onSoundRefused();
        void play();
      } else hide(); // Refused playback just leaves the photo.
    });
  return {
    element,
    release,
    hide,
    setMuted(muted) {
      element.muted = muted;
    },
    rewind() {
      element.currentTime = 0;
      element.style.opacity = "1";
    },
    play() {
      if (!element.ended) void play();
    },
    pause: () => element.pause(),
  };
}

/** False when the photo was cropped or edited, so the clip would jump to a different shape. */
export function fitsPhoto(clip: Clip, image: HTMLImageElement): boolean {
  const { videoWidth, videoHeight } = clip.element;
  const ratio = videoWidth / videoHeight / (image.naturalWidth / image.naturalHeight);
  return Math.abs(ratio - 1) < 0.03;
}
