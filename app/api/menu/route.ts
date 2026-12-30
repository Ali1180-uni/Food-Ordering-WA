import { store } from "../../server/store";
import { requestLimit } from "../../server/policy";
import Redis from "ioredis";
import { createHash } from "node:crypto";
import { list, categories, dishes } from "../../catalog";
const version = createHash("sha256")
  .update(JSON.stringify(dishes))
  .digest("hex")
  .slice(0, 16);
let client: Redis | undefined;
let retryAfter = 0;
function cache() {
  if (!process.env.REDIS_URL || retryAfter > Date.now()) return;
  if (!client || client.status === "end") {
    client = new Redis(process.env.REDIS_URL, {
      connectTimeout: 600,
      commandTimeout: 800,
      maxRetriesPerRequest: 0,
      retryStrategy: () => null,
    });
    client.on("error", () => {
      retryAfter = Date.now() + 30000;
    });
  }
  return client;
}
export async function GET(request: Request) {
  const limited = requestLimit(request, "menu", 120);
  if (limited) return limited;
  const params = new URL(request.url).searchParams;
  const q = (params.get("q") || "").trim().toLowerCase();
  const category = params.get("category") || "";
  const page = Number(params.get("page") ?? 1);
  if (
    q.length > 80 ||
    !Number.isSafeInteger(page) ||
    page < 1 ||
    page > 10000 ||
    (category && !categories.some((c) => c.name === category))
  )
    return Response.json({ error: "Invalid menu filters" }, { status: 400 });
  // Only cache bounded, public browse pages. Never store free-text searches.
  const redis =
    !q && page <= Math.ceil(dishes.length / 6) ? cache() : undefined;
  const { products } = await store();
  const key = [
    "menu",
    createHash("sha256").update(JSON.stringify(products)).digest("hex"),
    version,
    category,
    page,
  ].join(":");
  const reply = (data: unknown, status: string) =>
    Response.json(data, {
      headers: {
        "X-Menu-Cache": status,
        "Cache-Control":
          q || process.env.FIRESTORE_ENABLED === "true"
            ? "private, no-store"
            : "public, max-age=30",
      },
    });
  if (redis)
    try {
      const hit = await redis.get(key);
      if (hit) return reply(JSON.parse(hit), "HIT");
    } catch {
      retryAfter = Date.now() + 30000;
    }
  const data = list(
    q,
    category,
    page,
    products.filter((p) => !p.hidden),
  );
  if (redis && retryAfter < Date.now())
    try {
      await redis.set(key, JSON.stringify(data), "EX", 300);
      return reply(data, "MISS");
    } catch {
      retryAfter = Date.now() + 30000;
    }
  return reply(data, "BYPASS");
}
