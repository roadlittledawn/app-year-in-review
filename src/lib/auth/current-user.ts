import { cache } from "react";
import { cookies } from "next/headers";
import { ACCESS_COOKIE, resolveToken, type AuthState } from "./clang-auth";

/** Who is signed in, verified from the cookie once per request. */
export const getAuthState = cache(async (): Promise<AuthState> => {
  return resolveToken((await cookies()).get(ACCESS_COOKIE)?.value);
});
