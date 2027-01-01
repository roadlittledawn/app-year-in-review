/**
 * Browser side of clang-auth. The access cookie lasts 15 minutes, so on a 401
 * this gets a new one from the auth service and tries again.
 */
let inFlight: Promise<boolean> | null = null;

/** Many uploads can hit a 401 at once. They share one refresh. */
function refresh(authBaseUrl: string): Promise<boolean> {
  inFlight ??= fetch(`${authBaseUrl}/api/session/refresh`, { method: "POST", credentials: "include" })
    .then((response) => response.ok)
    .catch(() => false)
    .finally(() => {
      inFlight = null;
    });
  return inFlight;
}

export class ApiError extends Error {
  constructor(message: string, readonly status: number) {
    super(message);
  }
}

/** Calls this app's API and returns its JSON. Goes to sign-in when the session is over. */
export async function api<T>(authBaseUrl: string, path: string, body?: unknown, method = body === undefined ? "GET" : "POST"): Promise<T> {
  const send = () =>
    fetch(path, {
      method,
      headers: body === undefined ? undefined : { "Content-Type": "application/json" },
      body: body === undefined ? undefined : JSON.stringify(body),
    });
  let response = await send();
  if (response.status === 401) {
    if (await refresh(authBaseUrl)) response = await send();
    else {
      const login = `${authBaseUrl}/login?redirect_uri=${encodeURIComponent(window.location.href)}`;
      // eslint-disable-next-line @next/next/no-location-assign-relative-destination -- the auth service is another site
      window.location.assign(login);
    }
  }
  if (!response.ok) {
    const { error } = await response.json().catch(() => ({ error: null }));
    throw new ApiError(typeof error === "string" ? error : "Something went wrong", response.status);
  }
  return response.json();
}
