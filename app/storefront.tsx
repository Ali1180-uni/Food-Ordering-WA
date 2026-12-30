import Storefront from "./features/catalog/storefront";
import { categories, list } from "./catalog";
export default function Catalog({ menuOnly = false }: { menuOnly?: boolean }) {
  return (
    <Storefront
      menuOnly={menuOnly}
      enabled={process.env.FIRESTORE_ENABLED === "true"}
      initial={list()}
      groups={categories}
    />
  );
}
