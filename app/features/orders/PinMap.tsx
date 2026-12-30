"use client";
import L from "leaflet";
import "leaflet/dist/leaflet.css";
import { useEffect, useRef } from "react";
import type { Pin } from "./data";
export default function PinMap({
  pin,
  onPick,
}: {
  pin?: Pin;
  onPick: (p: Pin) => void;
}) {
  const container = useRef<HTMLDivElement>(null);
  const handler = useRef(onPick);
  const instance = useRef<L.Map | null>(null);
  const marker = useRef<L.Marker | null>(null);
  useEffect(() => {
    handler.current = onPick;
  }, [onPick]);
  useEffect(() => {
    const map = L.map(container.current!, {
      scrollWheelZoom: false,
      worldCopyJump: true,
      doubleClickZoom: false,
    }).setView([22, 10], 2);
    instance.current = map;
    map.attributionControl.setPrefix(false);
    L.tileLayer("https://tile.openstreetmap.org/{z}/{x}/{y}.png", {
      maxZoom: 19,
      attribution:
        '&copy; <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener">OpenStreetMap contributors</a>',
    }).addTo(map);
    const choose = (point: L.LatLng) => {
      const { lat, lng } = point.wrap();
      handler.current({ lat, lng });
    };
    map.on("click", (e) => choose(e.latlng));
    const dot = L.marker([0, 0], {
      title: "Delivery entrance",
      draggable: true,
      icon: L.divIcon({
        className: "drop-icon",
        iconSize: [30, 30],
        iconAnchor: [15, 30],
        html: "<i></i>",
      }),
    });
    dot.on("dragend", () => choose(dot.getLatLng()));
    marker.current = dot;
    const observer = new ResizeObserver(() => map.invalidateSize());
    observer.observe(container.current!);
    return () => {
      observer.disconnect();
      map.remove();
    };
  }, []);
  useEffect(() => {
    const map = instance.current!,
      dot = marker.current!;
    if (!pin) {
      dot.remove();
      return;
    }
    dot.setLatLng(pin).addTo(map);
    map.setView(pin, Math.max(17, map.getZoom()), { animate: false });
  }, [pin]);
  return (
    <div
      ref={container}
      className="drop-map"
      aria-label="Delivery location map"
    />
  );
}
