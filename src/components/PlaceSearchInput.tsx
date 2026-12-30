import React, { useCallback, useEffect, useRef, useState } from "react";
import { useMapsLibrary } from "@vis.gl/react-google-maps";
import { MapPin, Search } from "lucide-react";

export interface SelectedMapPlace {
  name: string;
  city: string;
  address: string;
  placeId: string;
  lat: number;
  lng: number;
}

interface PlaceSearchInputProps {
  onSelect: (place: SelectedMapPlace) => void;
}

function extractCity(place: google.maps.places.Place): string {
  const comps = place.addressComponents || [];
  const preferred = [
    "administrative_area_level_2",
    "locality",
    "administrative_area_level_1",
  ];
  for (const type of preferred) {
    const found = comps.find((c) => c.types.includes(type));
    if (found?.longText) {
      return found.longText
        .replace(/^Kota\s+/i, "")
        .replace(/^Kabupaten\s+/i, "")
        .trim();
    }
  }
  return "";
}

export const PlaceSearchInput: React.FC<PlaceSearchInputProps> = ({ onSelect }) => {
  const placesLib = useMapsLibrary("places");
  const sessionTokenRef = useRef<google.maps.places.AutocompleteSessionToken | null>(null);
  const lastFetchedKeyRef = useRef<string | null>(null);

  const [query, setQuery] = useState("");
  const [suggestions, setSuggestions] = useState<google.maps.places.AutocompleteSuggestion[]>([]);
  const [isLoading, setIsLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState("");

  const trimmed = query.trim();

  useEffect(() => {
    if (!placesLib) return;

    if (trimmed.length < 2) {
      lastFetchedKeyRef.current = null;
      setSuggestions([]);
      setErrorMsg("");
      setIsLoading(false);
      return;
    }

    if (lastFetchedKeyRef.current === trimmed) return;

    let cancelled = false;
    let completed = false;

    const timer = window.setTimeout(() => {
      if (cancelled) return;
      lastFetchedKeyRef.current = trimmed;

      const { AutocompleteSessionToken, AutocompleteSuggestion } = placesLib;
      if (!sessionTokenRef.current) {
        sessionTokenRef.current = new AutocompleteSessionToken();
      }

      setIsLoading(true);
      setErrorMsg("");

      AutocompleteSuggestion.fetchAutocompleteSuggestions({
        input: trimmed,
        language: "id",
        region: "id",
        sessionToken: sessionTokenRef.current,
      })
        .then((res) => {
          if (cancelled) return;
          completed = true;
          setSuggestions(res.suggestions || []);
          setIsLoading(false);
        })
        .catch((err: unknown) => {
          if (cancelled) return;
          completed = true;
          setSuggestions([]);
          setIsLoading(false);
          const msg = err instanceof Error ? err.message : String(err);
          if (msg.includes("429") || msg.includes("RESOURCE_EXHAUSTED") || msg.includes("OVER_QUERY_LIMIT")) {
            window.dispatchEvent(new CustomEvent("gmp-quota-exceeded"));
          }
          setErrorMsg("Pencarian lokasi gagal.");
          console.error("Autocomplete error:", err);
        });
    }, 300);

    return () => {
      cancelled = true;
      window.clearTimeout(timer);
      if (!completed && lastFetchedKeyRef.current === trimmed) {
        lastFetchedKeyRef.current = null;
      }
    };
  }, [placesLib, trimmed]);

  const handlePick = useCallback(
    async (suggestion: google.maps.places.AutocompleteSuggestion) => {
      if (!suggestion.placePrediction) return;
      const place = suggestion.placePrediction.toPlace();
      setIsLoading(true);
      setErrorMsg("");
      try {
        await place.fetchFields({
          fields: ["displayName", "formattedAddress", "location", "addressComponents"],
        });
        const loc = place.location;
        if (!loc) {
          setErrorMsg("Koordinat lokasi tidak tersedia.");
          return;
        }
        onSelect({
          name: place.displayName || suggestion.placePrediction.mainText?.text || "",
          city: extractCity(place),
          address: place.formattedAddress || "",
          placeId: place.id || suggestion.placePrediction.placeId || "",
          lat: loc.lat(),
          lng: loc.lng(),
        });
        setQuery("");
        setSuggestions([]);
        sessionTokenRef.current = null;
        lastFetchedKeyRef.current = null;
      } catch (err: unknown) {
        const msg = err instanceof Error ? err.message : String(err);
        if (msg.includes("429") || msg.includes("RESOURCE_EXHAUSTED") || msg.includes("OVER_QUERY_LIMIT")) {
          window.dispatchEvent(new CustomEvent("gmp-quota-exceeded"));
        }
        setErrorMsg("Gagal mengambil detail lokasi.");
        console.error("Place fetchFields error:", err);
      } finally {
        setIsLoading(false);
      }
    },
    [onSelect]
  );

  return (
    <div className="relative flex flex-col gap-1.5">
      <label htmlFor="maps-search" className="text-[13px] font-semibold text-ink">
        Cari Lokasi di Maps
      </label>
      <div className="relative">
        <Search className="w-4 h-4 text-ink-soft absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
        <input
          id="maps-search"
          type="text"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder="Ketik nama tempat atau kota..."
          className="w-full h-[42px] rounded-lg border border-line-strong bg-white pl-9 pr-3 text-sm text-ink focus:border-sage focus:outline-none focus:ring-2 focus:ring-sage-tint"
        />
      </div>

      {isLoading && <span className="text-xs text-ink-soft">Mencari...</span>}
      {errorMsg && <span className="text-xs text-danger">{errorMsg}</span>}

      {suggestions.length > 0 && (
        <ul className="absolute top-[70px] left-0 right-0 z-20 bg-white border border-line-strong rounded-xl shadow-lg max-h-56 overflow-y-auto divide-y divide-line">
          {suggestions.map((s) => {
            const pred = s.placePrediction;
            if (!pred) return null;
            return (
              <li key={pred.placeId || pred.text.text}>
                <button
                  type="button"
                  onClick={() => void handlePick(s)}
                  className="w-full px-3.5 py-2.5 text-left flex items-start gap-2.5 hover:bg-surface-subtle transition-colors"
                >
                  <MapPin className="w-4 h-4 text-sage shrink-0 mt-0.5" />
                  <span className="text-sm text-ink leading-snug">{pred.text.text}</span>
                </button>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
};
