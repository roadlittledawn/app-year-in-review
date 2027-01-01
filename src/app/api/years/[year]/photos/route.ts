import { handleYear, readJson, type YearContext } from "@/lib/photos/handler";
import { savePhoto } from "@/lib/photos/service";

export const POST = (request: Request, context: YearContext) =>
  handleYear(context, async (s, email) => ({ photo: await savePhoto(s, email, await readJson(request)) }));
