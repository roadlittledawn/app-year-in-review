import { handle, readJson } from "@/lib/photos/handler";
import { setReady } from "@/lib/photos/service";

export const PUT = (request: Request) => handle(async (s, email) => setReady(s, email, await readJson(request)));
