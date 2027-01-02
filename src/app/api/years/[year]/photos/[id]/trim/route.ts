import { handleYear, readJson } from "@/lib/photos/handler";
import { saveTrim } from "@/lib/photos/service";

type Context = { params: Promise<{ year: string; id: string }> };

export const POST = (request: Request, context: Context) =>
  handleYear(context, async (s, email) => ({ photo: await saveTrim(s, email, (await context.params).id, await readJson(request)) }));
