import { verify } from "./firebase";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
export const sessionKey = "crave_session";
export async function requireUser(path: string) {
  const token = (await cookies()).get(sessionKey)?.value;
  const user = token ? await verify(token).catch(() => null) : null;
  if (!user) redirect("/login?next=" + encodeURIComponent(path));
  return user.uid;
}
