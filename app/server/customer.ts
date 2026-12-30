import { restaurantRoot } from "./firebase";
import { allowed, roleFor, throttle } from "./policy";
import { offer, priceWithOffer } from "../features/cart/offer";
import { restaurant } from "../restaurant";
import { dishes } from "../catalog";
const reply = (value: unknown, status = 200) =>
  Response.json(value, { status, headers: { "Cache-Control": "no-store" } });
function valid(id: unknown): id is number {
  return typeof id === "number" && Number.isInteger(id) && !!dishes[id];
}
const invalid = () =>
  reply({ error: "Check your details and try again." }, 400);
const unavailable = () =>
  reply(
    { error: "Firestore unavailable. No changes confirmed. Please try again." },
    503,
  );

async function reviews(id: number, moderator = false) {
  const rows = await restaurantRoot()
    .collection("dishes")
    .doc(String(id))
    .collection("reviews")
    .orderBy("updated", "desc")
    .limit(20)
    .get();
  return rows.docs.map((d) => {
    const { stars, comment, updated } = d.data();
    return { stars, comment, updated, ...(moderator ? { key: d.id } : {}) };
  });
}
export async function publicReviews(id: number) {
  if (!valid(id)) return invalid();
  if (process.env.FIRESTORE_ENABLED !== "true") return unavailable();
  try {
    return reply(await reviews(id));
  } catch {
    return unavailable();
  }
}
// Called only after successful Firebase verification. Never trust a caller-supplied UID or role.
export async function handleCustomer(
  verifiedUid: string,
  body: Record<string, unknown>,
) {
  if (
    typeof body.action !== "string" ||
    !allowed(roleFor(verifiedUid), body.action)
  )
    return reply({ error: "Access denied." }, 403);
  if (process.env.FIRESTORE_ENABLED !== "true") return unavailable();
  const limit = throttle(
    JSON.stringify([verifiedUid, body.action]),
    body.action === "order" ? 6 : body.action === "review" ? 5 : 20,
  );
  if (limit) return limit;
  const uid = encodeURIComponent(verifiedUid);
  const root = restaurantRoot();
  const user = root.collection("users").doc(uid);
  const addressRef = user.collection("addresses").doc("default");
  const updated = Date.now();
  try {
    switch (body.action) {
      case "moderate": {
        if (!valid(body.id)) return invalid();
        return reply(await reviews(body.id, true));
      }
      case "removeReview": {
        if (
          !valid(body.id) ||
          typeof body.key !== "string" ||
          !body.key ||
          body.key.length > 1500 ||
          body.key.includes("/") ||
          body.key === "." ||
          body.key === ".."
        )
          return invalid();
        await root
          .collection("dishes")
          .doc(String(body.id))
          .collection("reviews")
          .doc(body.key)
          .delete();
        return reply({ ok: true });
      }
      case "profile": {
        const [profile, address] = await root.firestore.getAll(
          user,
          addressRef,
        );
        const amount =
          body.section === "orders" ? 20 : body.section === "tracking" ? 1 : 0;
        const orders = amount
          ? (
              await user
                .collection("orders")
                .orderBy("updated", "desc")
                .limit(amount)
                .get()
            ).docs.map((d) => {
              const { updated, total, address, items } = d.data();
              return { updated, total, address, items };
            })
          : [];
        return reply({
          profile: {
            name: profile.get("name") || "",
            address: address.get("line") ?? profile.get("address") ?? "",
          },
          orders,
        });
      }
      case "save": {
        if (body.section === "address") {
          if (
            typeof body.address !== "string" ||
            !body.address.trim() ||
            body.address.length > 240
          )
            return invalid();
          await addressRef.set({ line: body.address.trim(), updated });
        } else if (body.section === "profile") {
          if (
            typeof body.name !== "string" ||
            !body.name.trim() ||
            body.name.length > 60
          )
            return invalid();
          await user.set({ name: body.name.trim(), updated }, { merge: true });
        } else return invalid();
        return reply({ ok: true });
      }
      case "review": {
        const { id, stars, comment } = body;
        if (
          !valid(id) ||
          typeof stars !== "number" ||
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
        if (
          typeof body.requestId !== "string" ||
          !/^[a-f0-9-]{36}$/.test(body.requestId)
        )
          return invalid();
        const order = user.collection("orders").doc(body.requestId);
        try {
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
        } catch (e) {
          if ((e as { code?: number }).code !== 6) throw e;
          const existing = (await order.get()).data();
          if (
            !existing ||
            existing.total !== total ||
            existing.address !== address.trim() ||
            existing.code !== code ||
            existing.items.length !== items.length ||
            !items.every(
              (item, i) =>
                existing.items[i].id === item.id &&
                existing.items[i].quantity === item.quantity,
            )
          )
            return reply(
              { error: "Order changed. Review the bag again." },
              409,
            );
        }
        return reply({ id: order.id });
      }
      default:
        return invalid();
    }
  } catch {
    return unavailable();
  }
}
