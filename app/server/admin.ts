import { restaurantRoot } from "./firebase";
import { settingsRef, store } from "./store";
import { dishes } from "../catalog";
import { isAdmin } from "./policy";
import { offer } from "../features/cart/offer";
export async function manage(uid: string, body: Record<string, unknown>) {
  const reply = (data: unknown, status = 200) =>
    Response.json(data, { status, headers: { "Cache-Control": "no-store" } });
  if (!isAdmin(uid))
    return reply({ error: "Administrator access required." }, 403);
  if (process.env.FIRESTORE_ENABLED !== "true")
    return reply({ error: "Enable Firestore first." }, 503);
  const root = restaurantRoot(),
    cfg = settingsRef(),
    users = root.collection("users"),
    queue = root.collection("orderQueue");
  const invalid = () =>
    reply({ error: "Check your selection and try again." }, 400);
  const {
    action,
    id,
    name,
    discount,
    hidden,
    original,
    code,
    percent,
    banner,
    blocked,
    status,
  } = body;
  const ok = () => reply({ ok: true });
if(action==="pulse"){
 const newest=await queue.orderBy("statusAt","desc").limit(1).get()
 return reply({time:newest.docs[0]?.get("statusAt")??0})
}
  if (action === "load") {
    const [settings, people, orders] = await Promise.all([
      store(),
      users.orderBy("updated", "desc").limit(50).get(),
      queue.orderBy("updated", "desc").limit(50).get(),
    ]);
    return reply({
      ...settings,
      users: people.docs.map((d) => ({
        id: d.id,
        name: d.get("name") || "",
        blocked: !!d.get("blocked"),
        admin: isAdmin(decodeURIComponent(d.id)),
      })),
      orders: orders.docs.map((d) => ({ ...d.data(), id: d.id })),
    });
  }
  if (
    action === "banner" &&
    typeof banner === "string" &&
    banner.length <= 140
  ) {
    await cfg.set({ banner: banner.trim() }, { merge: true });
    return ok();
  }
  if (
    action === "item" &&
    typeof id === "number" &&
    Number.isInteger(id) &&
    dishes[id] &&
    typeof name === "string" &&
    name.trim() &&
    name.length <= 70 &&
    typeof hidden === "boolean" &&
    typeof original === "number" &&
    original >= 0.01 &&
    original <= 10000 &&
    typeof discount === "number" &&
    Number.isInteger(discount) &&
    discount >= 0 &&
    discount <= 95
  ) {
    await cfg.set(
      {
        items: {
          [id]: {
            name: name.trim(),
            hidden,
            discount,
            original: Math.round(original * 100) / 100,
          },
        },
      },
      { merge: true },
    );
    return ok();
  }
  if (
    (action === "coupon" || action === "remove") &&
    typeof code === "string" &&
    /^[A-Z0-9-]{3,20}$/.test(code)
  ) {
    if (
      action === "coupon" &&
      !(
        typeof percent === "number" &&
        Number.isInteger(percent) &&
        percent > 0 &&
        percent <= 95
      )
    )
      return invalid();
    const saved = await root.firestore.runTransaction(async (tx) => {
      const list: { code: string; percent: number }[] = (await tx.get(cfg)).get(
        "coupons",
      ) ?? [offer];
      const next = list.filter((c) => c.code !== code);
      if (action === "coupon") next.push({ code, percent: percent as number });
      if (next.length > 12) return false;
      tx.set(cfg, { coupons: next }, { merge: true });
      return true;
    });
    return saved ? ok() : invalid();
  }
  if (
    typeof id !== "string" ||
    !id ||
    id.includes("/") ||
    id === "." ||
    id === ".." ||
    id.length > 1500
  )
    return invalid();
  if (action === "block" && typeof blocked === "boolean") {
    if (isAdmin(decodeURIComponent(id))) return invalid();
    await users.doc(id).update({ blocked, updated: Date.now() });
    return ok();
  }
  if (action === "status" && typeof status === "string") {
    const done = await root.firestore.runTransaction(async (tx) => {
      const entry = queue.doc(id),
        doc = await tx.get(entry);
      if (!doc.exists) return false;
      const transitions: Record<string, string[]> = {
        pending: ["preparing", "cancelled"],
        preparing: ["dispatched", "cancelled"],
        dispatched: ["delivered"],
      };
      if (!transitions[doc.get("status")]?.includes(status)) return false;
      const user = users.doc(doc.get("owner")),
        order = user.collection("orders").doc(doc.get("orderId"));
      const now = Date.now(),
        patch = { status, statusAt: now };
      tx.update(entry, patch);
      tx.update(order, patch);
      tx.set(user.collection("notifications").doc(id), {
        message: "Order " + doc.get("orderId").slice(0, 6) + " · " + status,
        updated: now,
      });
      return true;
    });
    return done ? ok() : invalid();
  }
  return invalid();
}
