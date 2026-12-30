import { store } from "./server/store";
import Storefront from "./features/catalog/storefront";
import { categories, list } from "./catalog";
export default async function Catalog({
  menuOnly = false,
}: {
  menuOnly?: boolean;
}) {
  const { products, banner } = await store();
  return (
    <>
      {" "}
      {banner && <div className="store-banner">{banner}</div>}
      <Storefront
        menuOnly={menuOnly}
        enabled={process.env.FIRESTORE_ENABLED === "true"}
        initial={list(
          "",
          "",
          1,
          products.filter((p) => !p.hidden),
        )}
        groups={categories}
      />
    </>
  );
}
