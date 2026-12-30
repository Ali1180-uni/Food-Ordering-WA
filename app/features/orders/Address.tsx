"use client";
import dynamic from "next/dynamic";
import { useEffect, useRef, useState } from "react";
import { LocateFixed, MapPin, Search, Check } from "lucide-react";
import type { Pin } from "./data";
const PinMap = dynamic(() => import("./PinMap"), {
  ssr: false,
  loading: () => <div className="drop-map">Loading map…</div>,
});
type Place = { label: string; pin: Pin };
async function lookup(
  target: string | Pin,
  signal: AbortSignal,
): Promise<Place[]> {
  const query =
    typeof target === "string"
      ? "api/?limit=5&q=" + encodeURIComponent(target)
      : "reverse/?lat=" + target.lat + "&lon=" + target.lng;
  const response = await fetch("https://photon.komoot.io/" + query, {
    signal,
    referrerPolicy: "no-referrer",
  });
  if (!response.ok) throw Error();
  const result = await response.json();
  return result.features
    .map(
      ({
        geometry,
        properties: p,
      }: {
        geometry: { coordinates: number[] };
        properties: Record<string, string>;
      }) => {
        const [lng, lat] = geometry.coordinates;
        const label = [
          ...new Set(
            [
              p.name,
              [p.housenumber, p.street].filter(Boolean).join(" "),
              p.district,
              p.city,
              p.state,
              p.postcode,
              p.country,
            ].filter(Boolean),
          ),
        ]
          .join(", ")
          .slice(0, 240);
        return { label, pin: { lat, lng } };
      },
    )
    .filter(
      (p: Place) =>
        p.label && Number.isFinite(p.pin.lng) && Number.isFinite(p.pin.lat),
    );
}
export function Address({
  value,
  change,
  pin,
  setPin,
  block,
}: {
  value: string;
  change: (s: string) => void;
  pin?: Pin;
  setPin: (p?: Pin) => void;
  block: (b: boolean) => void;
}) {
  const [open, show] = useState(false),
    [draft, move] = useState<Pin | undefined>(),
    [query, type] = useState(""),
    [results, list] = useState<Place[]>([]),
    [note, say] = useState(""),
    [busy, wait] = useState(false),
    [label, name] = useState("");
  const request = useRef<AbortController | null>(null);
  useEffect(() => () => request.current?.abort(), []);
  function reset() {
    request.current?.abort();
    request.current = new AbortController();
    wait(false);
    list([]);
    say("");
    return request.current.signal;
  }
  async function find(target: string | Pin, accuracy?: number) {
    const signal = reset();
    if (typeof target !== "string") {
      move(target);
      name("");
    }
    wait(true);
    say("Looking up address…");
    try {
      const matches = await lookup(
        target,
        AbortSignal.any([signal, AbortSignal.timeout(9000)]),
      );
      if (signal.aborted) return;
      if (typeof target === "string") {
        list(matches);
        say(
          matches.length
            ? "Select a match below."
            : "No match. Include your city or place the pin yourself.",
        );
      } else {
        name(matches[0]?.label || "");
        say(
          (accuracy ? "GPS accuracy ±" + Math.ceil(accuracy) + " m. " : "") +
            (matches.length
              ? "Check the nearest address and adjust the pin."
              : "Enter the street address after confirming the pin."),
        );
      }
    } catch {
      if (!signal.aborted)
        say(
          "Search unavailable. Place a pin manually and type the street address.",
        );
    } finally {
      if (!signal.aborted) wait(false);
    }
  }
  function locate() {
    const signal = reset();
    if (!navigator.geolocation)
      return say("Location unavailable. Search instead.");
    wait(true);
    say("Locating…");
    navigator.geolocation.getCurrentPosition(
      ({ coords }) => {
        if (!signal.aborted)
          find(
            { lat: coords.latitude, lng: coords.longitude },
            coords.accuracy,
          );
      },
      () => {
        if (!signal.aborted) {
          wait(false);
          say("Location unavailable. Search or tap the map.");
        }
      },
      { enableHighAccuracy: true, timeout: 12000, maximumAge: 0 },
    );
  }
  function finish() {
    reset();
    show(false);
    block(false);
  }
  return (
    <div className="destination">
      {open ? (
        <>
          <div className="place-search">
            <input
              aria-label="Search by street and city"
              placeholder="Street, city or landmark"
              maxLength={180}
              value={query}
              onChange={(e) => {
                reset();
                type(e.target.value);
              }}
              onKeyDown={(e) => {
                if (e.key === "Enter") {
                  e.preventDefault();
                  if (query.trim()) find(query.trim());
                }
              }}
            />
            <button
              type="button"
              aria-label="Search map"
              disabled={!query.trim()}
              onClick={() => find(query.trim())}
            >
              <Search size={18} />
            </button>
          </div>
          <button type="button" className="use-gps" onClick={locate}>
            <LocateFixed size={18} />
            Use current location
          </button>
          <small role="status">{note}</small>
          {results.map(({ label, pin }, i) => (
            <button
              type="button"
              className="place-option"
              key={i}
              onClick={() => {
                reset();
                move(pin);
                name(label);
              }}
            >
              {label}
            </button>
          ))}
          <PinMap pin={draft} onPick={(p) => find(p)} />
          <small>Tap the entrance or drag the pin to fine-tune it.</small>
          {draft && (
            <>
              <strong>{label}</strong>
              <small>
                {draft.lat.toFixed(6)}, {draft.lng.toFixed(6)}
              </small>
            </>
          )}
          <div className="pin-actions">
            <button
              type="button"
              disabled={!draft || busy}
              onClick={() => {
                setPin(draft);
                change(label || value);
                finish();
              }}
            >
              <Check size={17} />
              Use this pin
            </button>
            <button type="button" onClick={finish}>
              Cancel
            </button>
          </div>
        </>
      ) : (
        <>
          <small>
            Optional map · OpenStreetMap receives the viewed area. Photon
            receives your searches and precise selected coordinates, including
            GPS if used.
          </small>
          <button
            type="button"
            className="pick-place"
            onClick={() => {
              move(pin);
              name(value);
              type("");
              show(true);
              block(true);
            }}
          >
            <MapPin size={19} />
            {pin ? "Agree and adjust pin" : "Agree and open map"}
          </button>
          {pin && (
            <div className="pin-actions">
              <small>
                {pin.lat.toFixed(6)}, {pin.lng.toFixed(6)}
              </small>
              <button type="button" onClick={() => setPin()}>
                Remove pin
              </button>
            </div>
          )}
          <label>
            Delivery address
            <input
              required
              maxLength={240}
              placeholder="Street, building and apartment"
              value={value}
              onChange={(e) => change(e.target.value)}
            />
          </label>
          {pin && (
            <small>
              Add apartment details here. Adjust the pin if you change streets.
            </small>
          )}
        </>
      )}
    </div>
  );
}
