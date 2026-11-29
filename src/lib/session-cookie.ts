// Server-owned cookie naming separates isolated demos from the normal inbox.
export function sessionCookieName() {
  const name = process.env.SUPPORT_COOKIE_NAME || "guest-support-session";
  if (!/^[a-z][a-z0-9-]{0,63}$/u.test(name)) throw new Error("Invalid session cookie configuration");
  return name;
}

export function secureSessionCookie(request?: Request) {
  if (!request) return process.env.NODE_ENV === "production";
  const url = new URL(request.url);
  const authority = request.headers.get("host") ?? url.host;
  const incoming = new URL(`${url.protocol}//${authority}`);
  // The HTTP loopback demo has no TLS. Never trust forwarded headers to relax
  // cookie transport requirements, and keep Secure everywhere else.
  return !(url.protocol === "http:" && ["localhost", "127.0.0.1", "[::1]"].includes(incoming.hostname) &&
    ["localhost", "127.0.0.1", "[::1]"].includes(url.hostname));
}
