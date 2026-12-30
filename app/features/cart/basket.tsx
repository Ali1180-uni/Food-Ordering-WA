"use client";
import { createContext, useContext, useEffect, useState } from "react";
import { priceWithOffer } from "./offer";
import { Plus, Minus, ShoppingCart } from "lucide-react";
import type { dishes } from "../../catalog";
type Coupons = { code: string; percent: number }[];
type Product = { hidden: boolean } & Pick<
  (typeof dishes)[number],
  "name" | "saleCents" | "original" | "discount"
>;
const key = "crave:bag:v2";
function useBasket(known: Product[], coupons: Coupons) {
  const [selected, select] = useState(0),
    [ready, setReady] = useState(false);
  const [cart, setCart] = useState<number[]>(() => known.map(() => 0));
  const [code, setCode] = useState("");
  const [saving, setSaving] = useState(false);
  useEffect(() => {
    try {
      const data = JSON.parse(sessionStorage.getItem(key) || "null");
      if (
        Array.isArray(data) &&
        data.length === known.length &&
        data.every((n) => Number.isInteger(n) && n >= 0 && n <= 99)
      ) {
        setCart(data.map((n, i) => (known[i].hidden ? 0 : n)));
        const saved = sessionStorage.getItem(key + ":offer") || "";
        if (data.some(Boolean) && coupons.some((c) => c.code === saved))
          setCode(saved);
      }
    } catch {}
    setReady(true);
  }, [known.length]);
  useEffect(() => {
    if (ready)
      try {
        sessionStorage.setItem(key, JSON.stringify(cart));
        if (code && cart.some(Boolean))
          sessionStorage.setItem(key + ":offer", code);
        else sessionStorage.removeItem(key + ":offer");
      } catch {}
  }, [ready, cart, code]);
  const count = cart.reduce((a, b) => a + b, 0);
  const subtotal = cart.reduce(
    (sum, n, i) => sum + (n ? n * known[i].saleCents : 0),
    0,
  );
  const { cents, savings } = priceWithOffer(subtotal, code, coupons);
  useEffect(() => {
    if (ready && !count) setCode("");
  }, [ready, count]);
  const total = cents / 100;
  const original =
    cart.reduce(
      (sum, n, i) => sum + (n ? n * Math.round(known[i].original * 100) : 0),
      0,
    ) / 100;
  const active = cart[selected] ? selected : cart.findIndex(Boolean);
  function update(i: number, d: number) {
    if (saving || known[i].hidden) return;
    select(i);
    setCart((old) =>
      old.map((v, j) => (j === i ? Math.min(99, Math.max(0, v + d)) : v)),
    );
  }
  function controls(i: number) {
    return (
      <div className="controls">
        {cart[i] > 0 && (
          <>
            <button
              disabled={saving}
              aria-label={"Remove " + known[i].name}
              onClick={() => update(i, -1)}
            >
              <Minus />
            </button>
            {cart[i]}
          </>
        )}
        <button
          className={cart[i] ? "" : "add-dish"}
          disabled={saving || cart[i] >= 99}
          aria-label={"Add " + known[i].name}
          onClick={() => update(i, 1)}
        >
          {!cart[i] && (
            <span>
              <ShoppingCart size={17} />
              Add to cart
            </span>
          )}
          <Plus />
        </button>
      </div>
    );
  }

  return {
    code,
    savings,
    subtotal,
    coupons,
    toggleOffer: (selected: string) => {
      if (!saving) setCode(code === selected ? "" : selected);
    },
    known,
    ready,
    cart,
    count,
    cents,
    total,
    original,
    active,
    controls,
    update,
    saving,
    setSaving,
    clear() {
      setCart(known.map(() => 0));
      setCode("");
      try {
        sessionStorage.removeItem(key);
        sessionStorage.removeItem(key + ":offer");
      } catch {}
    },
  };
}
const Cart = createContext<ReturnType<typeof useBasket> | null>(null);
export function BasketProvider({
  known,
  coupons,
  children,
}: {
  known: Product[];
  coupons: Coupons;
  children: React.ReactNode;
}) {
  const state = useBasket(known, coupons);
  return <Cart.Provider value={state}>{children}</Cart.Provider>;
}
export function useCart() {
  const ctx = useContext(Cart);
  if (!ctx) throw Error("Missing basket provider");
  return ctx;
}
