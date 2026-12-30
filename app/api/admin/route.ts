import { verify } from "../../server/firebase";
import { isAdmin, readBody, requestLimit } from "../../server/policy";
import { manage } from "../../server/admin";
export async function POST(req: Request) {
  const limited = requestLimit(req, "admin", 45);
  if (limited) return limited;
  const token = req.headers.get("authorization")?.match(/^Bearer (\S+)$/)?.[1];
  const identity = token ? await verify(token).catch(() => null) : null;
  if (!identity)
    return Response.json({ error: "Sign in again." }, { status: 401 });
  if (!isAdmin(identity.uid))
    return Response.json({ error: "Access denied." }, { status: 403 });
  const body = await readBody(req);
  if (!body)
    return Response.json({ error: "Invalid request." }, { status: 400 });
  try {
    return await manage(identity.uid, body);
  } catch {
    return Response.json(
      { error: "Could not complete this request. Refresh and try again." },
      { status: 503 },
    );
  }
}
