"use client";
import { useRef, useState, useEffect } from "react";
import { Skeleton } from "../../components/Loading";
import { useCart } from "../cart/basket";
import Summary from "../cart/summary";
import { money } from "../../restaurant";
import { customer } from "../../customer";
import { useDetails } from "./data";
import { ShoppingBag, ArrowRight, X, MapPin, ReceiptText } from "lucide-react";
import type { extras as Suggestions } from "../../catalog";
import { Address } from "./Address";
import type { Pin } from "./data";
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
  const [pin, setPin] = useState<Pin>(),
    [editing, block] = useState(false);
  const attempt = useRef({ fingerprint: "", requestId: "" });
  const modal = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    setPin(data.profile.pin);
    change(data.profile.address || "");
  }, [data]);
  async function order() {
    if (saving || !count || !address.trim()) return;
    setSaving(true);
    say("");
    try {
      if (enabled) {
        const fingerprint = JSON.stringify([cart, code, address, cents, pin]);
        if (attempt.current.fingerprint !== fingerprint)
          attempt.current = { fingerprint, requestId: crypto.randomUUID() };
        await customer("order", {
          code,
          cart,
          address,
          pin,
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
              pin,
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
              if (editing || status || !address.trim()) return;
              say("");
              modal.current?.showModal();
            }}
          >
            <h2>
              <MapPin />
              Delivery
            </h2>
            {!status && (
              <Address
                value={address}
                change={change}
                pin={pin}
                setPin={setPin}
                block={block}
              />
            )}
            {status === "Loading…" ? <Skeleton rows={2} /> : <p>{status}</p>}
            <p>Demo checkout · No charge or real delivery.</p>
            <button
              className="primary"
              disabled={editing || !!status || !address.trim()}
            >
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
            {pin && (
              <small>
                Delivery pin · {pin.lat.toFixed(6)}, {pin.lng.toFixed(6)}
              </small>
            )}
            <button
              type="button"
              className="use-gps"
              onClick={() => modal.current?.close()}
              disabled={saving}
            >
              Edit delivery location
            </button>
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
