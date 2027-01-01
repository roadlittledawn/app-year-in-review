import { handleYear, readJson, type YearContext } from "@/lib/photos/handler";
import { checkPhotos } from "@/lib/photos/service";

/** Saves nothing. It's a POST because a whole folder's worth doesn't fit in an address. */
export const POST = (request: Request, context: YearContext) =>
  handleYear(context, async (s, email) => checkPhotos(s, email, await readJson(request)));
