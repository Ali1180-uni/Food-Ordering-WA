import { IdentityProvider } from "./features/auth/session";
import { BasketProvider } from "./features/cart/basket";
import Navigation from "./components/Navigation";
import { dishes } from "./catalog";

import "@fontsource-variable/dm-sans";
import "@fontsource-variable/bricolage-grotesque";
import "./style.css";
import "./routes.css";
import { restaurant } from "./restaurant";
export const metadata = {
  title: restaurant.name + " | Fresh food delivery",
  description: "Browse the " + restaurant.name + " menu and build your order.",
};
export default function Layout({ children }: { children: React.ReactNode }) {
  return (
    <html
      lang="en"
      data-scroll-behavior="smooth"
      style={{ "--orange": restaurant.accent } as React.CSSProperties}
    >
      <body>
        <IdentityProvider>
          <BasketProvider
            known={dishes.map(({ name, saleCents, original, discount }) => ({
              name,
              saleCents,
              original,
              discount,
            }))}
          >
            <Navigation />
            {children}
          </BasketProvider>
        </IdentityProvider>
      </body>
    </html>
  );
}
