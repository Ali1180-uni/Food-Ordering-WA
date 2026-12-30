import { NextRequest, NextResponse } from "next/server";
import { verify, ensureProfile } from "../../server/firebase";
import { sessionKey } from "../../server/session";
import {
  isAdmin,
  roleFor,
  sessionOrigin,
  requestLimit,
} from "../../server/policy";
export async function POST(req: NextRequest) {
  const limited = requestLimit(req, "session", 40);
  if (limited) return limited;
  const origin = sessionOrigin(req);
  if (!origin) return new Response(null, { status: 403 });
  let admin = false;
  let moderator = false;
  const value = req.headers.get("authorization");
  let token = "",
    maxAge = 0;
  if (value) {
    if (!value.startsWith("Bearer "))
      return new Response(null, { status: 401 });
    token = value.slice(7);
    const identity = await verify(token).catch(() => null);
    if (!identity) return new Response(null, { status: 401 });
    admin = isAdmin(identity.uid);
    moderator = roleFor(identity.uid) === "moderator";
    if (
      process.env.FIRESTORE_ENABLED === "true" &&
      req.cookies.get(sessionKey)?.value !== token
    ) {
      try {
        await ensureProfile(identity);
      } catch {
        return NextResponse.json(
          { error: "Profile storage unavailable." },
          { status: 503 },
        );
      }
    }
    maxAge = identity.exp - Math.ceil(Date.now() / 1000);
    if (maxAge <= 0) return new Response(null, { status: 401 });
  }
  const res = NextResponse.json(
    { ok: true, moderator, admin },
    { headers: { "Cache-Control": "no-store" } },
  );
  res.cookies.set(sessionKey, token, {
    path: "/",
    httpOnly: true,
    secure: origin.secure,
    sameSite: "lax",
    maxAge,
  });
  return res;
}
