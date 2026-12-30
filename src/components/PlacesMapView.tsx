import React, { useEffect, useMemo, useState } from "react";
import {
  AdvancedMarker,
  InfoWindow,
  Map as GoogleMap,
  Pin,
  useAdvancedMarkerRef,
  useMap,
} from "@vis.gl/react-google-maps";
import { ChildSettings, TimelineEntry } from "../lib/types";
import { calculateAgeLabel, formatDateIndo, safeImageSrc } from "../lib/utils";

const DEFAULT_CENTER = { lat: -6.2088, lng: 106.8456 }; // Jakarta default

type PinnedEntry = TimelineEntry & { lat: number; lng: number };

interface PlacesMapViewProps {
  entries: TimelineEntry[];
  childSettings: ChildSettings;
  focusedEntryKey?: string | null;
  canEdit?: boolean;
  onEditEntry: (entry: TimelineEntry) => void;
}

const FitBoundsHelper: React.FC<{
  entries: PinnedEntry[];
  focusedEntryKey?: string | null;
}> = ({ entries, focusedEntryKey }) => {
  const map = useMap();

  const boundsKey = useMemo(
    () =>
      entries
        .map((p) => `${p.key}:${p.lat.toFixed(4)},${p.lng.toFixed(4)}`)
        .join("|"),
    [entries]
  );

  useEffect(() => {
    if (!map) return;
    if (focusedEntryKey) {
      const target = entries.find((p) => p.key === focusedEntryKey);
      if (target) {
        map.panTo({ lat: target.lat, lng: target.lng });
        map.setZoom(14);
        return;
      }
    }
    if (entries.length === 0) return;
    if (entries.length === 1) {
      map.panTo({ lat: entries[0].lat, lng: entries[0].lng });
      map.setZoom(13);
      return;
    }
    const bounds = new google.maps.LatLngBounds();
    entries.forEach((p) => bounds.extend({ lat: p.lat, lng: p.lng }));
    map.fitBounds(bounds, { top: 48, right: 48, bottom: 48, left: 48 });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [map, boundsKey, focusedEntryKey]);

  return null;
};

const EntryPin: React.FC<{
  entry: PinnedEntry;
  childSettings: ChildSettings;
  isOpen: boolean;
  canEdit: boolean;
  onOpen: () => void;
  onClose: () => void;
  onEdit: () => void;
}> = ({ entry, childSettings, isOpen, canEdit, onOpen, onClose, onEdit }) => {
  const [markerRef, marker] = useAdvancedMarkerRef();
  const photo = safeImageSrc(entry.photoUrl);
  const age = calculateAgeLabel(childSettings.birthDate, entry.date);
  const locationLabel = [entry.placeName, entry.city].filter(Boolean).join(" · ");

  return (
    <>
      <AdvancedMarker
        ref={markerRef}
        position={{ lat: entry.lat, lng: entry.lng }}
        title={entry.placeName || entry.title}
        onClick={onOpen}
      >
        <Pin
          background={isOpen ? "#2F4E41" : "#466B5B"}
          borderColor="#FFFFFF"
          glyphColor="#FFFFFF"
          scale={isOpen ? 1.2 : 1.0}
        />
      </AdvancedMarker>

      {isOpen && marker && (
        <InfoWindow anchor={marker} maxWidth={270} onCloseClick={onClose}>
          <div className="p-0.5 text-ink font-sans">
            {photo && (
              <img
                src={photo}
                alt={entry.title}
                referrerPolicy="no-referrer"
                className="w-full h-28 object-cover rounded-lg mb-2 bg-surface-subtle"
              />
            )}
            {locationLabel && (
              <div className="text-[11px] text-ink-muted mb-0.5">
                {locationLabel}
              </div>
            )}
            <div className="font-semibold text-[14px] leading-snug text-ink mb-1">
              {entry.title}
            </div>
            <div className="text-[11px] text-ink-muted tabular-nums mb-1.5">
              {formatDateIndo(entry.date)}
              {age ? (
                <span className="font-semibold text-sage">
                  {" "}
                  · {childSettings.childName} {age}
                </span>
              ) : null}
            </div>
            {entry.body && (
              <p className="text-[12px] text-[#2F3834] leading-snug mb-2 line-clamp-3">
                {entry.body}
              </p>
            )}
            <div className="flex items-center justify-between gap-2 pt-1.5 border-t border-line">
              <a
                href={`https://www.google.com/maps/search/?api=1&query=${entry.lat},${entry.lng}${
                  entry.placeId ? `&query_place_id=${encodeURIComponent(entry.placeId)}` : ""
                }`}
                target="_blank"
                rel="noopener noreferrer"
                className="text-[11px] font-semibold text-sage hover:underline"
              >
                Buka Maps
              </a>
              {canEdit && (
                <button
                  type="button"
                  onClick={onEdit}
                  className="text-[11px] font-semibold text-ink hover:text-sage"
                >
                  Edit
                </button>
              )}
            </div>
          </div>
        </InfoWindow>
      )}
    </>
  );
};

export const PlacesMapView: React.FC<PlacesMapViewProps> = ({
  entries,
  childSettings,
  focusedEntryKey,
  canEdit = true,
  onEditEntry,
}) => {
  const [activeKey, setActiveKey] = useState<string | null>(focusedEntryKey || null);

  useEffect(() => {
    if (focusedEntryKey) setActiveKey(focusedEntryKey);
  }, [focusedEntryKey]);

  const pinnedEntries = useMemo(
    () =>
      entries.filter(
        (p): p is PinnedEntry =>
          typeof p.lat === "number" &&
          Number.isFinite(p.lat) &&
          typeof p.lng === "number" &&
          Number.isFinite(p.lng)
      ),
    [entries]
  );

  const initialCenter = pinnedEntries[0]
    ? { lat: pinnedEntries[0].lat, lng: pinnedEntries[0].lng }
    : DEFAULT_CENTER;

  return (
    <div className="bg-white border border-line rounded-2xl overflow-hidden shadow-[0_1px_2px_rgba(29,36,33,0.04)] mb-7">
      <div className="px-4 py-2.5 border-b border-line flex items-center justify-between text-xs text-ink-muted">
        <span className="font-semibold text-ink">Peta Cerita {childSettings.childName}</span>
        <span className="tabular-nums">{pinnedEntries.length} titik di peta</span>
      </div>
      <div className="w-full h-[380px] sm:h-[460px] relative">
        <GoogleMap
          mapId="DEMO_MAP_ID"
          defaultCenter={initialCenter}
          defaultZoom={pinnedEntries.length > 0 ? 11 : 5}
          gestureHandling="greedy"
          streetViewControl={false}
          mapTypeControl={false}
          fullscreenControl={true}
          internalUsageAttributionIds={["gmp_mcp_codeassist_v1_aistudio"]}
        >
          <FitBoundsHelper entries={pinnedEntries} focusedEntryKey={focusedEntryKey} />
          {pinnedEntries.map((entry) => (
            <EntryPin
              key={entry.key}
              entry={entry}
              childSettings={childSettings}
              isOpen={activeKey === entry.key}
              canEdit={canEdit}
              onOpen={() => setActiveKey(entry.key)}
              onClose={() => setActiveKey(null)}
              onEdit={() => onEditEntry(entry)}
            />
          ))}
        </GoogleMap>
      </div>
    </div>
  );
};
