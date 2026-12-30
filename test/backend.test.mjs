import { manage } from "../app/server/admin.ts";
import { test } from "node:test";
import assert from "node:assert/strict";
import { FirestoreServer } from "@firestore-emulator/server";
import { createRequire } from "node:module";
import { deleteApp, getApps } from "firebase-admin/app";
import {
  roleFor,
  allowed,
  throttle,
  sessionOrigin,
  readBody,
} from "../app/server/policy.ts";
import { ensureProfile } from "../app/server/firebase.ts";
import { handleCustomer, publicReviews } from "../app/server/customer.ts";
import { dishes } from "../app/catalog.ts";
import { randomUUID } from "node:crypto";
test("roles are explicit and deny unknown operations", () => {
  assert.equal(allowed(roleFor(""), "order"), false);
  assert.equal(
    allowed(roleFor("ordinary", "moderator"), "removeReview"),
    false,
  );
  assert.equal(allowed(roleFor("staff", "admin,staff"), "removeReview"), true);
  assert.equal(allowed("customer", "setRole"), false);
});
test("limits reset after a minute and are isolated", () => {
  assert.equal(throttle("first", 1, 0), undefined);
  assert.equal(throttle("first", 1, 1).status, 429);
  assert.equal(throttle("second", 1, 1), undefined);
  assert.equal(throttle("first", 1, 60000), undefined);
});
test("session requires exact origin and HTTPS outside loopback", () => {
  const req = (origin) =>
    new Request("https://shop.example/api/session", {
      headers: { origin, host: "shop.example", "x-crave-session": "1" },
    });
  assert.deepEqual(
    sessionOrigin(req("https://shop.example"), "https://shop.example"),
    { secure: true },
  );
  assert.equal(
    sessionOrigin(req("http://shop.example"), "http://shop.example"),
    null,
  );
  assert.equal(
    sessionOrigin(req("https://other.example"), "https://shop.example"),
    null,
  );
});
test("invalid and oversized bodies rejected", async () => {
  for (const body of ["[1]", "{}x", JSON.stringify({ x: "a".repeat(8192) })]) {
    assert.equal(
      await readBody(
        new Request("http://localhost", {
          method: "POST",
          body,
          headers: { "content-type": "application/json" },
        }),
      ),
      null,
    );
  }
});
test(
  "isolated Firestore round trip for two customers, reviews, moderation and orders",
  { timeout: 30000 },
  async () => {
    const emulator = new FirestoreServer();
    // The package defaults to all network interfaces. Bind a local ephemeral port only.
    const grpc = createRequire(
      import.meta.resolve("@firestore-emulator/server"),
    )("@grpc/grpc-js");
    const port = await new Promise((resolve, reject) =>
      emulator.server.bindAsync(
        "127.0.0.1:0",
        grpc.ServerCredentials.createInsecure(),
        (err, p) => (err ? reject(err) : resolve(p)),
      ),
    );
    process.env.FIRESTORE_EMULATOR_HOST = "127.0.0.1:" + port;
    process.env.NEXT_PUBLIC_FIREBASE_PROJECT_ID = "demo-crave";
    process.env.RESTAURANT_ID = "test-shop";
    process.env.FIRESTORE_ENABLED = "true";
    process.env.REVIEW_MODERATOR_UIDS = "staff";
    assert.equal(getApps().length, 0);
    const a = (body) => handleCustomer("a", body);
    try {
      await ensureProfile({ uid: "a", name: "Alice" });
      const pin = { lat: 33.683246, lng: 73.051926 };
      assert.equal(
        (
          await a({
            action: "save",
            section: "address",
            address: "Test street",
            pin: { lat: 91, lng: 0 },
          })
        ).status,
        400,
      );
      await ensureProfile({ uid: "b", name: "Bob" });
      assert.equal(
        (
          await a({
            action: "save",
            section: "address",
            pin,
            address: "Unit 5, O'Brien Street",
          })
        ).status,
        200,
      );
      assert.equal(
        (await a({ action: "save", section: "profile", name: "Ali" })).status,
        200,
      );
      await ensureProfile({ uid: "a", name: "Alice" });
      const first = await (await a({ action: "profile" })).json();
      assert.deepEqual(first.profile, {
        name: "Ali",
        pin,
        address: "Unit 5, O'Brien Street",
      });
      assert.equal(
        (await a({ action: "review", id: 0, stars: 6, comment: "Hi" })).status,
        400,
      );
      for (const stars of [3, 5])
        assert.equal(
          (await a({ action: "review", id: 0, stars, comment: "Crispy!" }))
            .status,
          200,
        );
      const reviews = await (await publicReviews(0)).json();
      assert.equal(reviews.length, 1);
      assert.equal(reviews[0].stars, 5);
      assert.equal(reviews[0].key, undefined);
      assert.equal(
        (
          await a({
            action: "removeReview",
            role: "moderator",
            id: 0,
            key: "a",
          })
        ).status,
        403,
      );
      assert.equal(
        (
          await handleCustomer("staff", {
            action: "removeReview",
            id: 0,
            key: "a",
          })
        ).status,
        200,
      );
      assert.deepEqual(await (await publicReviews(0)).json(), []);
      const order = {
        action: "order",
        cart: dishes.map((d) => (d.id === 0 ? 1 : 0)),
        pin,
        address: "Example address",
        expected: 1145,
        code: "CRAVE10",
        requestId: randomUUID(),
      };
      assert.equal((await a({ ...order, expected: 1 })).status, 409);
      assert.equal((await a(order)).status, 200);
      assert.equal((await a(order)).status, 200);
      const own = await (
        await a({ action: "profile", section: "orders" })
      ).json();
      assert.equal(own.orders.length, 1);
      assert.deepEqual(own.orders[0].pin, pin);
      assert.equal(
        (await a({ ...order, pin: { lat: 0, lng: 0 } })).status,
        409,
      );
      assert.equal(own.orders[0].total, 1145);
      const other = await (
        await handleCustomer("b", {
          action: "profile",
          uid: "a",
          section: "orders",
        })
      ).json();
      assert.deepEqual(other.orders, []);
      process.env.ADMIN_UIDS = "manager";
      const admin = async (body) => manage("manager", body);
      assert.equal(
        (await manage("a", { action: "load", admin: true })).status,
        403,
      );
      const dashboard = await (await admin({ action: "load" })).json();
      assert.equal(dashboard.orders.length, 1);
      const id = dashboard.orders[0].id;
      assert.equal(
        (await admin({ action: "status", id, status: "delivered" })).status,
        400,
      );
      for (const status of ["preparing", "dispatched", "delivered"])
        assert.equal(
          (await admin({ action: "status", id, status })).status,
          200,
        );
      assert.match(
        (await (await a({ action: "alerts" })).json())[0].message,
        /delivered/,
      );
      assert.equal(
        (await admin({ action: "coupon", code: "SAVE20", percent: 20 })).status,
        200,
      );
      assert.equal(
        (
          await admin({
            action: "item",
            id: 0,
            original: 10,
            name: "Special",
            discount: 25,
            hidden: false,
          })
        ).status,
        200,
      );
      assert.equal(
        (
          await a({
            ...order,
            requestId: randomUUID(),
            code: "SAVE20",
            expected: 600,
          })
        ).status,
        200,
      );
      assert.equal(
        (await admin({ action: "block", id: "b", blocked: true })).status,
        200,
      );
      assert.equal(
        (await (await admin({ action: "load" })).json()).users.find(
          (u) => u.id === "b",
        ).blocked,
        true,
      );
      assert.equal(
        (await admin({ action: "block", id: "manager", blocked: true })).status,
        400,
      );

      assert.deepEqual(other.profile, { name: "Bob", address: "" });
    } finally {
      await Promise.all(getApps().map((app) => deleteApp(app)));
      emulator.stop();
    }
  },
);
