import { handle, readJson } from "@/lib/photos/handler";
import { savePhoto } from "@/lib/photos/service";

export const POST = (request: Request) =>
  handle(async (s, email) => ({ photo: await savePhoto(s, email, await readJson(request)) }));
