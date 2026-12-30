"use client";
import L from "leaflet";
import "leaflet/dist/leaflet.css";
import { useRef, useEffect } from "react";
import type { Pin } from "./data";
import { createRoot } from "react-dom/client";
import { Bike, MapPin } from "lucide-react";
export default function RouteMap({
  pin,
  progress,
  tiles,
}: {
  pin?: Pin;
  progress: number;
  tiles: boolean;
}) {
  const box = useRef<HTMLDivElement>(null),
    rider = useRef<L.Marker | null>(null),
    line = useRef<L.Polyline | null>(null);
  const lat = pin?.lat ?? 0,
    lng = pin?.lng ?? 0;
  function point(t: number): L.LatLngTuple {
    const x = t * 4,
      i = Math.min(3, Math.floor(x)),
      a = x - i;
    const points = [
      [0.014, -0.022],
      [0.014, -0.012],
      [0.007, -0.012],
      [0.007, 0],
      [0, 0],
    ];
    const part = (j: number) => points[i][j] * (1 - a) + points[i + 1][j] * a;
    return [lat + part(0), lng + part(1)];
  }
  useEffect(() => {
    const map = L.map(box.current!, {
      scrollWheelZoom: false,
      zoomSnap: 0.1,
      attributionControl: tiles,
      dragging: tiles,
      zoomControl: tiles,
      touchZoom: tiles,
      doubleClickZoom: tiles,
    });
    if (tiles) {
      map.attributionControl.setPrefix(false);
      L.tileLayer("https://tile.openstreetmap.org/{z}/{x}/{y}.png", {
        maxZoom: 19,
        attribution:
          '© <a href="https://www.openstreetmap.org/copyright">OpenStreetMap contributors</a>',
      }).addTo(map);
    }
    const route = [0, 0.25, 0.5, 0.75, 1].map(point);
    const bounds = L.latLngBounds(route);
    const fit = () => {
      map.invalidateSize();
      map.fitBounds(bounds, { padding: [40, 45], animate: false });
    };
    fit();
    const resize = new ResizeObserver(fit);
    resize.observe(box.current!);
    L.polyline(route, { color: "white", weight: 10 }).addTo(map);
    L.polyline(route, { color: "#eb501e", weight: 5, dashArray: "7 9" }).addTo(
      map,
    );
    line.current = L.polyline([], { color: "#eb501e", weight: 5 }).addTo(map);
    const roots: ReturnType<typeof createRoot>[] = [];
    function icon(end: boolean) {
      const el = document.createElement("div"),
        root = createRoot(el);
      roots.push(root);
      root.render(end ? <MapPin size={21} /> : <Bike size={22} />);
      return L.divIcon({
        html: el,
        className: end ? "route-end" : "route-bike",
        iconSize: [38, 38],
        iconAnchor: end ? [19, 38] : [19, 19],
      });
    }
    L.marker(point(1), { icon: icon(true), title: "Delivery pin" }).addTo(map);
    rider.current = L.marker(point(0), {
      icon: icon(false),
      title: "Simulated rider",
    }).addTo(map);
    return () => {
      resize.disconnect();
      map.remove();
      queueMicrotask(() => roots.forEach((r) => r.unmount()));
    };
  }, [lat, lng, tiles]);
  useEffect(() => {
    rider.current?.setLatLng(point(progress));
    line.current?.setLatLngs([
      ...[0, 0.25, 0.5, 0.75].filter((t) => t < progress).map(point),
      point(progress),
    ]);
  }, [progress, lat, lng, tiles]);
  return (
    <div className="ride-map" ref={box} aria-label="Simulated delivery route" />
  );
}
