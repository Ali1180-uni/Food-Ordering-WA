"use client";
import { useEffect, useState } from "react";
import { createPortal } from "react-dom";
import { Bell } from "lucide-react";
import { customer } from "../customer";
export default function Alerts({
  uid,
  enabled,
}: {
  uid: string;
  enabled: boolean;
}) {
  const [rows, set] = useState<{ message: string; updated: number }[]>([]),
    [open, show] = useState(false),
    [seen, mark] = useState(0),
    [toast, tell] = useState(""),
    [failed, fail] = useState(false);
  const key = "crave:seen:" + uid;
  useEffect(() => {
    let active = true,
      last = Number(localStorage.getItem(key) || 0);
    mark(last);
    async function refresh() {
      if (document.hidden) return;
      try {
        const list = enabled
          ? await customer("alerts")
          : (
              JSON.parse(sessionStorage.getItem("crave:demo:" + uid) || "null")
                ?.orders || []
            )
              .slice(0, 5)
              .map(({ updated }: { updated: number }) => ({
                updated,
                message: "Demo order received",
              }));
        if (!active) return;
        set(list);
        fail(false);
        if (list[0]?.updated > last) {
          last = list[0].updated;
          tell(list[0].message);
        }
      } catch {
        if (active) fail(true);
      }
    }
    refresh();
    const timer = setInterval(refresh, 60000);
    return () => {
      active = false;
      clearInterval(timer);
    };
  }, [uid, enabled, key]);
  useEffect(() => {
    const t = setTimeout(() => tell(""), 5000);
    return () => clearTimeout(t);
  }, [toast]);
  return (
    <div className="alerts">
      <button
        onClick={() => {
          show(!open);
          if (rows.length) {
            mark(rows[0].updated);
            localStorage.setItem(key, String(rows[0].updated));
          }
        }}
      >
        <Bell size={18} />
        Notifications {rows.filter((r) => r.updated > seen).length || ""}
      </button>
      {open && (
        <div>
          {failed
            ? "Updates unavailable"
            : rows.length
              ? rows.map((r, i) => (
                  <a href="/orders" key={i}>
                    {r.message} · {new Date(r.updated).toLocaleTimeString()}
                  </a>
                ))
              : "No updates yet"}
        </div>
      )}
      {toast &&
        createPortal(
          <a
            className="notice"
            role="status"
            href="/orders"
            onClick={() =>
              localStorage.setItem(key, String(rows[0]?.updated || 0))
            }
          >
            <Bell size={18} />
            {toast}
          </a>,
          document.body,
        )}
    </div>
  );
}
