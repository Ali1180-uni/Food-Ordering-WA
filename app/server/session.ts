import { getApps, initializeApp } from "firebase-admin/app";
import { getAuth } from "firebase-admin/auth";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
export const sessionKey = "crave_session";
export async function verify(token: string) {
  const app =
    getApps()[0] ??
    initializeApp({ projectId: process.env.NEXT_PUBLIC_FIREBASE_PROJECT_ID });
  return getAuth(app).verifyIdToken(token);
}
export async function requireUser(path: string) {
  const token = (await cookies()).get(sessionKey)?.value;
  const user = token ? await verify(token).catch(() => null) : null;
  if (!user) redirect("/login?next=" + encodeURIComponent(path));
  return user.uid;
}
