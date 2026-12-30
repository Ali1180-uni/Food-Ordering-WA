export const offer = { code: "CRAVE10", percent: 10 } as const;
export function priceWithOffer(
  subtotalCents: number,
  code: string,
  coupons: { code: string; percent: number }[] = [offer],
) {
  const coupon = coupons.find((c) => c.code === code);
  const savings = coupon
    ? Math.round((subtotalCents * coupon.percent) / 100)
    : 0;
  return { savings, cents: subtotalCents - savings };
}
