import { handleYear } from "@/lib/photos/handler";
import { presignTrim } from "@/lib/photos/service";

type Context = { params: Promise<{ year: string; id: string }> };

export const POST = (_request: Request, context: Context) =>
  handleYear(context, async (s, email) => presignTrim(s, email, (await context.params).id));
