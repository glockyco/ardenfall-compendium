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
  /** How much closer than the whole quest the map moves to it. */
  close?: number | undefined;
  /** The element that the still map already shows. It moves into the live map with its link. */
  element: HTMLElement;
}

export interface MapOptions {
  container: HTMLElement;
  image: string;
  imageArea: Area;
  view: Area;
  lines: { points: [x: number, y: number][]; colour: string }[];
  markers: Marker[];
  /** The map has moved. `at` tells where a marker is now, and `still` that the movement is over. */
  onMove: (
    at: (marker: { x: number; y: number }) => { x: number; y: number },
    still: boolean,
  ) => void;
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
    maxZoom: 3.2,
    dragging: !touch,
    scrollWheelZoom: false,
    maxBounds: bounds(options.imageArea).pad(0.3),
    maxBoundsViscosity: 0.8,
  });
  L.imageOverlay(options.image, bounds(options.imageArea)).addTo(map);
  map.createPane("lines").style.zIndex = "460";
  for (const { points, colour } of options.lines) {
    const way = points.map(([x, y]): [number, number] => [y, x]);
    const style = { pane: "lines", interactive: false, lineCap: "round", smoothFactor: 0 } as const;
    L.polyline(way, { ...style, color: "#18070a", weight: 7 }).addTo(map);
    L.polyline(way, { ...style, color: colour, weight: 3, dashArray: "1 7" }).addTo(map);
  }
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

  // The light lies between the ground and the pins. It travels from place to place with the reader.
  map.createPane("light").style.zIndex = "450";
  const light = L.marker(viewBounds.getCenter(), {
    icon: L.divIcon({ html: "<i></i>", className: "map-light", iconSize: [0, 0] }),
    pane: "light",
    interactive: false,
    keyboard: false,
  }).addTo(map);
  let travel = 0;
  const shine = (marker: Marker | undefined) => {
    cancelAnimationFrame(travel);
    const shown = light.getElement()?.classList;
    if (!marker) return shown?.remove("shown");
    const from = light.getLatLng();
    const start = performance.now();
    const step = (now: number) => {
      const t = Math.min(1, (now - start) / 700);
      const way = 1 - (1 - t) ** 3;
      light.setLatLng([
        from.lat + (marker.y - from.lat) * way,
        from.lng + (marker.x - from.lng) * way,
      ]);
      if (t < 1) travel = requestAnimationFrame(step);
    };
    // The first light goes up in place, and later ones move over from the last place.
    if (animate && shown?.contains("shown")) travel = requestAnimationFrame(step);
    else light.setLatLng([marker.y, marker.x]);
    shown?.add("shown");
  };

  let touched = false;
  const fit = () => {
    const zoom = map.getBoundsZoom(viewBounds);
    // Further out, the marks would cover each other.
    map.setMinZoom(zoom);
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
  const moved = (still: boolean) =>
    options.onMove(({ x, y }) => map.latLngToContainerPoint([y, x]), still);
  map.on("move zoom", () => moved(false));
  map.on("moveend zoomend", () => moved(true));
  moved(true);
  const resized = new ResizeObserver(() => {
    // The first report comes without a change and would stop the first flight.
    const { x, y } = map.getSize();
    if (x === container.clientWidth && y === container.clientHeight) return;
    map.invalidateSize({ animate: false });
    fit();
    moved(true);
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
      shine(marker);
      if (!marker) return this.reset();
      touched = true;
      // Halfway between the marker and the middle, so that its neighbours stay in sight.
      const middle = viewBounds.getCenter();
      const [near, closer] = marker.close ? [0.85, marker.close] : [0.5, 0.4];
      const target = L.latLng(
        middle.lat + (marker.y - middle.lat) * near,
        middle.lng + (marker.x - middle.lng) * near,
      );
      map.flyTo(target, map.getBoundsZoom(viewBounds) + closer, { animate, duration: 0.7 });
    },
    destroy() {
      cancelAnimationFrame(travel);
      resized.disconnect();
      map.remove();
    },
  };
}
