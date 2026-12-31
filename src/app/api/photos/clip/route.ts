import { handle, readJson } from "@/lib/photos/handler";
import { saveClip } from "@/lib/photos/service";

export const POST = (request: Request) =>
  handle(async (s, email) => ({ photo: await saveClip(s, email, await readJson(request)) }));
