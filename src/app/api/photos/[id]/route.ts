import { handle, readJson } from "@/lib/photos/handler";
import { deletePhoto, editPhoto } from "@/lib/photos/service";

type Context = { params: Promise<{ id: string }> };

export const PATCH = (request: Request, { params }: Context) =>
  handle(async (s, email) => ({ photo: await editPhoto(s, email, (await params).id, await readJson(request)) }));

export const DELETE = (_request: Request, { params }: Context) =>
  handle(async (s, email) => {
    await deletePhoto(s, email, (await params).id);
    return { deleted: true };
  });
