const OPEN_MS = 5000;

/** A muted video that plays once over its photo, then fades away to show it. */
export interface Clip {
  element: HTMLVideoElement;
  rewind(): void;
  play(): void;
  pause(): void;
  release(): void;
}

export async function createClip(blob: Blob): Promise<Clip> {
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
  element.onended = hide;
  element.onerror = hide;
  return {
    element,
    release,
    rewind() {
      element.currentTime = 0;
      element.style.opacity = "1";
    },
    play() {
      // Refused playback just leaves the photo.
      if (!element.ended) element.play().catch((error: DOMException) => error.name !== "AbortError" && hide());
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
