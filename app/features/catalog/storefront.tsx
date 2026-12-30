"use client";
import { useRef, useEffect, useState } from "react";
import {
  Star,
  SearchX,
  WifiOff,
  BadgePercent,
  ArrowLeft,
  ArrowRight,
  Search,
  Bike,
  X,
} from "lucide-react";
import { MenuSkeleton } from "../../components/Loading";
import { scroller } from "react-scroll";
import { asset } from "../../asset";
import { restaurant, money } from "../../restaurant";
import { Reviews } from "../../customer";
import { useIdentity } from "../auth/session";
import { useCart } from "../cart/basket";
import type { list, categories } from "../../catalog";
type Result = ReturnType<typeof list>;
export default function Storefront({
  initial,
  groups,
  enabled,
  menuOnly = false,
}: {
  initial: Result;
  groups: typeof categories;
  enabled: boolean;
  menuOnly?: boolean;
}) {
  const { known, count, active, controls, total } = useCart();
  const { user } = useIdentity();
  const [review, setReview] = useState(-1);
  const [query, search] = useState(""),
    [filter, setFilter] = useState("");
  const dialog = useRef<HTMLDialogElement>(null),
    row = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const raw = new URLSearchParams(location.search).get("review");
    if (raw && known[Number(raw)]) {
      setReview(Number(raw));
      dialog.current?.showModal();
      history.replaceState(history.state, "", location.pathname);
    }
  }, [known]);
  const [result, setResult] = useState(initial);
  const [category, setCategory] = useState("");
  const [page, setPage] = useState(1);
  const [loading, setLoading] = useState(false);
  const [failed, setFailed] = useState(false);
  const [retry, setRetry] = useState(0);
  useEffect(() => {
    if (query === filter) return;
    const timer = setTimeout(() => {
      setFilter(query);
      setCategory("");
      setPage(1);
    }, 300);
    return () => clearTimeout(timer);
  }, [query, filter]);
  useEffect(() => {
    setFailed(false);
    if (!filter && !category && page === 1) {
      setResult(initial);
      setLoading(false);
      return;
    }
    const controller = new AbortController();
    setLoading(true);
    const params = new URLSearchParams({
      q: filter,
      category,
      page: String(page),
    });
    fetch("/api/menu?" + params, { signal: controller.signal })
      .then((res) => {
        if (!res.ok) throw Error();
        return res.json();
      })
      .then((data: Result) => {
        if (controller.signal.aborted) return;
        setResult(data);
      })
      .catch(() => {
        if (!controller.signal.aborted) setFailed(true);
      })
      .finally(() => {
        if (!controller.signal.aborted) setLoading(false);
      });
    return () => controller.abort();
  }, [filter, category, page, initial, retry]);
  function browse(q = "", type = "", n = 1) {
    search(q);
    setFilter(q);
    setCategory(type);
    setPage(n);
    scroller.scrollTo("dishes", {
      smooth: !window.matchMedia("(prefers-reduced-motion: reduce)").matches,
      duration: 360,
      offset: -110,
    });
  }

  return (
    <>
      <main>
        {!menuOnly ? (
          <section
            className="hero"
            style={
              { "--photo": "url(" + asset("hero") + ")" } as React.CSSProperties
            }
          >
            <div className="wrap">
              <strong>
                <Bike size={21} /> Delivery in {restaurant.delivery}
              </strong>
              <h1>
                Fresh food,
                <br />
                <em>fast delivery.</em>
              </h1>
              <p>{restaurant.tagline}</p>
              <form
                className="search"
                onSubmit={(e) => {
                  e.preventDefault();
                  browse(query);
                }}
              >
                <Search size={22} />
                <input
                  type="search"
                  maxLength={80}
                  aria-label="Search dishes"
                  placeholder="What are you craving?"
                  value={query}
                  onChange={(e) => search(e.target.value)}
                />
                <button className="primary">
                  Search <ArrowRight size={18} />
                </button>
              </form>
            </div>
            <svg
              className="wave"
              viewBox="0 0 1440 90"
              preserveAspectRatio="none"
              aria-hidden
            >
              <path fill="white" d="M0 42 Q300 104 720 45 T1440 35 V90 H0Z" />
            </svg>
          </section>
        ) : (
          <div className="wrap menu-search">
            <h1>Our menu</h1>
            <form
              className="search"
              onSubmit={(e) => {
                e.preventDefault();
                browse(query);
              }}
            >
              <Search />
              <input
                aria-label="Search dishes"
                type="search"
                maxLength={80}
                placeholder="Search the menu"
                value={query}
                onChange={(e) => search(e.target.value)}
              />
              <button className="primary">Search</button>
            </form>
          </div>
        )}{" "}
        <section id="menu" className="wrap">
          <div className="title">
            <h2>Explore categories</h2>
            {[-1, 1].map((d) => (
              <button
                key={d}
                aria-label={d === 1 ? "Next categories" : "Previous categories"}
                onClick={() => row.current?.scrollBy({ left: d * 340 })}
              >
                {d === 1 ? <ArrowRight /> : <ArrowLeft />}
              </button>
            ))}
          </div>
          <div className="categories" ref={row}>
            {groups.map(({ name: type, id: i }) => (
              <button
                key={type}
                aria-pressed={category === type}
                onClick={() => {
                  search("");
                  browse("", type);
                }}
              >
                <img
                  loading="lazy"
                  decoding="async"
                  alt=""
                  src={asset(String(i))}
                />
                {type}
              </button>
            ))}
          </div>
          <div id="dishes" className="title">
            <h2>
              {category ||
                (filter ? "Results for “" + filter + "”" : "Popular dishes")}
            </h2>
            {(filter || category) && (
              <button
                onClick={() => {
                  search("");
                  browse();
                }}
              >
                View all
              </button>
            )}
          </div>

          <div aria-live="polite">
            {failed ? (
              <div className="empty no-results">
                <WifiOff />
                <h3>We couldn’t load the menu</h3>
                <p>Check your connection and try again.</p>
                <button
                  className="primary"
                  onClick={() => setRetry((v) => v + 1)}
                >
                  Retry
                </button>
              </div>
            ) : loading ? (
              <MenuSkeleton count={result.items.length || 6} />
            ) : !result.total ? (
              <div className="empty no-results">
                <SearchX />
                <h3>No matching dishes</h3>
                <p>Try a different name or browse all categories.</p>
                <button className="primary" onClick={() => browse()}>
                  Show all dishes
                </button>
              </div>
            ) : null}
          </div>
          {!failed && !loading && (
            <>
              <div className="grid">
                {result.items.map(({ id: i, name, price, type }) => (
                  <article key={i}>
                    {known[i].discount > 0 && (
                      <span className="deal">
                        <BadgePercent size={17} aria-hidden />
                        <b>{known[i].discount}%</b>
                        <small>OFF</small>
                      </span>
                    )}
                    <img
                      loading="lazy"
                      decoding="async"
                      src={asset(String(i))}
                      width={360}
                      height={190}
                      alt={name}
                    />
                    <small className="dish-type">{type}</small>
                    <h3>{name}</h3>
                    <button
                      className="reviewlink"
                      onClick={() => {
                        setReview(i);
                        dialog.current?.showModal();
                      }}
                    >
                      <Star size={16} fill="#ffbc37" color="#ffbc37" />
                      Reviews
                    </button>
                    <div className="title">
                      <b>
                        {money(price)}{" "}
                        {known[i].discount > 0 && (
                          <s>{money(known[i].original)}</s>
                        )}
                      </b>
                      {controls(i)}
                    </div>
                  </article>
                ))}
              </div>
              {result.pages > 1 && (
                <div className="pages flex items-center justify-center gap-4 py-8">
                  <button
                    className="outline"
                    aria-label="Previous page"
                    disabled={page === 1}
                    onClick={() => browse(filter, category, page - 1)}
                  >
                    <ArrowLeft />
                  </button>
                  <span aria-live="polite">
                    {page} / {result.pages} · {result.total} dishes
                  </span>
                  <button
                    className="outline"
                    aria-label="Next page"
                    disabled={page >= result.pages}
                    onClick={() => browse(filter, category, page + 1)}
                  >
                    <ArrowRight />
                  </button>
                </div>
              )}
            </>
          )}
        </section>
      </main>
      <footer>
        {restaurant.name}{" "}
        <button onClick={() => location.assign("/tracking")}>
          Track order <ArrowRight />
        </button>
      </footer>
      {active >= 0 && (
        <aside
          aria-label="Quick cart"
          className="quick fixed bottom-5 left-1/2 z-10 flex -translate-x-1/2 items-center gap-3 rounded-3xl bg-white p-3 shadow-2xl"
        >
          <button
            className="summary"
            aria-label="View bag"
            onClick={() => location.assign("/bag")}
          >
            <img
              className="hidden sm:block size-12 object-contain"
              alt=""
              src={asset(String(active))}
            />
            <span className="min-w-0 text-left">
              <span className="block truncate">{known[active].name}</span>
              <small aria-live="polite">
                {count} {count === 1 ? "item" : "items"} · {money(total)}
              </small>
            </span>
          </button>
          {controls(active)}
          <button className="primary" onClick={() => location.assign("/buy")}>
            Buy <ArrowRight size={17} />
          </button>
        </aside>
      )}

      <dialog
        onClose={() => setReview(-1)}
        ref={dialog}
        aria-label="Dish reviews"
      >
        <button
          className="close"
          aria-label="Close"
          onClick={() => dialog.current?.close()}
        >
          <X />
        </button>
        {known[review] && (
          <Reviews
            key={review}
            id={review}
            name={known[review].name}
            enabled={enabled}
            signed={!!user}
            login={() =>
              location.assign(
                "/login?next=" + encodeURIComponent("/menu?review=" + review),
              )
            }
          />
        )}
      </dialog>
    </>
  );
}
