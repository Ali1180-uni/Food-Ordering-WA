"use client";
import { useEffect, useState } from "react";
import { Skeleton } from "./components/Loading";
import { auth } from "./auth";
import { useIdentity } from "./features/auth/session";
import { Star } from "lucide-react";

export async function customer(action: string, fields: object = {}) {
  const token = await auth?.currentUser?.getIdToken();
  if (!token) throw Error("Please sign in again.");
  const res = await fetch("/api/customer", {
    method: "POST",
    headers: {
      Authorization: "Bearer " + token,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({ action, ...fields }),
  });
  const data = await res.json();
  if (!res.ok) throw Error(data.error);
  return data;
}
type Review = { key?: string; stars: number; comment: string; updated: number };
export function Reviews({
  id,
  name,
  enabled,
  signed,
  login,
}: {
  id: number;
  name: string;
  enabled: boolean;
  signed: boolean;
  login: () => void;
}) {
  const { moderator } = useIdentity();
  const [pending, preview] = useState<Review | null>(null),
    [loading, setLoading] = useState(enabled);
  const [rows, setRows] = useState<Review[]>([]),
    [stars, rate] = useState(0),
    [comment, write] = useState(""),
    [status, say] = useState(""),
    [busy, setBusy] = useState(false),
    [version, reload] = useState(0);
  useEffect(() => {
    if (!enabled) return;
    const ctrl = new AbortController();
    const list = moderator
      ? customer("moderate", { id })
      : fetch("/api/customer?dish=" + id, { signal: ctrl.signal }).then((r) => {
          if (!r.ok) throw Error();
          return r.json();
        });
    list
      .then((data) => {
        if (!ctrl.signal.aborted) {
          setRows(data);
          preview(null);
        }
      })
      .catch(() => {
        if (!ctrl.signal.aborted) say("Could not load reviews.");
      })
      .finally(() => {
        if (!ctrl.signal.aborted) setLoading(false);
      });
    return () => ctrl.abort();
  }, [id, enabled, version, moderator]);
  return (
    <>
      <h2>{name}</h2>
      <b>
        {rows.length
          ? (rows.reduce((v, r) => v + r.stars, 0) / rows.length).toFixed(1) +
            " / 5 · " +
            rows.length +
            " recent reviews"
          : "Dish reviews"}
      </b>
      {!enabled && <p>Preview only. Publishing reviews requires Firestore.</p>}
      <form
        onSubmit={async (e) => {
          e.preventDefault();
          if (!signed) return login();
          setBusy(true);
          say("");
          preview({ stars, comment, updated: Date.now() });
          try {
            await customer("review", { id, stars, comment });
            say("Review saved");
            write("");
            rate(0);
            reload((v) => v + 1);
          } catch {
            preview(null);
            say("Unable to save your review. Please retry.");
          } finally {
            setBusy(false);
          }
        }}
      >
        <div className="stars">
          {[1, 2, 3, 4, 5].map((n) => (
            <button
              type="button"
              key={n}
              disabled={busy}
              aria-label={n + " stars"}
              aria-pressed={stars === n}
              onClick={() => rate(n)}
            >
              <Star fill={stars >= n ? "currentColor" : "none"} />
            </button>
          ))}
        </div>
        <textarea
          disabled={busy}
          aria-label="Your review"
          placeholder="How was your dish?"
          required
          maxLength={500}
          value={comment}
          onChange={(e) => write(e.target.value)}
        />
        {signed ? (
          <button
            disabled={!enabled || busy || !stars || !comment.trim()}
            className="primary"
          >
            Save public review
          </button>
        ) : (
          <button type="button" className="primary" onClick={login}>
            Sign in to review
          </button>
        )}
        <small>
          One public review per dish. Saving again replaces your review.
        </small>
      </form>
      <p role="status">{status}</p>
      {loading && <Skeleton label="Loading reviews" rows={2} />}
      {pending && (
        <p className="saved-preview">
          <b>
            {"★".repeat(pending.stars)} · {busy ? "Posting…" : "Your review"}
          </b>
          {pending.comment}
        </p>
      )}
      {enabled && !pending && !loading && !rows.length && !status && (
        <p>No reviews yet. Be the first to rate this dish.</p>
      )}
      {rows.map((r, i) => (
        <p key={i}>
          <b>{"★".repeat(r.stars)}</b> ·{" "}
          {new Date(r.updated).toLocaleDateString()}
          <br />
          {r.comment}
          {moderator && r.key && (
            <button
              type="button"
              disabled={busy}
              onClick={async () => {
                if (!window.confirm("Permanently remove this review?")) return;
                setBusy(true);
                try {
                  await customer("removeReview", { id, key: r.key });
                  reload((v) => v + 1);
                  say("Review removed.");
                } catch {
                  say("Removal failed. Please retry.");
                } finally {
                  setBusy(false);
                }
              }}
            >
              Remove review
            </button>
          )}
        </p>
      ))}
    </>
  );
}
