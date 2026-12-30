"use client";
import { useCart } from "./basket";

import { BadgePercent, Plus, TicketPercent } from "lucide-react";
import { money } from "../../restaurant";
import { asset } from "../../asset";
import type { extras as suggestions } from "../../catalog";
export default function Summary({ extras }: { extras: typeof suggestions }) {
  const {
    code,
    coupons,
    subtotal,
    savings,
    toggleOffer,
    saving,
    cart,
    known,
    original,
    total,
    update,
    controls,
  } = useCart();
  extras = extras
    .filter((d) => !known[d.id].hidden)
    .map((d) => ({ ...d, ...known[d.id], price: known[d.id].saleCents / 100 }));
  return (
    <>
      {cart.map(
        (n, i) =>
          n > 0 && (
            <div key={i} className="bagline">
              <img src={asset(String(i))} alt="" />
              <div>
                <b>{known[i].name}</b>
                <small>
                  <s>{money(known[i].original * n)}</s>{" "}
                  {money((known[i].saleCents * n) / 100)} · {known[i].discount}%
                  off
                </small>
              </div>
              {controls(i)}
            </div>
          ),
      )}
      {coupons.map((offer) => (
        <button
          key={offer.code}
          disabled={saving}
          type="button"
          className="coupon"
          aria-pressed={code === offer.code}
          onClick={() => toggleOffer(offer.code)}
        >
          <TicketPercent size={22} />
          <span>
            {offer.code}
            <small>Extra {offer.percent}% off your bag</small>
          </span>
          <b>{code === offer.code ? "Remove" : "Apply"}</b>
        </button>
      ))}
      <div className="receipt" aria-live="polite">
        <div>
          Subtotal <span>{money(original)}</span>
        </div>
        <div>
          <span>
            <BadgePercent size={16} />
            Discounts
          </span>
          <b>−{money(original - subtotal / 100)}</b>
        </div>
        {code && (
          <div className="coupon-saved">
            <span>{code}</span>
            <b>−{money(savings / 100)}</b>
          </div>
        )}
        <div>
          <b>Total</b>
          <b>{money(total)}</b>
        </div>
      </div>
      {extras.some((d) => !cart[d.id]) && (
        <>
          <h3>Goes well with your order</h3>
          <div className="suggestions">
            {extras
              .filter((d) => !cart[d.id])
              .slice(0, 3)
              .map((d) => (
                <button
                  disabled={saving}
                  key={d.id}
                  type="button"
                  aria-label={"Add " + d.name}
                  onClick={() => update(d.id, 1)}
                >
                  <img alt="" src={asset(String(d.id))} />
                  <small>{d.discount}% off</small>
                  {d.name}
                  <span>
                    {money(d.price)} <Plus size={16} />
                  </span>
                </button>
              ))}
          </div>
        </>
      )}
    </>
  );
}
