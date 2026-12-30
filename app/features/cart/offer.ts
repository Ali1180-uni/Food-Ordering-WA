export const offer = { code: "CRAVE10", percent: 10 } as const;
export function priceWithOffer(subtotalCents: number, code: string) {
  const savings =
    code === offer.code ? Math.round((subtotalCents * offer.percent) / 100) : 0;
  return { savings, cents: subtotalCents - savings };
}
