"use client";
import dynamic from "next/dynamic";
const RouteMap = dynamic(() => import("./RouteMap"), {
  ssr: false,
  loading: () => <div className="ride-map" />,
});
import { destinations } from "../auth/paths";
import { Skeleton } from "../../components/Loading";
import { useDetails } from "./data";
import { Address } from "./Address";
import type { Pin } from "./data";
import { customer } from "../../customer";
import { auth } from "../../auth";
import { syncCookie } from "../auth/session";
import { money } from "../../restaurant";
import { useState, useEffect } from "react";
import {
  Bike,
  MapPin,
  LogOut,
  ArrowRight,
  CheckCircle,
  ChefHat,
} from "lucide-react";
export function Account({
  section,
  enabled,
}: {
  section: "profile" | "orders" | "address" | "tracking";
  enabled: boolean;
}) {
  const { user, data, status, remember } = useDetails(enabled, section);
  const [name, setName] = useState(""),
    [address, change] = useState(""),
    [note, say] = useState(""),
    [busy, lock] = useState(false);
  const [pin, setPin] = useState<Pin>(),
    [editing, block] = useState(false);
  const [preview, showPreview] = useState<{
    name?: string;
    address?: string;
  } | null>(null);
  const [tiles, showTiles] = useState(false);
  const [now, tick] = useState(0);
  useEffect(() => {
    setName(data.profile.name || user?.displayName || "");
    setPin(data.profile.pin);
    change(data.profile.address || "");
  }, [data, user]);
  useEffect(() => {
    if (section !== "tracking") return;
    tick(Date.now());
    const timer = setInterval(() => tick(Date.now()), 1000);
    return () => clearInterval(timer);
  }, [section]);
  const latest = data.orders[0];
  const state = latest?.status;
  const demo = !state || state === "demo";
  const cancelled = state === "cancelled";
  const elapsed =
    Math.max(0, now - (latest?.statusAt ?? latest?.updated ?? now)) / 60000;
  const minutes =
    state === "delivered"
      ? 0
      : state === "dispatched"
        ? Math.max(0, 15 - elapsed)
        : demo
          ? Math.max(0, 20 - elapsed)
          : Math.max(15, 20 - elapsed);
  const progress =
    state === "delivered"
      ? 1
      : state === "dispatched" || demo
        ? Math.min(1, Math.max(0, 1 - minutes / (demo?19.85:15)))
        : 0;
  const title = {
    profile: "My profile",
    orders: "My orders",
    address: "Delivery address",
    tracking: "Track order",
  }[section];
  const stage =
    state === "delivered" || (demo && minutes <= 0)
      ? 2
      : state === "dispatched" || (demo && minutes <= 19.85)
        ? 1
        : 0;
  const editor = section === "profile" || section === "address";
  return (
    <main className="route-wrap narrow">
      <h1>{title}</h1>
      <div className="sheet">
        {!enabled && (
          <small className="demo-note">
            Demo mode · Changes last for this browser session
          </small>
        )}
        {status === "Loading…" ? (
          <Skeleton label="Loading your account" />
        ) : status ? (
          <p role="status">{status}</p>
        ) : editor ? (
          <form
            onSubmit={async (e) => {
              e.preventDefault();
              if (editing || busy) return;
              lock(true);
              const previous = preview;
              try {
                const profile = {
                  name: name.trim(),
                  address: address.trim(),
                  pin,
                };
                showPreview(profile);
                say("");
                if (enabled) await customer("save", { section, ...profile });
                else remember({ ...data, profile });
                say("Saved successfully.");
                const from = new URLSearchParams(location.search).get("from");
                if (
                  from &&
                  destinations.includes(from) &&
                  from !== location.pathname
                )
                  location.replace(from);
              } catch {
                showPreview(previous);
                say("Could not save. Your draft is still here. Please retry.");
              } finally {
                lock(false);
              }
            }}
          >
            <div className="saved-preview" aria-live="polite">
              <small>
                {busy
                  ? "Saving…"
                  : section === "profile"
                    ? "Display name"
                    : "Default address"}
              </small>
              <b>
                {(section === "profile"
                  ? (preview || data.profile).name
                  : (preview || data.profile).address) || "Not set yet"}
              </b>
            </div>
            {section === "profile" ? (
              <>
                <p>{user?.email || user?.phoneNumber}</p>
                <label>
                  Display name
                  <input
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    maxLength={60}
                    required
                  />
                </label>
              </>
            ) : (
              <Address
                value={address}
                change={change}
                pin={pin}
                setPin={setPin}
                block={block}
              />
            )}
            <button
              disabled={
                editing ||
                busy ||
                (section === "profile" ? !name.trim() : !address.trim())
              }
              className="primary"
            >
              {busy
                ? "Saving…"
                : section === "profile"
                  ? "Save profile"
                  : "Save address"}
            </button>
            <p role="status">{note}</p>
          </form>
        ) : !latest ? (
          <div className="empty">
            <ChefHat size={44} />
            <h3>
              {section === "tracking"
                ? "No delivery to track"
                : "No orders yet"}
            </h3>
            <p>
              {section === "tracking"
                ? "Your latest delivery will appear here once you order."
                : "Your order history will appear here after checkout."}
            </p>
            <a href="/menu" className="primary">
              Explore menu
            </a>
          </div>
        ) : section === "orders" ? (
          <>
            {data.orders.map((o, i) => (
              <section className="order-row" key={o.updated}>
                <b>
                  {new Date(o.updated).toLocaleString()} ·{" "}
                  {money(o.total / 100)} · {o.status || "Demo"}
                </b>
                <p>
                  {o.items.map((d) => d.quantity + " × " + d.name).join(", ")}
                </p>
                {i === 0 && (
                  <a href="/tracking">
                    Track latest order <ArrowRight size={16} />
                  </a>
                )}
              </section>
            ))}
          </>
        ) : (
          <>
            <h2>
              {cancelled
                ? "Order cancelled"
                : state === "pending"
                  ? "Awaiting confirmation"
                  : stage === 2
                    ? "Delivered"
                    : minutes === 0
                      ? "Rider arriving"
                      : "Estimated " + Math.ceil(minutes) + " min remaining"}
            </h2>
            <p>Simulated route · {money(latest.total / 100)}{!cancelled&&stage!==2&&<span className="eta-clock"> · {Math.floor(minutes)}m {String(Math.floor(minutes*60)%60).padStart(2,"0")}s left</span>}</p>
            {!cancelled && (
              <>
                <RouteMap
                  pin={latest.pin}
                  tiles={tiles && !!latest.pin}
                  progress={progress}
                />
                {latest.pin && !tiles && (
                  <button
                    className="street-btn"
                    onClick={() => showTiles(true)}
                  >
                    Show streets · Share map area with OpenStreetMap
                  </button>
                )}
                {!latest.pin && (
                  <small>
                    Route preview only. No delivery pin was selected.
                  </small>
                )}
                <div className="steps">
                  {[state==="pending"?"Received":"Preparing", "On the way", "Delivered"].map((label, i) => (
                    <span key={label} className={stage >= i ? "done" : ""}>
                      <CheckCircle size={18} />
                      {label}
                    </span>
                  ))}
                </div>
              </>
            )}
            <p>
              {latest.items.map((i) => i.quantity + " × " + i.name).join(", ")}
            </p>
            <b>Delivery to</b>
            <p>{latest.address}</p>
            {latest.pin && (
              <p>
                Delivery pin · {latest.pin.lat.toFixed(6)},{" "}
                {latest.pin.lng.toFixed(6)}
              </p>
            )}
            <a href="/orders">
              All orders <ArrowRight size={16} />
            </a>
          </>
        )}
        {section === "profile" && (
          <div className="account-links">
            <a href="/address?from=/profile">
              Delivery address <ArrowRight size={16} />
            </a>
            <a href="/orders">
              Order history <ArrowRight size={16} />
            </a>
            <button
              onClick={async () => {
                try {
                  sessionStorage.removeItem("crave:demo:" + user?.uid);
                  await syncCookie(null);
                  await auth?.signOut();
                  location.replace("/");
                } catch {
                  say("Unable to sign out. Please retry.");
                }
              }}
            >
              <LogOut size={17} />
              Sign out
            </button>
          </div>
        )}
      </div>
    </main>
  );
}
