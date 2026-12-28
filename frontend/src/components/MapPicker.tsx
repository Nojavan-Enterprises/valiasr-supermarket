"use client";

import { useEffect, useRef, useState } from "react";
import { pickText } from "@/lib/i18n";
import { useTiffany } from "@/context/TiffanyContext";
import { Icon } from "./Icon";

interface MapPickerProps {
  lat?: number | null;
  lng?: number | null;
  onChange: (coords: { lat: number | null; lng: number | null }) => void;
  onAddressSuggest?: (addr: { line?: string; city?: string }) => void;
}

const PRESETS = [
  { id: "tehran", label: "تهران · ولیعصر", lat: 35.7325, lng: 51.4105 },
  { id: "tabriz", label: "تبریز · ولیعصر", lat: 38.0667, lng: 46.3600 },
];

const TILE_URL =
  process.env.NEXT_PUBLIC_MAP_TILE_URL || "https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png";

export function MapPicker({ lat, lng, onChange, onAddressSuggest }: MapPickerProps) {
  const { lang, toast } = useTiffany();
  const containerRef = useRef<HTMLDivElement>(null);
  const mapRef = useRef<import("leaflet").Map | null>(null);
  const markerRef = useRef<import("leaflet").Marker | null>(null);
  const leafletRef = useRef<typeof import("leaflet") | null>(null);

  const [locating, setLocating] = useState(false);
  const [suggestedAddr, setSuggestedAddr] = useState<string>("");
  const [suggestedCity, setSuggestedCity] = useState<string>("");
  const [loadingAddr, setLoadingAddr] = useState(false);

  const hasPin = typeof lat === "number" && typeof lng === "number";

  const makePinIcon = (L: typeof import("leaflet")) =>
    L.divIcon({
      className: "val-map-pin-wrap",
      html: `<div class="val-map-pin"><span></span></div>`,
      iconSize: [34, 42],
      iconAnchor: [17, 40],
    });

  const reverseLookup = async (newLat: number, newLng: number) => {
    setLoadingAddr(true);
    try {
      const res = await fetch(
        `https://nominatim.openstreetmap.org/reverse?format=jsonv2&lat=${newLat}&lon=${newLng}&accept-language=fa`,
        { headers: { Accept: "application/json" } }
      );
      if (!res.ok) return;
      const d = (await res.json()) as {
        display_name?: string;
        address?: {
          city?: string;
          town?: string;
          county?: string;
          suburb?: string;
          neighbourhood?: string;
          road?: string;
          house_number?: string;
        };
      };
      const a = d.address || {};
      const cityName = a.city || a.town || a.county || "";
      const parts = [a.suburb, a.neighbourhood, a.road, a.house_number].filter(Boolean);
      const cleanLine = parts.length ? parts.join("، ") : (d.display_name || "").split(",").slice(0, 3).join("، ");
      setSuggestedAddr(cleanLine);
      setSuggestedCity(cityName);
    } catch {
      // Silently ignore offline/rate-limited reverse geocode
    } finally {
      setLoadingAddr(false);
    }
  };

  useEffect(() => {
    let disposed = false;
    const el = containerRef.current;
    if (!el) return;

    (async () => {
      const L = (await import("leaflet")).default;
      if (disposed || !containerRef.current) return;
      leafletRef.current = L;

      const startLat = typeof lat === "number" ? lat : PRESETS[0].lat;
      const startLng = typeof lng === "number" ? lng : PRESETS[0].lng;

      const map = L.map(containerRef.current, {
        center: [startLat, startLng],
        zoom: typeof lat === "number" ? 16 : 13,
        scrollWheelZoom: false,
      });

      L.tileLayer(TILE_URL, {
        maxZoom: 19,
        attribution: "&copy; OpenStreetMap",
      }).addTo(map);

      const placeMarker = (mLat: number, mLng: number, doLookup = true) => {
        const roundedLat = Number(mLat.toFixed(6));
        const roundedLng = Number(mLng.toFixed(6));
        if (markerRef.current) {
          markerRef.current.setLatLng([roundedLat, roundedLng]);
        } else {
          const mk = L.marker([roundedLat, roundedLng], {
            icon: makePinIcon(L),
            draggable: true,
          }).addTo(map);
          mk.on("dragend", () => {
            const p = mk.getLatLng();
            const rLat = Number(p.lat.toFixed(6));
            const rLng = Number(p.lng.toFixed(6));
            onChange({ lat: rLat, lng: rLng });
            reverseLookup(rLat, rLng);
          });
          markerRef.current = mk;
        }
        onChange({ lat: roundedLat, lng: roundedLng });
        if (doLookup) reverseLookup(roundedLat, roundedLng);
      };

      if (typeof lat === "number" && typeof lng === "number") {
        const mk = L.marker([lat, lng], { icon: makePinIcon(L), draggable: true }).addTo(map);
        mk.on("dragend", () => {
          const p = mk.getLatLng();
          const rLat = Number(p.lat.toFixed(6));
          const rLng = Number(p.lng.toFixed(6));
          onChange({ lat: rLat, lng: rLng });
          reverseLookup(rLat, rLng);
        });
        markerRef.current = mk;
      }

      map.on("click", (ev: import("leaflet").LeafletMouseEvent) => {
        placeMarker(ev.latlng.lat, ev.latlng.lng, true);
      });

      mapRef.current = map;
      window.setTimeout(() => map.invalidateSize(), 120);
    })();

    return () => {
      disposed = true;
      markerRef.current = null;
      if (mapRef.current) {
        mapRef.current.remove();
        mapRef.current = null;
      }
    };
    // Mount map once; programmatic updates handled via ref
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const flyTo = (tLat: number, tLng: number, dropPin = false) => {
    const map = mapRef.current;
    const L = leafletRef.current;
    if (!map || !L) return;
    map.flyTo([tLat, tLng], 15, { duration: 0.6 });
    if (dropPin) {
      const rLat = Number(tLat.toFixed(6));
      const rLng = Number(tLng.toFixed(6));
      if (markerRef.current) {
        markerRef.current.setLatLng([rLat, rLng]);
      } else {
        const mk = L.marker([rLat, rLng], { icon: makePinIcon(L), draggable: true }).addTo(map);
        mk.on("dragend", () => {
          const p = mk.getLatLng();
          onChange({ lat: Number(p.lat.toFixed(6)), lng: Number(p.lng.toFixed(6)) });
          reverseLookup(p.lat, p.lng);
        });
        markerRef.current = mk;
      }
      onChange({ lat: rLat, lng: rLng });
      reverseLookup(rLat, rLng);
    }
  };

  const handleLocateMe = () => {
    if (typeof navigator === "undefined" || !navigator.geolocation) {
      toast(pickText(lang, "مرورگر از موقعیت‌یابی پشتیبانی نمی‌کند", "Geolocation unavailable", "Konum desteklenmiyor"));
      return;
    }
    setLocating(true);
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        setLocating(false);
        flyTo(pos.coords.latitude, pos.coords.longitude, true);
      },
      () => {
        setLocating(false);
        toast(pickText(lang, "دسترسی به موقعیت مکانی رد شد", "Location permission denied", "Konum izni verilmedi"));
      },
      { enableHighAccuracy: true, timeout: 10000 }
    );
  };

  const handleClear = () => {
    if (markerRef.current && mapRef.current) {
      mapRef.current.removeLayer(markerRef.current);
      markerRef.current = null;
    }
    setSuggestedAddr("");
    setSuggestedCity("");
    onChange({ lat: null, lng: null });
  };

  return (
    <div className="map-picker">
      <div className="map-picker-bar">
        <div className="map-presets">
          {PRESETS.map((pr) => (
            <button key={pr.id} type="button" className="map-chip" onClick={() => flyTo(pr.lat, pr.lng, false)}>
              {pr.label}
            </button>
          ))}
        </div>

        <div className="map-presets">
          <button type="button" className="map-chip map-chip--gps" disabled={locating} onClick={handleLocateMe}>
            <Icon name="pin" size={13} />
            <span>{locating ? "…" : pickText(lang, "موقعیت فعلی من", "Locate me", "Konumum")}</span>
          </button>
          {hasPin && (
            <button type="button" className="map-chip" onClick={handleClear}>
              <Icon name="close" size={12} />
              <span>{pickText(lang, "حذف پین", "Clear", "Temizle")}</span>
            </button>
          )}
        </div>
      </div>

      <div ref={containerRef} className="map-canvas" />

      <div className="map-foot">
        <span className="tiny">
          {hasPin
            ? `${pickText(lang, "موقعیت انتخاب شد:", "Pinned:", "Seçildi:")} ${lat!.toFixed(5)}, ${lng!.toFixed(5)}`
            : pickText(
                lang,
                "روی نقشه کلیک کن تا پین تحویل پیک ثبت بشه (اختیاری)",
                "Click on the map to drop an optional delivery pin",
                "Haritaya dokunarak konum seç (isteğe bağlı)"
              )}
        </span>
      </div>

      {hasPin && (loadingAddr || suggestedAddr) && (
        <div className="map-suggest">
          <span className="tiny">
            {loadingAddr
              ? pickText(lang, "در حال خواندن آدرس از نقشه…", "Looking up address…", "Adres bulunuyor…")
              : suggestedAddr}
          </span>
          {!loadingAddr && suggestedAddr && onAddressSuggest && (
            <button
              type="button"
              className="btn btn-line btn-s"
              onClick={() => onAddressSuggest({ line: suggestedAddr, city: suggestedCity || undefined })}
            >
              {pickText(lang, "اعمال در کادر آدرس", "Use this address", "Adresi kullan")}
            </button>
          )}
        </div>
      )}
    </div>
  );
}
