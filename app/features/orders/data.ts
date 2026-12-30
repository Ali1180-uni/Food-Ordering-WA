"use client";
import { useState, useEffect } from "react";
import { customer } from "../../customer";
import { useIdentity } from "../auth/session";
export type Order = {
  updated: number;
  total: number;
  address: string;
  items: { name: string; quantity: number }[];
};
type Data = { profile: { address?: string; name?: string }; orders: Order[] };
export function useDetails(enabled: boolean, section = "checkout") {
  const { user } = useIdentity();
  const [data, set] = useState<Data>({ profile: {}, orders: [] });
  const [status, say] = useState("Loading…");
  const key = "crave:demo:" + user?.uid;
  useEffect(() => {
    if (!user) return;
    let live = true;
    async function load() {
      try {
        const value = enabled
          ? await customer("profile", { section })
          : JSON.parse(sessionStorage.getItem(key) || "null");
        if (live) {
          if (value) set(value);
          say("");
        }
      } catch {
        if (live) say("Account details unavailable. Please refresh to retry.");
      }
    }
    load();
    return () => {
      live = false;
    };
  }, [user, enabled, key, section]);
  function remember(next: Data) {
    sessionStorage.setItem(key, JSON.stringify(next));
    set(next);
  }
  return { user, data, status, remember };
}
