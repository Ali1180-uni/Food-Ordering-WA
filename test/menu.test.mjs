import { test } from "node:test";
import assert from "node:assert/strict";
const base = process.env.TEST_ORIGIN || "http://127.0.0.1:3100";
const get = (path) =>
  fetch(base + path, { headers: { "Accept-Encoding": "br" } });
test("catalog pages are disjoint and contain the full sample menu", async () => {
  const ids = new Set();
  for (let i = 1; i <= 4; i++) {
    const response = await get("/api/menu?page=" + i);
    assert.equal(response.status, 200);
    if (i === 1) assert.equal(response.headers.get("content-encoding"), "br");
    const data = await response.json();
    assert.equal(data.page, i);
    for (const dish of data.items) {
      assert.ok(dish.type && dish.price > 0 && dish.name);
      ids.add(dish.id);
    }
  }
  assert.equal(ids.size, 21);
});
test("category, search and validation", async () => {
  const pizza = await (await get("/api/menu?category=Pizza")).json();
  assert.equal(pizza.total, 2);
  assert.ok(pizza.items.every((item) => item.type === "Pizza"));
  const search = await (await get("/api/menu?q=RAMEN")).json();
  assert.equal(search.total, 1);
  assert.equal((await get("/api/menu?page=-1")).status, 400);
});
test("hero and menu images are WebP", async () => {
  for (const file of ["hero", ...Array.from({ length: 21 }, (_, i) => i)]) {
    const res = await get("/" + file + ".webp");
    assert.equal(res.headers.get("content-type"), "image/webp");
    assert.equal(
      Buffer.from(await res.arrayBuffer()).toString("ascii", 8, 12),
      "WEBP",
    );
  }
});
test("discounted prices are calculated in cents", async () => {
  for (let page = 1; page <= 4; page++) {
    const { items } = await (await get("/api/menu?page=" + page)).json();
    for (const item of items) {
      assert.ok(item.discount > 0 && item.discount < 100);
      assert.equal(
        item.saleCents,
        Math.round(
          (Math.round(item.original * 100) * (100 - item.discount)) / 100,
        ),
      );
      assert.equal(item.price, item.saleCents / 100);
    }
  }
});
test("unauthenticated writes are rejected and unknown routes have a custom 404", async () => {
  const response = await fetch(base + "/api/customer", {
    method: "POST",
    body: "{}",
  });
  assert.equal(response.status, 401);
  const missing = await get("/missing-menu-page");
  assert.equal(missing.status, 404);
  assert.match(await missing.text(), /Off the menu/);
});
test("public browsing and authentication pages are available", async () => {
  for (const path of [
    "/",
    "/menu",
    "/bag",
    "/login",
    "/signup",
    "/welcome.webp",
  ]) {
    const res = await get(path);
    assert.equal(res.status, 200, path);
    await res.arrayBuffer();
  }
});
test("private routes send guests to login with their original destination", async () => {
  for (const path of ["/buy", "/tracking", "/profile", "/orders", "/address"]) {
    const res = await fetch(base + path, { redirect: "manual" });
    assert.equal(res.status, 307, path);
    const dest = new URL(res.headers.get("location"), base);
    assert.equal(dest.pathname, "/login");
    assert.equal(dest.searchParams.get("next"), path);
  }
});
test("save destinations survive login and reject outside URLs", async () => {
  const { safePath } = await import("../app/features/auth/paths.ts");
  for (const [path, target] of [
    ["/address?from=%2Fbuy", "/address?from=%2Fbuy"],
    ["/profile?from=%2Fmenu", "/profile?from=%2Fmenu"],
    ["/address?from=%2F%2Fevil.example", "/address"],
  ]) {
    const res = await fetch(base + path, { redirect: "manual" });
    const dest = new URL(res.headers.get("location"), base);
    assert.equal(dest.searchParams.get("next"), target);
    assert.equal(safePath(target), target);
  }
  assert.equal(safePath("/profile?from=//evil.example"), "/profile");
});
test("session endpoint requires same-origin requests and rejects invalid credentials", async () => {
  const send = (origin, token) =>
    fetch(base + "/api/session", {
      method: "POST",
      headers: {
        origin,
        "x-crave-session": "1",
        ...(token ? { authorization: "Bearer " + token } : {}),
      },
    });
  assert.equal((await send("https://example.com")).status, 403);
  assert.equal((await send(base, "invalid")).status, 401);
  assert.equal((await send(base)).status, 200);
});
test("extra discount applies once, rounds to cents and ignores unknown codes", async () => {
  const { priceWithOffer } = await import("../app/features/cart/offer.ts");
  assert.deepEqual(priceWithOffer(1272, "CRAVE10"), {
    savings: 127,
    cents: 1145,
  });
  assert.deepEqual(priceWithOffer(1275, "CRAVE10"), {
    savings: 128,
    cents: 1147,
  });
  assert.deepEqual(priceWithOffer(1272, "EXPIRED"), {
    savings: 0,
    cents: 1272,
  });
  assert.deepEqual(priceWithOffer(0, "CRAVE10"), { savings: 0, cents: 0 });
});
test("unmatched menu searches return an empty result", async () => {
  const result = await (await get("/api/menu?q=no-matching-dish")).json();
  assert.equal(result.total, 0);
  assert.deepEqual(result.items, []);
});

test("admin endpoints reject guest and forged credentials", async () => {
  const r = await fetch(base + "/admin", { redirect: "manual" });
  assert.equal(r.status, 307);
  assert.equal(
    new URL(r.headers.get("location"), base).searchParams.get("next"),
    "/admin",
  );
  for (const authorization of ["", "Bearer invalid"]) {
    const result = await fetch(base + "/api/admin", {
      method: "POST",
      headers: { authorization, "content-type": "application/json" },
      body: JSON.stringify({ action: "load", admin: true }),
    });
    assert.equal(result.status, 401);
  }
});
