import { expect, it } from "vitest";
import { pairClips } from "./pairs";

const file = (name: string, type: string) => ({ name, type });

it("pairs clips with photos of the same name, whatever the case", () => {
  const { pairs, alone } = pairClips([
    file("IMG_1.JPG", "image/jpeg"),
    file("IMG_2.jpg", "image/jpeg"),
    file("img_1.mp4", "video/mp4"),
    file("IMG_9.mp4", "video/mp4"),
  ]);
  expect(pairs.map((p) => [p.photo.name, p.clip.name])).toEqual([["IMG_1.JPG", "img_1.mp4"]]);
  expect(alone.map((f) => f.name)).toEqual(["IMG_9.mp4"]);
});
