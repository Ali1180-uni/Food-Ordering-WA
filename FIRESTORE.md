# Restaurant data

## Connect the server

1. Select we-chat-2cea4 in Firebase Console. Use the existing default Firestore database. Leave Banners, Brand, Categories, Orders, Products, Users and other existing collections untouched. No manual collection setup is needed.
2. Leave direct Firestore access denied. The browser calls Next.js. The server checks Firebase ID tokens, chooses the restaurant and customer path, and uses the Admin SDK. Server access is governed by IAM. Do not grant public Firestore access. If other applications share the project, check for overlapping allow rules before launch.
3. For local development install the Google Cloud CLI and run gcloud auth application-default login with an account authorized for this database. Alternatively set GOOGLE_APPLICATION_CREDENTIALS to an absolute path outside the repository for an authorized service account file. Never send that file in chat or expose it through NEXT_PUBLIC variables. Use a dedicated attached identity with Cloud Datastore User access on deployed infrastructure.
4. In .env.local set FIRESTORE_ENABLED=true and RESTAURANT_ID=crave. Keep the Firebase web configuration. Restart npm run dev or rebuild with npm run build and restart npm start. The flag is read during the production build and at runtime.
5. Sign in, open Profile and save a name and default address. Refresh, submit a demo order with a recommendation and open Profile to check history. Post and edit a dish review. Confirm one record per user and dish. Test a second user to verify profile isolation.

## Document schema

All paths are under restaurants/{restaurantId}. Times are server-generated Unix milliseconds. Profiles, orders and reviews are created on first use. Parent documents are not required for subcollections.

| Relative path | Fields | Access through API |
| --- | --- | --- |
| users/{encodedUid} | created, name, address, updated | Owner only |
| users/{encodedUid}/orders/{autoId} | updated, status, currency, address, total, items | Owner can create a demo and read the last 20 |
| dishes/{dishId}/reviews/{encodedUid} | stars, comment, updated | Signed-in author can replace their own review. Public reads return latest 50 without identifiers |

Orders snapshot id, name, quantity, discount percent, originalCents and unitCents per item. Total is integer cents. No client-supplied prices are trusted. Current discounts and menu data live in app/catalog.ts and app/menu.ts. IDs are array positions. Append items only and keep existing positions stable to preserve review associations. Use distinct project IDs for independent clients who need separate login directories.

The Firebase Auth project owns login credentials. The app stores no passwords or OTPs. A signed-in review is not a verified purchase. Guests can build a bag. Checkout requires authentication. When Firestore is off, only browser session storage is used for demo orders and profile details. Billing, payment settlement, actual dispatch and review moderation are outside the demo.

