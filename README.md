# Crave Kitchen

First review build for one restaurant. Brand, USD prices, menu, and delivery times are examples. Run npm ci followed by npm run dev. Open http://localhost:3000. Run npm run build to check production compilation.

## Routes and modules

- / and /menu browse the public catalog. /bag stores quantities in sessionStorage across sign-in redirects.
- /login and /signup support Google, email and phone. A successful Firebase ID token exchange sets a short-lived HttpOnly same-site cookie. Only internal destinations can be selected for return.
- /buy, /tracking, /orders, /profile and /address require server verification before rendering. The customer API independently verifies bearer tokens.
- app/features contains auth, cart, catalog and order components. app/components holds shared navigation and the protected page wrapper. app/server/session.ts validates sessions.
- app/restaurant.ts contains brand defaults. app/menu.ts contains menu data. app/catalog.ts calculates sample discounts. app/asset.ts selects Cloudinary or local WebP.
- Firestore is opt-in. See FIRESTORE.md for setup. While disabled, signed-in profiles, addresses and demo orders live in per-user sessionStorage. Reviews cannot be published. Checkout does not charge or dispatch a rider.
- Production uses npm run build and npm start. Run npm test against port 3100 or set TEST_ORIGIN. Use HTTPS outside localhost. The Next.js server needs outbound access to Google for Firebase token verification.

## Integration setup

Copy .env.example to .env.local and restart the development server after edits.

1. Register a Firebase Web app. Copy apiKey, authDomain, projectId and appId into the corresponding public variables. Enable Google, Email/Password and Phone in Authentication. Add your preview hostname to Authorized domains. Configure SMS regions and billing as needed. Test with a Firebase test number before sending real SMS.
2. For Cloudinary delivery, upload public/hero.webp and public/0.webp through public/20.webp under public IDs crave/hero and crave/0 through crave/20. Set the cloud name only after all assets exist. Leave blank for local files. Keep API secrets and service account keys out of client code.

## Proposed backend after approval

| Area | Responsibility |
| --- | --- |
| Customer | Browse catalog, save addresses, submit an order, view own history |
| Kitchen | Accept or decline paid orders, update preparation stages, edit menu and availability |
| Rider | View assigned deliveries, share position only during an active delivery, confirm handoff |
| Admin | Manage staff permissions, service zones, fees and refunds |
| Next.js server | Verify Firebase ID tokens and roles, calculate authoritative prices and taxes, check availability, create idempotent payment sessions, verify payment webhooks and sign Cloudinary uploads |
| Firestore | Store users, addresses, menu items, orders with immutable line item prices, status events and current delivery position |
| Routing provider | Geocode confirmed addresses, calculate serviceability and travel time, combine with kitchen estimates |

Order progression goes from pending payment to confirmed, preparing, ready, picked up and delivered. Handle cancellations and refunds separately. Restrict reads to authorized participants and writes to validated transitions. Expire rider coordinates after delivery. Flag stale updates and show the last update time.

Before implementation, confirm service area, currency, payment provider and whether multiple restaurants are required. No payment processing, dispatch, real GPS feed, staff dashboards or persistent order storage is active in this build.
## Catalog performance

Run npm run build, then set PORT to 3100 and run npm start. Run npm test in a second shell. Set TEST_ORIGIN to test a different production URL. The production Node server negotiates Brotli or gzip for compressible responses of at least 256 bytes. BIND_HOST defaults to 127.0.0.1.

The first six items render with the page. GET /api/menu accepts page, category and q. Search waits 300 ms and cancels stale requests. Public browse pages can use Redis for 300 seconds with catalog-versioned keys. Set REDIS_URL in .env.local to a Redis connection string, preferably rediss:// for remote services, and restart. Without Redis the API reads the bundled catalog directly. X-Menu-Cache reports HIT, MISS or BYPASS. Search strings, cart contents and account details are never cached in Redis.


## Discounts and interaction states

Each tuple in app/menu.ts contains category, dish name, original price and discount percentage. Use 0 for a full-price dish. The bag offer in app/features/cart/offer.ts is a sample extra 10% discount. It applies once to the subtotal after dish discounts. The API recalculates it in cents and checks the expected total. Adjust the offer configuration and rebuild to customize it.

Cart edits and coupon selection update immediately. Profile saves and review submissions show pending changes, keeping the draft if the request fails. Checkout waits for confirmation before clearing the cart. Skeleton and transition styles in app/routes.css respect reduced motion.
