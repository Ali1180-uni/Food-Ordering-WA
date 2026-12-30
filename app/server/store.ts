import { restaurantRoot } from "./firebase";
import { dishes } from "../catalog";
import { offer } from "../features/cart/offer";
export const settingsRef = () =>
  restaurantRoot().collection("settings").doc("store");
export async function store() {
  const cfg =
    process.env.FIRESTORE_ENABLED === "true"
      ? (await settingsRef().get()).data()
      : undefined;
  const products = dishes.map((d) => {
    const item = cfg?.items?.[d.id];
    const discount = item?.discount ?? d.discount,
      original = item?.original ?? d.original;
    const saleCents = Math.round(
      (Math.round(original * 100) * (100 - discount)) / 100,
    );
    return {
      ...d,
      name: item?.name ?? d.name,
      hidden: item?.hidden === true,
      original,
      discount,
      saleCents,
      price: saleCents / 100,
    };
  });
  const coupons: { code: string; percent: number }[] = cfg?.coupons ?? [offer];
  return { products, coupons, banner: String(cfg?.banner ?? "") };
}
