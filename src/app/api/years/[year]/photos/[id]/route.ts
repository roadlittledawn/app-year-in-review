import { handleYear, readJson } from "@/lib/photos/handler";
import { deletePhoto, editPhoto } from "@/lib/photos/service";

type Context = { params: Promise<{ year: string; id: string }> };

export const PATCH = (request: Request, context: Context) =>
  handleYear(context, async (s, email) => ({ photo: await editPhoto(s, email, (await context.params).id, await readJson(request)) }));

export const DELETE = (_request: Request, context: Context) =>
  handleYear(context, async (s, email) => {
    await deletePhoto(s, email, (await context.params).id);
    return { deleted: true };
  });
