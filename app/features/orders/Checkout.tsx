"use client";
import { useRef, useState, useEffect } from "react";
import { Skeleton } from "../../components/Loading";
import { useCart } from "../cart/basket";
import Summary from "../cart/summary";
import { money } from "../../restaurant";
import { customer } from "../../customer";
import { useDetails } from "./data";
import {
  ShoppingBag,
  ArrowRight,
  LocateFixed,
  X,
  MapPin,
  ReceiptText,
} from "lucide-react";
import type { extras as Suggestions } from "../../catalog";
export function Address({
  value,
  change,
}: {
  value: string;
  change: (value: string) => void;
}) {
  const [note, say] = useState("");
  function locate() {
    if (!navigator.geolocation) return say("Enter your address manually.");
    say("Locating…");
    navigator.geolocation.getCurrentPosition(
      ({ coords }) => {
        change(coords.latitude.toFixed(5) + ", " + coords.longitude.toFixed(5));
        say("Confirm your coordinates or enter a street address.");
      },
      () => say("Location unavailable. Please type an address."),
      { timeout: 10000 },
    );
  }
  return (
    <>
      <label>
        Delivery address
        <input
          required
          maxLength={240}
          placeholder="Street, building and apartment"
          value={value}
          onChange={(e) => change(e.target.value)}
        />
      </label>
      <button type="button" className="use-gps" onClick={locate}>
        <LocateFixed size={18} />
        Use current location
      </button>
      <small role="status">{note}</small>
    </>
  );
}
export function BagPage({ extras }: { extras: typeof Suggestions }) {
  const { count, ready, total } = useCart();
  return (
    <main className="route-wrap narrow">
      <h1>Your bag</h1>
      <div className="sheet">
        {!ready ? (
          <Skeleton label="Loading your bag" rows={5} />
        ) : !count ? (
          <Empty />
        ) : (
          <>
            <Summary extras={extras} />
            <a href="/buy" className="primary">
              Buy · {money(total)} <ArrowRight size={18} />
            </a>
          </>
        )}
      </div>
    </main>
  );
}
function Empty() {
  return (
    <div className="empty">
      <ShoppingBag size={44} />
      <h3>Your bag is empty</h3>
      <p>Add a dish to see your savings and delivery options.</p>
      <a href="/menu" className="primary">
        Explore menu
      </a>
    </div>
  );
}
export function Checkout({
  extras,
  enabled,
}: {
  extras: typeof Suggestions;
  enabled: boolean;
}) {
  const {
    code,
    cart,
    cents,
    known,
    ready,
    count,
    saving,
    setSaving,
    total,
    clear,
  } = useCart();
  const { data, remember, status } = useDetails(enabled);
  const [address, change] = useState(""),
    [error, say] = useState("");
  const attempt = useRef({ fingerprint: "", requestId: "" });
  const modal = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    if (data.profile.address) change((a) => a || data.profile.address || "");
  }, [data]);
  async function order() {
    if (saving || !count || !address.trim()) return;
    setSaving(true);
    say("");
    try {
      if (enabled) {
        const fingerprint = JSON.stringify([cart, code, address, cents]);
        if (attempt.current.fingerprint !== fingerprint)
          attempt.current = { fingerprint, requestId: crypto.randomUUID() };
        await customer("order", {
          code,
          cart,
          address,
          expected: cents,
          requestId: attempt.current.requestId,
        });
      } else
        remember({
          ...data,
          orders: [
            {
              updated: Date.now(),
              address,
              total: cents,
              items: cart.flatMap((quantity, i) =>
                quantity ? [{ quantity, name: known[i].name }] : [],
              ),
            },
            ...data.orders,
          ].slice(0, 20),
        });
      clear();
      location.replace("/tracking");
    } catch (e) {
      say(e instanceof Error ? e.message : "Order failed. Please retry.");
      setSaving(false);
    }
  }
  return (
    <main className="route-wrap">
      <h1>Checkout</h1>
      {!ready ? (
        <Skeleton label="Loading your bag" rows={5} />
      ) : !count ? (
        <Empty />
      ) : (
        <div className="checkout-columns">
          <section className="sheet">
            <h2>
              <ReceiptText />
              Order details
            </h2>
            <Summary extras={extras} />
          </section>
          <form
            className="sheet"
            onSubmit={(e) => {
              e.preventDefault();
              say("");
              modal.current?.showModal();
            }}
          >
            <h2>
              <MapPin />
              Delivery
            </h2>
            <Address value={address} change={change} />
            {status === "Loading…" ? <Skeleton rows={2} /> : <p>{status}</p>}
            <p>Demo checkout · No charge or real delivery.</p>
            <button className="primary" disabled={!!status || !address.trim()}>
              Review order · {money(total)}
            </button>
          </form>
          <dialog
            ref={modal}
            className="order-overlay"
            aria-label="Review order"
            onCancel={(e) => {
              if (saving) e.preventDefault();
            }}
          >
            <button
              className="close"
              disabled={saving}
              aria-label="Close"
              onClick={() => modal.current?.close()}
            >
              <X />
            </button>
            <h2>Review order</h2>
            <p>{address}</p>
            <Summary extras={extras} />
            <p>
              {enabled ? "Saved to order history" : "Session only"} · No charge
              or delivery
            </p>
            <div role="alert">{error}</div>
            <button className="primary" disabled={saving} onClick={order}>
              {saving ? "Saving…" : "Start demo order · " + money(total)}
            </button>
          </dialog>
        </div>
      )}
    </main>
  );
}
