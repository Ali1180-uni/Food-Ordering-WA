import { getApps, initializeApp } from "firebase-admin/app";
import { getAuth, type DecodedIdToken } from "firebase-admin/auth";
import { getFirestore } from "firebase-admin/firestore";
function admin() {
  const projectId = process.env.NEXT_PUBLIC_FIREBASE_PROJECT_ID;
  if (!projectId) throw Error("Missing Firebase project");
  return getApps()[0] ?? initializeApp({ projectId });
}
export async function verify(token: string) {
  const identity = await getAuth(admin()).verifyIdToken(token);
  if (
    identity.firebase.sign_in_provider === "anonymous" ||
    !identity.uid ||
    identity.uid === "." ||
    identity.uid === ".." ||
    /^__.*__$/.test(identity.uid)
  )
    throw Error("Invalid customer");
  if (
    process.env.FIRESTORE_ENABLED === "true" &&
    (
      await restaurantRoot()
        .collection("users")
        .doc(encodeURIComponent(identity.uid))
        .get()
    ).get("blocked") === true
  )
    throw Error("Account blocked");
  return identity;
}
export function restaurantRoot() {
  const id = process.env.RESTAURANT_ID || "crave";
  if (!/^[a-z0-9-]{1,64}$/.test(id)) throw Error("Invalid restaurant ID");
  return getFirestore(admin()).collection("restaurants").doc(id);
}
export async function ensureProfile(identity: DecodedIdToken) {
  const user = restaurantRoot()
    .collection("users")
    .doc(encodeURIComponent(identity.uid));
  const snapshot = await user.get();
  if (snapshot.exists) return;
  const now = Date.now();
  try {
    await user.create({
      uid: identity.uid,
      name: typeof identity.name === "string" ? identity.name.slice(0, 60) : "",
      created: now,
      updated: now,
    });
  } catch (e) {
    if ((e as { code?: number }).code !== 6) throw e;
  }
}
