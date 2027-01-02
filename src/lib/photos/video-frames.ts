import { trueColors } from "./true-colors";

/** Draws small upright pictures from these moments in a video, handing each over as soon as it's ready. */
export async function drawFrames(
  file: Blob,
  times: number[],
  height: number,
  onFrame: (picture: HTMLCanvasElement, position: number) => void,
  signal: AbortSignal,
): Promise<void> {
  const { ALL_FORMATS, BlobSource, Input, VideoSampleSink } = await import("mediabunny");
  const input = new Input({ source: new BlobSource(file), formats: ALL_FORMATS });
  try {
    const track = await input.getPrimaryVideoTrack();
    if (!track) return;
    const width = Math.round((height * (await track.getDisplayWidth())) / (await track.getDisplayHeight()));
    let fix: Awaited<ReturnType<typeof trueColors>> | undefined;
    let position = 0;
    for await (const sample of new VideoSampleSink(track).samplesAtTimestamps(times)) {
      if (signal.aborted) return void sample?.close();
      if (sample) {
        fix ??= await trueColors(track, sample);
        const fixed = await fix(sample);
        const canvas = Object.assign(document.createElement("canvas"), { width, height });
        const context = canvas.getContext("2d");
        if (context) fixed.draw(context, 0, 0, width, height);
        fixed.close();
        sample.close();
        if (!signal.aborted) onFrame(canvas, position);
      }
      position++;
    }
  } finally {
    input.dispose();
  }
}
