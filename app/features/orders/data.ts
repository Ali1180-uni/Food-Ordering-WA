"use client";
import { useState, useEffect } from "react";
import { customer } from "../../customer";
import { useIdentity } from "../auth/session";
export type Pin = { lat: number; lng: number };
export type Order = {
  status?: string;
  statusAt?: number;
  pin?: Pin;
  updated: number;
  total: number;
  address: string;
  items: { name: string; quantity: number }[];
};
type Data = {
  profile: { pin?: Pin; address?: string; name?: string };
  orders: Order[];
};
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
    const timer =
      enabled && section === "tracking"
        ? setInterval(() => {
            if (!document.hidden) load();
          }, 30000)
        : undefined;
    return () => {
      clearInterval(timer);
      live = false;
    };
  }, [user, enabled, key, section]);
  function remember(next: Data) {
    sessionStorage.setItem(key, JSON.stringify(next));
    set(next);
  }
  return { user, data, status, remember };
}
