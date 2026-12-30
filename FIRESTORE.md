# Crave on Cloud Firestore

Use the existing (default) database in we-chat-2cea4. No new database, Firebase Functions, billing change or service account key is needed for local development.

## Connect from Windows

1. In Firebase Console open Firestore > Rules. Check every match covering restaurants/crave and descendants, including wildcards. Keep direct client reads and writes denied. See firestore.rules for the server-only match. A matching allow anywhere overrides a denial. Preserve existing rules for other apps. Never replace a shared ruleset with this file. Test unauthenticated and authenticated reads and writes in Rules Playground before enabling real data. Admin SDK uses IAM and bypasses these rules.
2. Install [Google Cloud CLI](https://docs.cloud.google.com/sdk/docs/install-sdk#windows) and open a fresh PowerShell. Use an account with existing Firestore access. Cloud Datastore User (roles/datastore.user) permits data reads and writes across the database. The path prefix provides application separation only. Use a dedicated identity with limited permissions for deployment.
3. Run each line separately. Complete sign-in in Google's browser window. Keep all credentials outside the repository. Do not share tokens.

```powershell
Set-Location 'D:\Web\Food Ordering App'
gcloud.cmd auth application-default login
npm.cmd run firestore:check
```

4. Confirm read access for we-chat-2cea4 (default) restaurants/crave. If credentials are missing, check that the server runs under the same Windows user and no stale GOOGLE_APPLICATION_CREDENTIALS overrides local login. For permission denied check IAM. For quota project errors use gcloud.cmd auth application-default set-quota-project we-chat-2cea4 with serviceusage.services.use permission.
5. Run npm.cmd run firestore:enable. This creates, reads and deletes a unique connectionChecks document, then sets FIRESTORE_ENABLED=true in .env.local. If cleanup fails inspect that collection before retrying.
6. Restart npm.cmd run dev or rebuild and restart production. Sign out and back in. Save a name, save a delivery address, submit a test order and post a review. Refresh and inspect the paths below. Session-only demo data is not imported. Checkout does not take payment or dispatch couriers.
7. To disable, set FIRESTORE_ENABLED=false and restart. To remove local Google credentials run gcloud.cmd auth application-default revoke (affects other tools using the same ADC).

## Data under restaurants/crave

- users/{encodedUid} holds the profile. Firebase Auth owns login details.
- users/{encodedUid}/addresses/default holds one saved address.
- users/{encodedUid}/orders/{requestId} holds the order snapshot and server-calculated total.
- dishes/{dishId}/reviews/{encodedUid} holds one editable public review per dish per user.

## Controls

Use HTTPS and set APP_ORIGIN to the exact external origin without trailing slash. Use an attached service identity in production. Keep Redis and Admin credentials server-only. Firebase web configuration is public. Firebase Auth handles password hashing. Sessions expire with the verified ID token. Use REVIEW_MODERATOR_UIDS for comma-separated Firebase UIDs allowed to moderate reviews. Leave empty by default. Any qualifying signed-in account from this shared project can become a customer.

Request limits are per Node process. The supplied server uses the socket peer. Proxies can share a bucket. Use a trusted edge limiter for multiple replicas. Firestore quotas apply across apps. See [quotas](https://firebase.google.com/docs/firestore/quotas) and [SMS constraints](https://firebase.google.com/docs/auth/limits). Use fictional phone numbers for Spark testing.

Run npm.cmd run test:backend to exercise policies and local emulated data flows. This does not validate live IAM, deployed rules or real sign-in.
