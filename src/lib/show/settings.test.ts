import { expect, it } from "vitest";
import { DEFAULT_SETTINGS, parseSettings } from "./settings";

it("plays videos with sound unless that's been switched off", () => {
  expect(DEFAULT_SETTINGS.sound).toBe(true);
  // Saved before videos existed.
  expect(parseSettings('{"theme":"kenburns","live":false}')).toMatchObject({ theme: "kenburns", live: false, sound: true });
  expect(parseSettings('{"sound":false}').sound).toBe(false);
  expect(parseSettings('{"sound":"no"}').sound).toBe(true);
});
