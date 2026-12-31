import { handle, readJson } from "@/lib/photos/handler";
import { presignClip } from "@/lib/photos/service";

export const POST = (request: Request) => handle(async (s, email) => presignClip(s, email, await readJson(request)));
