// Makes the still map movable. Leaflet is the smallest library that also covers what the full
// compendium needs: a world of tiles is an L.tileLayer on the same coordinates, and thousands of
// markers are L.circleMarker on an L.canvas. This file loads when the map comes into view, so a
// page without scripts keeps the still map with its links.
import L from "leaflet";
import "leaflet/dist/leaflet.css";
import type { Area } from "./area.ts";

export interface Marker {
  id: string;
  x: number;
  y: number;
  /** The element that the still map already shows. It moves into the live map with its link. */
  element: HTMLElement;
}

export interface MapOptions {
  container: HTMLElement;
  image: string;
  imageArea: Area;
  view: Area;
  markers: Marker[];
  onZoom: (limits: { canZoomIn: boolean; canZoomOut: boolean }) => void;
  /** The reader tried to zoom or drag in a way that scrolls the page instead. */
  onPageScroll: () => void;
}

export interface LiveMap {
  zoomIn(): void;
  zoomOut(): void;
  /** Shows the whole area again. */
  reset(): void;
  /** Moves closer to a marker, or back to the whole area without one. */
  follow(id: string | undefined): void;
  destroy(): void;
}

const bounds = (area: Area) => L.latLngBounds([area.south, area.west], [area.north, area.east]);

export function mountMap(options: MapOptions): LiveMap {
  const { container, view, markers } = options;
  const animate = !matchMedia("(prefers-reduced-motion: reduce)").matches;
  // One finger scrolls the page and two fingers move the map, so a phone never gets stuck in it.
  const touch = matchMedia("(pointer: coarse)").matches;
  const viewBounds = bounds(view);

  const map = L.map(container, {
    crs: L.CRS.Simple,
    attributionControl: false,
    zoomControl: false,
    zoomSnap: 0,
    zoomDelta: 0.6,
    maxZoom: 2.6,
    dragging: !touch,
    scrollWheelZoom: false,
    maxBounds: bounds(options.imageArea).pad(0.3),
    maxBoundsViscosity: 0.8,
  });
  L.imageOverlay(options.image, bounds(options.imageArea)).addTo(map);
  for (const marker of markers) {
    L.marker([marker.y, marker.x], {
      icon: L.divIcon({ html: marker.element, className: "map-spot", iconSize: [0, 0] }),
      interactive: false,
      keyboard: false,
    }).addTo(map);
    marker.element.addEventListener("focus", () =>
      map.panInside([marker.y, marker.x], { padding: [80, 60], animate }),
    );
  }

  let touched = false;
  const fit = () => {
    const zoom = map.getBoundsZoom(viewBounds);
    map.setMinZoom(zoom - 0.6);
    if (!touched) map.fitBounds(viewBounds, { animate: false });
  };
  const report = () =>
    options.onZoom({
      canZoomIn: map.getZoom() < map.getMaxZoom() - 0.01,
      canZoomOut: map.getZoom() > map.getMinZoom() + 0.01,
    });
  fit();
  report();
  map.on("zoomend", report);
  const resized = new ResizeObserver(() => {
    map.invalidateSize({ animate: false });
    fit();
  });
  resized.observe(container);

  // A drag that starts on a pin must not follow its link when it ends there.
  let dragged = false;
  container.addEventListener("pointerdown", () => (dragged = false), true);
  map.on("dragstart", () => (dragged = touched = true));
  container.addEventListener(
    "click",
    (event) => {
      if (dragged) event.preventDefault();
    },
    true,
  );

  const zoomAt = (event: MouseEvent, zoom: number) => {
    touched = true;
    map.setZoomAround(map.mouseEventToContainerPoint(event), zoom, { animate: false });
  };
  // Browsers report a pinch on a trackpad as a wheel with Ctrl. A plain wheel scrolls the page.
  container.addEventListener(
    "wheel",
    (event) => {
      if (!event.ctrlKey && !event.metaKey) return options.onPageScroll();
      event.preventDefault();
      const pixels =
        event.deltaMode === WheelEvent.DOM_DELTA_LINE ? event.deltaY * 20 : event.deltaY;
      zoomAt(event, map.getZoom() - Math.max(-60, Math.min(60, pixels)) * 0.01);
    },
    { passive: false },
  );
  if (touch) {
    container.addEventListener(
      "touchmove",
      (event) => {
        if (event.touches.length === 1) options.onPageScroll();
        else touched = true;
      },
      { passive: true },
    );
  } else {
    // Safari on a Mac reports the same pinch with events of its own.
    let start = 0;
    container.addEventListener("gesturestart", (event) => {
      event.preventDefault();
      start = map.getZoom();
    });
    container.addEventListener("gesturechange", (event) => {
      event.preventDefault();
      const gesture = event as MouseEvent & { scale: number };
      zoomAt(gesture, start + Math.log2(gesture.scale));
    });
  }

  return {
    zoomIn() {
      touched = true;
      map.zoomIn(undefined, { animate });
    },
    zoomOut() {
      touched = true;
      map.zoomOut(undefined, { animate });
    },
    reset() {
      touched = false;
      map.flyToBounds(viewBounds, { animate, duration: 0.6 });
    },
    follow(id) {
      const marker = markers.find((candidate) => candidate.id === id);
      if (!marker) return this.reset();
      touched = true;
      // Halfway between the marker and the middle, so that its neighbours stay in sight.
      const middle = viewBounds.getCenter();
      const target = L.latLng((marker.y + middle.lat) / 2, (marker.x + middle.lng) / 2);
      map.flyTo(target, map.getBoundsZoom(viewBounds) + 0.4, { animate, duration: 0.7 });
    },
    destroy() {
      resized.disconnect();
      map.remove();
    },
  };
}
