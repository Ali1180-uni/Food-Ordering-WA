import { offer, priceWithOffer } from "../../features/cart/offer";
import { getApps, initializeApp } from "firebase-admin/app";
import { getAuth } from "firebase-admin/auth";
import { getFirestore } from "firebase-admin/firestore";
import { dishes } from "../../catalog";
import { restaurant } from "../../restaurant";
const reply = (value: unknown, status = 200) =>
  Response.json(value, { status, headers: { "Cache-Control": "no-store" } });
function valid(id: number) {
  return Number.isInteger(id) && !!dishes[id];
}
const invalid = () =>
  reply({ error: "Check your details and try again." }, 400);
const unavailable = () =>
  reply(
    { error: "Firestore unavailable. No changes confirmed. Please try again." },
    503,
  );
function backend() {
  const app =
    getApps()[0] ??
    initializeApp({ projectId: process.env.NEXT_PUBLIC_FIREBASE_PROJECT_ID });
  return {
    auth: getAuth(app),
    root: getFirestore(app)
      .collection("restaurants")
      .doc(process.env.RESTAURANT_ID || "crave"),
  };
}
export async function GET(req: Request) {
  const raw = new URL(req.url).searchParams.get("dish");
  if (!raw || !valid(Number(raw))) return invalid();
  if (process.env.FIRESTORE_ENABLED !== "true") return unavailable();
  try {
    const rows = await backend()
      .root.collection("dishes")
      .doc(String(Number(raw)))
      .collection("reviews")
      .orderBy("updated", "desc")
      .limit(50)
      .get();
    return reply(
      rows.docs.map((d) => {
        const { stars, comment, updated } = d.data();
        return { stars, comment, updated };
      }),
    );
  } catch {
    return unavailable();
  }
}
export async function POST(req: Request) {
  const header = req.headers.get("authorization");
  if (!header?.startsWith("Bearer "))
    return reply({ error: "Please sign in." }, 401);
  if (process.env.FIRESTORE_ENABLED !== "true") return unavailable();
  const { auth, root } = backend();
  let uid: string;
  try {
    uid = encodeURIComponent((await auth.verifyIdToken(header.slice(7))).uid);
  } catch {
    return reply(
      { error: "Could not verify your session. Sign in again." },
      401,
    );
  }
  const user = root.collection("users").doc(uid);
  const body = await req.json().catch(() => null);
  if (!body) return invalid();
  const updated = Date.now();
  try {
    switch (body.action) {
      case "profile": {
        const profile = await user.get();
        if (!profile.exists)
          await user.set({ created: updated }, { merge: true });
        const orders = await user
          .collection("orders")
          .orderBy("updated", "desc")
          .limit(20)
          .get();
        return reply({
          profile: profile.data() ?? {},
          orders: orders.docs.map((d) => d.data()),
        });
      }
      case "save": {
        const { name, address } = body;
        if (
          typeof name !== "string" ||
          name.length > 60 ||
          typeof address !== "string" ||
          address.length > 240 ||
          (!name.trim() && !address.trim())
        )
          return invalid();
        await user.set(
          { name: name.trim(), address: address.trim(), updated },
          { merge: true },
        );
        return reply({ ok: true });
      }
      case "review": {
        const { id, stars, comment } = body;
        if (
          !valid(id) ||
          !Number.isInteger(stars) ||
          stars < 1 ||
          stars > 5 ||
          typeof comment !== "string" ||
          !comment.trim() ||
          comment.length > 500
        )
          return invalid();
        await root
          .collection("dishes")
          .doc(String(id))
          .collection("reviews")
          .doc(uid)
          .set({ stars, comment: comment.trim(), updated });
        return reply({ ok: true });
      }
      case "order": {
        const { cart, address } = body;
        if (
          typeof address !== "string" ||
          !address.trim() ||
          address.length > 240 ||
          !Array.isArray(cart) ||
          cart.length !== dishes.length ||
          !cart.every((n) => Number.isInteger(n) && n >= 0 && n <= 99)
        )
          return invalid();
        const items = dishes.flatMap(
          ({ id, name, original, saleCents, discount }) =>
            cart[id]
              ? [
                  {
                    id,
                    name,
                    unitCents: saleCents,
                    originalCents: Math.round(original * 100),
                    discount,
                    quantity: cart[id],
                  },
                ]
              : [],
        );
        if (!items.length) return invalid();
        const subtotal = items.reduce(
          (n, i) => n + i.unitCents * i.quantity,
          0,
        );
        const code = body.code ?? "";
        if (code !== "" && code !== offer.code) return invalid();
        const { cents: total, savings } = priceWithOffer(subtotal, code);
        if (total !== body.expected)
          return reply(
            { error: "Prices changed. Refresh before ordering." },
            409,
          );
        const order = user.collection("orders").doc();
        await order.create({
          status: "demo",
          code,
          savings,
          subtotal,
          currency: restaurant.currency,
          items,
          address: address.trim(),
          total,
          updated,
        });
        return reply({ id: order.id });
      }
      default:
        return invalid();
    }
  } catch {
    return unavailable();
  }
}
