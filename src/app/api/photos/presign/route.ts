import { handle, readJson } from "@/lib/photos/handler";
import { presign } from "@/lib/photos/service";

export const POST = (request: Request) => handle(async (s, email) => presign(s, email, await readJson(request)));
