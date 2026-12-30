import { verify } from "../../server/firebase";
import { requestLimit, readBody } from "../../server/policy";
import { handleCustomer, publicReviews } from "../../server/customer";
export async function GET(req: Request) {
  const limited = requestLimit(req, "reviews", 20);
  if (limited) return limited;
  const id = new URL(req.url).searchParams.get("dish");
  return publicReviews(id === null || id === "" ? NaN : Number(id));
}
export async function POST(req: Request) {
  const limited = requestLimit(req, "customer", 60);
  if (limited) return limited;
  const header = req.headers.get("authorization");
  if (!header?.startsWith("Bearer "))
    return Response.json({ error: "Please sign in." }, { status: 401 });
  const identity = await verify(header.slice(7)).catch(() => null);
  if (!identity)
    return Response.json(
      { error: "Session expired. Sign in again." },
      { status: 401 },
    );
  const body = await readBody(req);
  if (!body)
    return Response.json(
      { error: "Expected JSON up to 8 KiB." },
      { status: 400 },
    );
  return handleCustomer(identity.uid, body);
}
