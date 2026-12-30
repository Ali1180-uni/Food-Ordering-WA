"use client";
import { useState, useEffect, useCallback } from "react";
import { auth } from "../auth";
import type { store } from "../server/store";
import type { Order } from "../features/orders/data";
import { money } from "../restaurant";
import { Bell, RefreshCw } from "lucide-react";
type Board = Awaited<ReturnType<typeof store>> & {
  users: { id: string; name: string; blocked: boolean; admin: boolean }[];
  orders: (Order & {
    id: string;
    owner: string;
    orderId: string;
    code: string;
    savings: number;
    status: string;
  })[];
};
async function request(body: object) {
  const token = await auth?.currentUser?.getIdToken();
  const res = await fetch("/api/admin", {
    method: "POST",
    headers: {
      Authorization: "Bearer " + token,
      "Content-Type": "application/json",
    },
    body: JSON.stringify(body),
  });
  const data = await res.json();
  if (!res.ok) throw Error(data.error);
  return data;
}
const tabs = ["Orders", "Listings", "Coupons", "Accounts"];
export default function Dashboard() {
  const [data, set] = useState<Board>(),
    [tab, select] = useState(0),
    [message, say] = useState(""),
    [busy, lock] = useState(false);
  const run = useCallback(async (body?: object) => {
    lock(true);
    say("");
    try {
      if (body) await request(body);
      set(await request({ action: "load" }));
      say(body ? "Changes saved." : "");
    } catch (e) {
      say(e instanceof Error ? e.message : "Please retry.");
    } finally {
      lock(false);
    }
  }, []);
  useEffect(() => {
    run();
  }, [run]);
  useEffect(() => {
    if (tab || busy || !data) return;
    let live=true;const timer = setInterval(async () => {
      if(document.hidden)return;try{const {time}=await request({action:"pulse"});if(live&&time>Math.max(0,...data.orders.map(o=>o.statusAt??0)))await run()}catch{if(live)say("Automatic refresh failed. Please retry.")}
    }, 60000);
    return () => {live=false;clearInterval(timer)};
  }, [tab, busy, data, run]);
  return (
    <main className="route-wrap ops">
      <div className="ops-head">
        <h1>Restaurant admin</h1>
        <button disabled={busy} onClick={() => run()}>
          <RefreshCw size={16} />
          Refresh
        </button>
      </div>
      <div className="ops-tabs">
        {tabs.map((name, i) => (
          <button key={name} aria-pressed={tab === i} onClick={() => select(i)}>
            {name}
          </button>
        ))}
      </div>
      <p role="status">{busy ? "Updating…" : message}</p>
      {data && (
        <fieldset disabled={busy}>
          {tab === 0 && (
            <>
              <h2 aria-live="polite">
                <Bell size={20} />{" "}
                {data.orders.filter((o) => o.status === "pending").length}{" "}
                awaiting review
              </h2>
              <p>Latest 50 orders · Refreshes every minute</p>
              {!data.orders.length && <p>No orders yet.</p>}
              {data.orders.map((o) => (
                <section key={o.id}>
                  <strong>
                    #{o.orderId.slice(0, 6)} · {money(o.total / 100)} ·{" "}
                    {o.status}
                  </strong>
                  <small>
                    {new Date(o.updated).toLocaleString()} · {o.owner}
                  </small>
                  <p>
                    {o.items.map((i) => i.quantity + " × " + i.name).join(", ")}
                  </p>
                  {o.code && (
                    <p>
                      {o.code} · Saved {money(o.savings / 100)}
                    </p>
                  )}
                  <p>
                    {o.address}{" "}
                    {o.pin &&
                      " · " +
                        o.pin.lat.toFixed(6) +
                        ", " +
                        o.pin.lng.toFixed(6)}
                  </p>
                  <div className="ops-tabs">
                    {(o.status === "pending"
                      ? ["preparing", "cancelled"]
                      : o.status === "preparing"
                        ? ["dispatched", "cancelled"]
                        : o.status === "dispatched"
                          ? ["delivered"]
                          : []
                    ).map((status) => (
                      <button
                        key={status}
                        onClick={() => {
                          if (confirm("Mark order as " + status + "?"))
                            run({ action: "status", id: o.id, status });
                        }}
                      >
                        {
                          {
                            preparing: "Accept order",
                            cancelled: "Cancel order",
                            dispatched: "Dispatch",
                            delivered: "Mark delivered",
                          }[status]
                        }
                      </button>
                    ))}
                  </div>
                </section>
              ))}
            </>
          )}
          {tab === 1 && (
            <>
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  run({
                    action: "banner",
                    banner: new FormData(e.currentTarget).get("banner"),
                  });
                }}
              >
                <label>
                  Store announcement
                  <input
                    name="banner"
                    maxLength={140}
                    defaultValue={data.banner}
                  />
                </label>
                <button>Publish</button>
              </form>
              {data.products.map((d) => (
                <form
                  key={JSON.stringify(d)}
                  onSubmit={(e) => {
                    e.preventDefault();
                    const f = new FormData(e.currentTarget);
                    run({
                      action: "item",
                      id: d.id,
                      name: f.get("title"),
                      original: Number(f.get("price")),
                      discount: Number(f.get("discount")),
                      hidden: !f.has("visible"),
                    });
                  }}
                >
                  <label>
                    Dish
                    <input
                      required
                      name="title"
                      defaultValue={d.name}
                      maxLength={70}
                    />
                  </label>
                  <label>
                    Price ($)
                    <input
                      required
                      name="price"
                      type="number"
                      step=".01"
                      min=".01"
                      max="10000"
                      defaultValue={d.original}
                    />
                  </label>
                  <label>
                    Discount (%)
                    <input
                      required
                      name="discount"
                      type="number"
                      min="0"
                      max="95"
                      defaultValue={d.discount}
                    />
                  </label>
                  <label>
                    Listed
                    <input
                      name="visible"
                      type="checkbox"
                      defaultChecked={!d.hidden}
                    />
                  </label>
                  <button>Save</button>
                </form>
              ))}
            </>
          )}
          {tab === 2 && (
            <>
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  const f = new FormData(e.currentTarget);
                  run({
                    action: "coupon",
                    code: String(f.get("code")).toUpperCase(),
                    percent: Number(f.get("percent")),
                  });
                }}
              >
                <label>
                  Coupon code
                  <input
                    name="code"
                    required
                    pattern="[A-Za-z0-9\\-]{3,20}"
                    placeholder="WELCOME20"
                  />
                </label>
                <label>
                  Discount (%)
                  <input
                    required
                    name="percent"
                    type="number"
                    min="1"
                    max="95"
                  />
                </label>
                <button>Add or update</button>
              </form>
              {data.coupons.map((c) => (
                <section key={c.code}>
                  <b>
                    {c.code} · {c.percent}% off
                  </b>
                  <button
                    onClick={() => run({ action: "remove", code: c.code })}
                  >
                    Remove
                  </button>
                </section>
              ))}
            </>
          )}
          {tab === 3 && (
            <>
              <p>50 recently updated Crave accounts</p>
              {data.users.map((u) => (
                <section key={u.id}>
                  <strong>{u.name || "Customer"}</strong>
                  <small>{u.id}</small>
                  {u.admin ? (
                    "Administrator"
                  ) : (
                    <button
                      onClick={() => {
                        if (
                          confirm(
                            (u.blocked ? "Unblock" : "Block") +
                              " this Crave account?",
                          )
                        )
                          run({
                            action: "block",
                            id: u.id,
                            blocked: !u.blocked,
                          });
                      }}
                    >
                      {u.blocked ? "Unblock" : "Block"}
                    </button>
                  )}
                </section>
              ))}
            </>
          )}
        </fieldset>
      )}
    </main>
  );
}
