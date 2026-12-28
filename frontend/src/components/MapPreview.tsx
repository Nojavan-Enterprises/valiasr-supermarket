"use client";

import { useEffect, useRef } from "react";

const TILE_URL =
  process.env.NEXT_PUBLIC_MAP_TILE_URL || "https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png";

export function MapPreview({ lat, lng, height = 165 }: { lat: number; lng: number; height?: number }) {
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    let disposed = false;
    let map: import("leaflet").Map | null = null;
    if (!ref.current) return;

    (async () => {
      const L = (await import("leaflet")).default;
      if (disposed || !ref.current) return;

      map = L.map(ref.current, {
        center: [lat, lng],
        zoom: 16,
        zoomControl: false,
        attributionControl: true,
        scrollWheelZoom: false,
        dragging: true,
      });

      L.tileLayer(TILE_URL, {
        maxZoom: 19,
        attribution: "&copy; OSM",
      }).addTo(map);

      const icon = L.divIcon({
        className: "val-map-pin-wrap",
        html: `<div class="val-map-pin"><span></span></div>`,
        iconSize: [34, 42],
        iconAnchor: [17, 40],
      });

      L.marker([lat, lng], { icon }).addTo(map);
      window.setTimeout(() => map?.invalidateSize(), 100);
    })();

    return () => {
      disposed = true;
      map?.remove();
    };
  }, [lat, lng]);

  return <div ref={ref} className="map-preview-canvas" style={{ height }} />;
}
