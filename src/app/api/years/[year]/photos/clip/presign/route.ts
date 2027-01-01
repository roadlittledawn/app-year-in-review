import { handleYear, readJson, type YearContext } from "@/lib/photos/handler";
import { presignClip } from "@/lib/photos/service";

export const POST = (request: Request, context: YearContext) =>
  handleYear(context, async (s, email) => presignClip(s, email, await readJson(request)));
