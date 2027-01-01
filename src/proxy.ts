import { NextRequest, NextResponse } from "next/server";
import { ACCESS_COOKIE, authSettings, isSameOrigin, loginUrl, resolveToken } from "./lib/auth/clang-auth";

const WRITE_METHODS = ["POST", "PUT", "PATCH", "DELETE"];

/** This app's origin as the browser sees it, not the server's bind address. */
function requestOrigin(request: NextRequest): string {
  const host = request.headers.get("x-forwarded-host") ?? request.headers.get("host") ?? request.nextUrl.host;
  const proto = request.headers.get("x-forwarded-proto") ?? request.nextUrl.protocol.replace(/:$/, "");
  return `${proto}://${host}`;
}

/** Gate for every page and API route: contributors only, apart from the two exceptions below. */
export default async function proxy(request: NextRequest) {
  const { pathname, search } = request.nextUrl;

  // Backup slideshow: plays files from this computer and shows nothing from the server.
  if (pathname === "/show/local") return NextResponse.next();

  // The family link. The page checks the secret in the address itself.
  if (["GET", "HEAD"].includes(request.method) && /^\/family\/[^/]+$/.test(pathname)) return NextResponse.next();

  const isApi = pathname.startsWith("/api/");
  if (
    WRITE_METHODS.includes(request.method) &&
    !isSameOrigin(request.headers.get("origin"), request.headers.get("referer"), requestOrigin(request))
  ) {
    return NextResponse.json({ error: "Cross-origin request refused" }, { status: 403 });
  }

  const settings = authSettings();
  const auth = await resolveToken(request.cookies.get(ACCESS_COOKIE)?.value, settings);
  if (auth.status === "ok") return NextResponse.next();

  if (isApi) {
    const status = auth.status === "anonymous" ? 401 : 403;
    return NextResponse.json({ error: status === 401 ? "Unauthorized" : "Forbidden" }, { status });
  }
  if (auth.status === "anonymous") {
    return NextResponse.redirect(loginUrl(`${requestOrigin(request)}${pathname}${search}`, settings.authBaseUrl));
  }
  return new NextResponse("You don't have access to Year in Review.", {
    status: 403,
    headers: { "Content-Type": "text/plain; charset=utf-8" },
  });
}

export const config = { matcher: ["/((?!_next/static|_next/image|favicon.ico|icon.svg).*)"] };
