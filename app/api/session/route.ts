import { NextResponse } from "next/server";
import { verify, sessionKey } from "../../server/session";
export async function POST(req: Request) {
  const origin = req.headers.get("origin");
  if (
    !origin ||
    !/^https?:\/\//.test(origin) ||
    req.headers.get("host") !== origin.split("://")[1] ||
    req.headers.get("x-crave-session") !== "1"
  )
    return new Response(null, { status: 403 });
  const value = req.headers.get("authorization");
  let token = "",
    maxAge = 0;
  if (value) {
    if (!value.startsWith("Bearer "))
      return new Response(null, { status: 401 });
    token = value.slice(7);
    const identity = await verify(token).catch(() => null);
    if (!identity) return new Response(null, { status: 401 });
    maxAge = identity.exp - Math.ceil(Date.now() / 1000);
    if (maxAge <= 0) return new Response(null, { status: 401 });
  }
  const res = NextResponse.json(
    { ok: true },
    { headers: { "Cache-Control": "no-store" } },
  );
  res.cookies.set(sessionKey, token, {
    path: "/",
    httpOnly: true,
    secure: origin.startsWith("https:"),
    sameSite: "lax",
    maxAge,
  });
  return res;
}
