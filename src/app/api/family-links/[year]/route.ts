import { createFamilyLink, replaceFamilyLink, turnOffFamilyLink } from "@/lib/photos/family";
import { handle } from "@/lib/photos/handler";

type Context = { params: Promise<{ year: string }> };

export const POST = (_request: Request, { params }: Context) =>
  handle(async (s) => createFamilyLink(s, (await params).year));

export const PUT = (_request: Request, { params }: Context) =>
  handle(async (s) => replaceFamilyLink(s, (await params).year));

export const DELETE = (_request: Request, { params }: Context) =>
  handle(async (s) => turnOffFamilyLink(s, (await params).year));
