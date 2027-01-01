import { handleYear, readJson, type YearContext } from "@/lib/photos/handler";
import { setReady } from "@/lib/photos/service";

export const PUT = (request: Request, context: YearContext) =>
  handleYear(context, async (s, email) => setReady(s, email, await readJson(request)));
