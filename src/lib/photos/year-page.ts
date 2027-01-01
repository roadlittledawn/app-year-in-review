import { notFound } from "next/navigation";
import { sources } from "./handler";
import { NotFound } from "./service";
import { requireYear } from "./years";

/** The started year a page's address names, or the "not found" page. */
export async function pageYear(params: Promise<{ year: string }>): Promise<number> {
  try {
    return await requireYear(sources, (await params).year);
  } catch (error) {
    if (error instanceof NotFound) notFound();
    throw error;
  }
}
