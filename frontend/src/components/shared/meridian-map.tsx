'use client';

import * as React from 'react';
import * as maplibregl from 'maplibre-gl';
import 'maplibre-gl/dist/maplibre-gl.css';
import { useTheme } from '@/lib/theme/theme-context';
import { cn } from '@/lib/utils';

const MAP_STYLES = {
  light: 'https://basemaps.cartocdn.com/gl/positron-gl-style/style.json',
  dark: 'https://basemaps.cartocdn.com/gl/dark-matter-gl-style/style.json',
} as const;

const ROUTE_SOURCE_ID = 'meridian-route-source';
const ROUTE_LAYER_ID = 'meridian-route-layer';

export interface MeridianMapMarker {
  id: string;
  lng: number;
  lat: number;
  label: string;
  sublabel?: string;
  priceLabel?: string;
  active?: boolean;
  onClick?: () => void;
}

export interface MeridianMapProps {
  center: [number, number];
  zoom?: number;
  markers?: MeridianMapMarker[];
  routeCoordinates?: Array<[number, number]>;
  className?: string;
  ariaLabel?: string;
}

/**
 * Theme-aware interactive WebGL map (`maplibre-gl`) for hotel pins, airports,
 * and multi-city itinerary routes using keyless CARTO basemaps.
 */
export function MeridianMap({
  center,
  zoom = 11,
  markers = [],
  routeCoordinates,
  className,
  ariaLabel = 'Interactive route and destination map',
}: MeridianMapProps) {
  const { resolvedTheme } = useTheme();
  const containerRef = React.useRef<HTMLDivElement>(null);
  const mapRef = React.useRef<maplibregl.Map | null>(null);
  const markersRef = React.useRef<maplibregl.Marker[]>([]);
  const styleThemeRef = React.useRef<'light' | 'dark'>(resolvedTheme);
  const routeRef = React.useRef(routeCoordinates);

  const syncRouteLayer = React.useCallback((map: maplibregl.Map) => {
    const coords = routeRef.current;
    if (!coords || coords.length < 2) {
      if (map.getLayer(ROUTE_LAYER_ID)) map.removeLayer(ROUTE_LAYER_ID);
      if (map.getSource(ROUTE_SOURCE_ID)) map.removeSource(ROUTE_SOURCE_ID);
      return;
    }

    const geojson: GeoJSON.Feature<GeoJSON.LineString> = {
      type: 'Feature',
      properties: {},
      geometry: {
        type: 'LineString',
        coordinates: coords,
      },
    };

    const existingSource = map.getSource(ROUTE_SOURCE_ID) as
      | maplibregl.GeoJSONSource
      | undefined;
    if (existingSource) {
      existingSource.setData(geojson);
      return;
    }

    map.addSource(ROUTE_SOURCE_ID, {
      type: 'geojson',
      data: geojson,
    });

    map.addLayer({
      id: ROUTE_LAYER_ID,
      type: 'line',
      source: ROUTE_SOURCE_ID,
      layout: {
        'line-join': 'round',
        'line-cap': 'round',
      },
      paint: {
        'line-color': styleThemeRef.current === 'dark' ? '#e6774c' : '#ba4b23',
        'line-width': 2.5,
        'line-dasharray': [2, 2],
      },
    });
  }, []);

  React.useEffect(() => {
    if (!containerRef.current) return;

    const map = new maplibregl.Map({
      container: containerRef.current,
      style: MAP_STYLES[resolvedTheme],
      center,
      zoom,
      attributionControl: { compact: true },
    });

    map.addControl(new maplibregl.NavigationControl({ showCompass: false }), 'top-right');

    const handleStyleLoad = () => syncRouteLayer(map);
    map.on('load', handleStyleLoad);
    map.on('style.load', handleStyleLoad);

    mapRef.current = map;
    styleThemeRef.current = resolvedTheme;

    return () => {
      markersRef.current.forEach((marker) => marker.remove());
      markersRef.current = [];
      map.off('load', handleStyleLoad);
      map.off('style.load', handleStyleLoad);
      map.remove();
      mapRef.current = null;
    };
    // Initialize map once; subsequent center/zoom/theme/route updates are synced below.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [syncRouteLayer]);

  React.useEffect(() => {
    const map = mapRef.current;
    if (!map) return;
    map.easeTo({ center, zoom, duration: 400 });
  }, [center, zoom]);

  React.useEffect(() => {
    const map = mapRef.current;
    if (!map || styleThemeRef.current === resolvedTheme) return;
    styleThemeRef.current = resolvedTheme;
    map.setStyle(MAP_STYLES[resolvedTheme]);
  }, [resolvedTheme]);

  React.useEffect(() => {
    routeRef.current = routeCoordinates;
    const map = mapRef.current;
    if (!map || !map.isStyleLoaded()) return;
    syncRouteLayer(map);
  }, [routeCoordinates, syncRouteLayer]);

  React.useEffect(() => {
    const map = mapRef.current;
    if (!map) return;

    markersRef.current.forEach((marker) => marker.remove());
    markersRef.current = [];

    markers.forEach((item) => {
      const button = document.createElement('button');
      button.type = 'button';
      button.setAttribute(
        'aria-label',
        item.priceLabel ? `${item.label} — ${item.priceLabel}` : item.label,
      );
      button.className = cn(
        'cursor-pointer rounded-full border px-2.5 py-1 font-mono text-xs font-semibold shadow-sm transition-transform hover:scale-105 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring',
        item.active
          ? 'border-primary bg-primary text-primary-foreground'
          : 'border-border bg-card text-foreground',
      );
      button.textContent = item.priceLabel ?? item.label;

      if (item.onClick) {
        button.addEventListener('click', item.onClick);
      }

      const marker = new maplibregl.Marker({ element: button }).setLngLat([item.lng, item.lat]);

      if (item.sublabel || item.priceLabel) {
        const popupEl = document.createElement('div');
        popupEl.className = 'text-xs leading-snug text-foreground';
        const titleEl = document.createElement('p');
        titleEl.className = 'font-semibold';
        titleEl.textContent = item.label;
        popupEl.appendChild(titleEl);
        if (item.sublabel) {
          const subEl = document.createElement('p');
          subEl.className = 'text-muted-foreground';
          subEl.textContent = item.sublabel;
          popupEl.appendChild(subEl);
        }
        marker.setPopup(
          new maplibregl.Popup({ offset: 14, closeButton: false }).setDOMContent(popupEl),
        );
      }

      marker.addTo(map);
      markersRef.current.push(marker);
    });
  }, [markers]);

  return (
    <div
      role="region"
      aria-label={ariaLabel}
      className={cn(
        'relative h-80 w-full overflow-hidden rounded-2xl border border-border bg-surface-subtle',
        className,
      )}
    >
      <div ref={containerRef} className="size-full" />
    </div>
  );
}
