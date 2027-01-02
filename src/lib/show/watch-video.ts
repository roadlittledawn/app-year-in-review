type Watched = Pick<HTMLVideoElement, "currentTime" | "ended" | "error" | "addEventListener" | "removeEventListener">;

const CHECK_MS = 1000;
export const STALLED_MS = 5000;

/** Says when a playing video has ended, or has failed or stood still for too long. Says it once. */
export function watchVideo(video: Watched, { onEnd, onFail }: { onEnd: () => void; onFail: () => void }): () => void {
  let stopped = false;
  let position = video.currentTime;
  let still = 0;
  const stop = () => {
    stopped = true;
    clearInterval(timer);
    video.removeEventListener("ended", ended);
    video.removeEventListener("error", failed);
  };
  const finish = (report: () => void) => {
    if (stopped) return;
    stop();
    report();
  };
  const ended = () => finish(onEnd);
  const failed = () => finish(onFail);
  const timer = setInterval(() => {
    // Checked here too, in case it happened just before watching began.
    if (video.ended) return ended();
    if (video.error) return failed();
    still = video.currentTime === position ? still + CHECK_MS : 0;
    position = video.currentTime;
    if (still >= STALLED_MS) failed();
  }, CHECK_MS);
  video.addEventListener("ended", ended);
  video.addEventListener("error", failed);
  return stop;
}
