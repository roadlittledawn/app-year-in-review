import { BadRequest, type Services } from "./service";
import type { FamilyLink, FamilyLinksResponse } from "./types";

/** These find a year only once its show has started, so a link can't exist before the reveal. */
export interface FamilyLinkRepo {
  /** Every revealed year, newest first, with or without a link. */
  list(): Promise<FamilyLink[]>;
  /** Saves this token unless the year already has one. Returns the one it ends up with. */
  create(year: number, token: string): Promise<string | null>;
  /** Saves this token, or none. False when the year isn't revealed. */
  set(year: number, token: string | null): Promise<boolean>;
}

/** 256 random bits. Knowing it is all it takes to watch, so it must be impossible to guess. */
export const newToken = () => Buffer.from(crypto.getRandomValues(new Uint8Array(32))).toString("base64url");

function parseYear(value: string): number {
  if (!/^\d{4}$/.test(value)) throw new BadRequest("year isn't valid");
  return Number(value);
}

const notRevealed = () => new BadRequest("That year's show hasn't started yet");

export async function listFamilyLinks(s: Services): Promise<FamilyLinksResponse> {
  return { links: await s.familyLinks.list() };
}

/** Keeps a link that already exists, so both people can press this without breaking the other's. */
export async function createFamilyLink(s: Services, yearText: string): Promise<FamilyLink> {
  const year = parseYear(yearText);
  const token = await s.familyLinks.create(year, newToken());
  if (!token) throw notRevealed();
  return { year, token };
}

/** The old link stops working. */
export async function replaceFamilyLink(s: Services, yearText: string): Promise<FamilyLink> {
  const year = parseYear(yearText);
  const token = newToken();
  if (!(await s.familyLinks.set(year, token))) throw notRevealed();
  return { year, token };
}

export async function turnOffFamilyLink(s: Services, yearText: string): Promise<FamilyLink> {
  const year = parseYear(yearText);
  if (!(await s.familyLinks.set(year, null))) throw notRevealed();
  return { year, token: null };
}
