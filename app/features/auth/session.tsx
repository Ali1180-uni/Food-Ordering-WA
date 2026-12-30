"use client";
import { Skeleton } from "../../components/Loading";
import { auth } from "../../auth";
import { useEffect, useState, createContext, useContext } from "react";
import type { User } from "firebase/auth";
import { usePathname } from "next/navigation";
type Identity = {
  admin?: boolean;
  moderator?: boolean;
  user: User | null;
  ready: boolean;
  error: string;
};
const Context = createContext<Identity>({
  user: null,
  ready: false,
  error: "",
});
export const useIdentity = () => useContext(Context);
export async function syncCookie(user: User | null) {
  const token = await user?.getIdToken();
  const res = await fetch("/api/session", {
    method: "POST",
    headers: {
      "x-crave-session": "1",
      ...(token ? { authorization: "Bearer " + token } : {}),
    },
  });
  if (!res.ok) throw Error("Session verification failed.");
  const info = await res.json();
  return { moderator: info.moderator === true, admin: info.admin === true };
}
export function IdentityProvider({ children }: { children: React.ReactNode }) {
  const [identity, set] = useState<Identity>({
    user: null,
    ready: false,
    error: "",
  });
  useEffect(() => {
    if (!auth) {
      set({ user: null, ready: true, error: "Firebase settings are missing." });
      return;
    }
    let live = true,
      queue = Promise.resolve();
    const stop = auth.onIdTokenChanged((user) => {
      queue = queue.then(async () => {
        if (!live) return;
        try {
          const roles = await syncCookie(user);
          if (live) set({ user, ...roles, ready: true, error: "" });
        } catch {
          if (live)
            set({
              user: null,
              ready: true,
              error:
                "Could not verify your session. Check your connection and retry.",
            });
        }
      });
    });
    const refresh = setInterval(() => {
      auth?.currentUser?.getIdToken().catch(() => {});
    }, 240000);
    return () => {
      live = false;
      stop();
      clearInterval(refresh);
    };
  }, []);
  return <Context.Provider value={identity}>{children}</Context.Provider>;
}
export function PrivateView({
  uid,
  children,
}: {
  uid: string;
  children: React.ReactNode;
}) {
  const { user, ready } = useIdentity();
  const path = usePathname();
  useEffect(() => {
    if (ready && user?.uid !== uid)
      window.location.replace(
        "/login?next=" + encodeURIComponent(path + window.location.search),
      );
  }, [user, ready, uid, path]);
  return ready && user?.uid === uid ? (
    <>{children}</>
  ) : (
    <div className="route-wrap narrow">
      <Skeleton label="Checking your session" rows={5} />
    </div>
  );
}
