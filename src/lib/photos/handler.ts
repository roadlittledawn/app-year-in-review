import { NextResponse } from "next/server";
import { authSettings } from "@/lib/auth/clang-auth";
import { getAuthState } from "@/lib/auth/current-user";
import { findPlace } from "./place";
import { mongoPhotoRepo } from "./repo";
import { mongoFamilyLinkRepo, mongoReviewRepo, mongoYearRepo } from "./review-repo";
import { BadRequest, NotFound, NotRevealed, ShowStarted, type AppServices, type Services } from "./service";
import { s3Storage } from "./storage";
import { requireYear } from "./years";

const headers = { "Cache-Control": "no-store" };
const fail = (error: string, status: number) => NextResponse.json({ error }, { status, headers });

/** The real database and storage. */
export const sources = {
  repo: mongoPhotoRepo,
  reviews: mongoReviewRepo,
  familyLinks: mongoFamilyLinkRepo,
  years: mongoYearRepo,
  storage: s3Storage,
};

/** Runs an API action as the signed-in contributor, never as anyone named in the request. */
export async function handle(action: (services: AppServices, email: string) => Promise<unknown>): Promise<NextResponse> {
  const auth = await getAuthState();
  if (auth.status !== "ok") {
    return auth.status === "anonymous" ? fail("Unauthorized", 401) : fail("Forbidden", 403);
  }
  try {
    const services: AppServices = {
      ...sources,
      contributors: authSettings().contributors,
      findPlace,
    };
    return NextResponse.json(await action(services, auth.identity.email), { headers });
  } catch (error) {
    if (error instanceof BadRequest) return fail(error.message, 400);
    if (error instanceof NotFound) return fail(error.message, 404);
    if (error instanceof NotRevealed) return fail(error.message, 403);
    if (error instanceof ShowStarted) return fail(error.message, 409);
    console.error(error);
    return fail("Something went wrong", 500);
  }
}

export type YearContext = { params: Promise<{ year: string }> };

/** The same, for one year. The year comes from the address and must have been started. */
export const handleYear = (context: YearContext, action: (services: Services, email: string) => Promise<unknown>) =>
  handle(async (s, email) => action({ ...s, year: await requireYear(s, (await context.params).year) }, email));

export async function readJson(request: Request): Promise<unknown> {
  try {
    return await request.json();
  } catch {
    throw new BadRequest("Expected JSON");
  }
}
