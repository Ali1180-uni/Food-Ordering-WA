export function isAdmin(uid: string) {
  return (
    !!uid &&
    (process.env.ADMIN_UIDS || "")
      .split(",")
      .map((id) => id.trim())
      .includes(uid)
  );
}
// Server-only. No role or document path is accepted from the browser.
export function roleFor(
  uid: string,
  moderators = process.env.REVIEW_MODERATOR_UIDS || "",
) {
  if (!uid) return "guest";
  if (isAdmin(uid)) return "moderator";
  return moderators
    .split(",")
    .map((v) => v.trim())
    .includes(uid)
    ? "moderator"
    : "customer";
}
export function allowed(role: ReturnType<typeof roleFor>, action: string) {
  if (role === "guest") return false;
  if (["alerts", "profile", "save", "review", "order"].includes(action))
    return true;
  return role === "moderator" && ["moderate", "removeReview"].includes(action);
}
export function sessionOrigin(
  request: Request,
  configured = process.env.APP_ORIGIN,
) {
  const raw = request.headers.get("origin");
  if (!raw || request.headers.get("x-crave-session") !== "1") return null;
  try {
    const origin = new URL(raw);
    if (origin.origin !== raw || origin.host !== request.headers.get("host"))
      return null;
    const local = ["localhost", "127.0.0.1", "[::1]"].includes(origin.hostname);
    if (configured ? raw !== configured : !local) return null;
    if (origin.protocol !== "https:" && !(local && origin.protocol === "http:"))
      return null;
    return { secure: origin.protocol === "https:" };
  } catch {
    return null;
  }
}
type Bucket = { until: number; count: number };
const limits = new Map<string, Bucket>();
// One process per local storefront. Bounded memory and no Firestore quota spent.
export function throttle(key: string, maximum: number, now = Date.now()) {
  let bucket = limits.get(key);
  if (!bucket || now >= bucket.until) {
    if (limits.size >= 10000) {
      for (const [k, v] of limits) if (v.until <= now) limits.delete(k);
      if (limits.size >= 10000) return blocked(60);
    }
    bucket = { count: 0, until: now + 60000 };
    limits.set(key, bucket);
  }
  if (++bucket.count > maximum)
    return blocked(Math.ceil((bucket.until - now) / 1000));
}
function blocked(seconds: number) {
  return Response.json(
    { error: "Too many requests. Please wait before retrying." },
    {
      status: 429,
      headers: { "Retry-After": String(seconds), "Cache-Control": "no-store" },
    },
  );
}
export function requestLimit(req: Request, scope: string, limit: number) {
  // server.cjs overwrites this header with the actual socket address.
  const peer =
    process.env.CRAVE_SOCKET_PEER === "1"
      ? req.headers.get("x-crave-peer")
      : "local";
  return throttle("peer:" + scope + ":" + peer, limit);
}
export async function readBody(request: Request) {
  if (
    request.headers.get("content-type")?.split(";")[0].trim() !==
      "application/json" ||
    !request.body
  )
    return null;
  const reader = request.body.getReader();
  let bytes = 0;
  const chunks: Uint8Array[] = [];
  try {
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      bytes += value.length;
      if (bytes > 8192) {
        await reader.cancel();
        return null;
      }
      chunks.push(value);
    }
    const body = JSON.parse(Buffer.concat(chunks).toString("utf8"));
    return body && typeof body === "object" && !Array.isArray(body)
      ? body
      : null;
  } catch {
    return null;
  }
}
