import { IdentityProvider } from "./features/auth/session";
import { BasketProvider } from "./features/cart/basket";
import Navigation from "./components/Navigation";
import { store } from "./server/store";
import { connection } from "next/server";
import "./operations.css";

import "@fontsource-variable/dm-sans";
import "@fontsource-variable/bricolage-grotesque";
import "./style.css";
import "./routes.css";
import { restaurant } from "./restaurant";
export const metadata = {
  title: restaurant.name + " | Fresh food delivery",
  description: "Browse the " + restaurant.name + " menu and build your order.",
};
export default async function Layout({
  children,
}: {
  children: React.ReactNode;
}) {
  await connection();
  const { products, coupons } = await store();
  return (
    <html
      lang="en"
      data-scroll-behavior="smooth"
      style={{ "--orange": restaurant.accent } as React.CSSProperties}
    >
      <body>
        <IdentityProvider>
          <BasketProvider known={products} coupons={coupons}>
            <Navigation enabled={process.env.FIRESTORE_ENABLED === "true"} />
            {children}
          </BasketProvider>
        </IdentityProvider>
      </body>
    </html>
  );
}
