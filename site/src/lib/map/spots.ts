// The map of an item page: numbered places, a dot for each spot, and the names of places nearby.
import L from "leaflet";
import "leaflet/dist/leaflet.css";
import { mapImage, type Area } from "./area.ts";
import { flights, pace } from "./flight.ts";
import { zoomWithGestures } from "./gestures.ts";
import { spread } from "./spread.ts";

export interface Numbered {
  number: number;
  name: string;
  x: number;
  y: number;
}
export interface Dot {
  x: number;
  y: number;
  /** Whether the item is certain there. */
  certain: boolean;
}
export interface SpotMap {
  show(pins: Numbered[], dots: Dot[]): void;
  /** Moves to a number of the table. */
  go(number: number): void;
  zoomIn(): void;
  zoomOut(): void;
  reset(): void;
  destroy(): void;
}
interface Options {
  container: HTMLElement;
  image: string;
  names: { name: string; x: number; y: number }[];
  onPick: (number: number) => void;
  /** The reader dragged in a way that moves nothing. */
  onVain: () => void;
  onZoom: (limits: { canZoomIn: boolean; canZoomOut: boolean }) => void;
}

/** The part of the game's world that holds anything to find. */
const world: Area = { west: -900, east: 450, south: -1400, north: 400 };
const bounds = (area: Area) => L.latLngBounds([area.south, area.west], [area.north, area.east]);

/** The width of a pin with its outline. SpotMap.svelte draws it. */
const pinSize = 28;

export function mountSpots(options: Options): SpotMap {
  const { container } = options;
  const touch = matchMedia("(pointer: coarse)").matches;
  const style = getComputedStyle(container);
  const colour = (name: string) => style.getPropertyValue(name).trim();

  const map = L.map(container, {
    crs: L.CRS.Simple,
    attributionControl: false,
    zoomControl: false,
    zoomSnap: 0,
    zoomDelta: 0.8,
    // Leaflet stops at 0 otherwise. The real limit follows below.
    minZoom: -5,
    maxZoom: 2.5,
    dragging: !touch,
    scrollWheelZoom: false,
    maxBounds: bounds(world),
  });
  for (const at of ["grid", "image", "dots"])
    map.createPane(at).style.zIndex = { grid: "150", image: "200", dots: "420" }[at]!;
  const grid = { pane: "grid", interactive: false, color: colour("--line"), weight: 1 };
  for (let x = world.west; x <= world.east; x += 100)
    L.polyline([[world.south, x], [world.north, x]], { ...grid, opacity: 0.6 }).addTo(map); // prettier-ignore
  for (let y = world.south; y <= world.north; y += 100)
    L.polyline([[y, world.west], [y, world.east]], { ...grid, opacity: 0.6 }).addTo(map); // prettier-ignore
  L.imageOverlay(options.image, bounds(mapImage), { pane: "image" }).addTo(map);

  const spots = L.layerGroup().addTo(map);
  const canvas = L.canvas({ pane: "dots" });
  const names = options.names.map(({ name, x, y }) => {
    const element = document.createElement("span");
    element.className = "map-name";
    element.textContent = name;
    L.marker([y, x], {
      icon: L.divIcon({ html: element, className: "map-spot", iconSize: [0, 0] }),
      interactive: false,
      keyboard: false,
    }).addTo(map);
    return { element, x, y };
  });

  let pins: (Numbered & { marker: L.Marker; line: L.Polyline; button: HTMLElement })[] = [];
  let view = bounds(mapImage);

  /** Keeps the pins apart, ties each to its spot and shows the names that have room. */
  function arrange() {
    const real = pins.map(({ x, y }) => map.latLngToContainerPoint([y, x]));
    const free = spread(real, pinSize + 3);
    const { x: width, y: height } = map.getSize();
    const taken = free.map(({ x, y }) => ({
      left: x - pinSize / 2,
      right: x + pinSize / 2,
      top: y - pinSize / 2,
      bottom: y + pinSize / 2,
    }));
    // The buttons of the map lie in its upper right corner.
    taken.push({ left: width - 60, right: width, top: 0, bottom: 170 });
    for (const [at, pin] of pins.entries()) {
      const to = map.containerPointToLatLng(L.point(free[at]!.x, free[at]!.y));
      pin.marker.setLatLng(to);
      pin.line.setLatLngs([[pin.y, pin.x], to]);
    }
    for (const { element, x, y } of names) {
      const at = map.latLngToContainerPoint([y, x]);
      const [w, h] = [element.offsetWidth / 2, element.offsetHeight / 2];
      const box = { left: at.x - w, right: at.x + w, top: at.y - h, bottom: at.y + h };
      const clear =
        box.left > 4 &&
        box.right < width - 4 &&
        box.top > 4 &&
        box.bottom < height - 4 &&
        taken.every(
          (other) =>
            box.right + 3 < other.left ||
            box.left - 3 > other.right ||
            box.bottom + 3 < other.top ||
            box.top - 3 > other.bottom,
        );
      element.style.visibility = clear ? "visible" : "hidden";
      if (clear) taken.push(box);
    }
  }

  /** The view with every mark. The buttons lie along the right side. */
  function whole() {
    // Off the picture only the names around a mark tell where it is.
    const most = bounds(mapImage).contains(view) ? 1 : -1;
    const zoom = map.getBoundsZoom(view, false, L.point(110, 68));
    const within = Math.max(map.getMinZoom(), Math.min(most, zoom));
    const shift = L.point(21, 0);
    const center = map.unproject(map.project(view.getCenter(), within).add(shift), within);
    return { center, zoom: within };
  }
  const flight = flights(map);
  const fit = () => {
    flight.stop();
    const { center, zoom } = whole();
    map.setView(center, zoom, { animate: false });
  };
  map.setView([-1050, -170], 0);
  map.setMinZoom(map.getBoundsZoom(bounds(world)));
  map.on("zoomend moveend", arrange);
  map.on("move", arrange);
  map.on("zoomend", () =>
    options.onZoom({
      canZoomIn: map.getZoom() < map.getMaxZoom() - 0.01,
      canZoomOut: map.getZoom() > map.getMinZoom() + 0.01,
    }),
  );
  const zoomBy = (steps: number, around?: L.LatLng) => flight.zoomBy(steps * 0.8, around);
  zoomWithGestures(map, touch, {
    zoomBy,
    onZoom: () => {},
    onVain: options.onVain,
  });
  const resized = new ResizeObserver(() => {
    const { x, y } = map.getSize();
    if (x === container.clientWidth && y === container.clientHeight) return;
    map.invalidateSize({ animate: false });
    fit();
  });
  resized.observe(container);

  return {
    show(next, dots) {
      spots.clearLayers();
      for (const { x, y, certain } of dots) {
        L.circleMarker([y, x], {
          renderer: canvas,
          pane: "dots",
          interactive: false,
          radius: certain ? 5 : 4,
          weight: 2,
          color: colour("--ground-deep"),
          fillColor: colour(certain ? "--tone-blossom" : "--ink-soft"),
          fillOpacity: 1,
        }).addTo(spots);
      }
      pins = next.map((pin) => {
        const button = document.createElement("button");
        button.type = "button";
        button.className = "map-number";
        button.textContent = String(pin.number);
        button.setAttribute("aria-label", `${pin.number}: ${pin.name}`);
        button.addEventListener("click", () => options.onPick(pin.number));
        const line = L.polyline([[pin.y, pin.x]], {
          interactive: false,
          color: colour("--ink"),
          weight: 2,
        }).addTo(spots);
        const marker = L.marker([pin.y, pin.x], {
          icon: L.divIcon({ html: button, className: "map-spot", iconSize: [0, 0] }),
          interactive: false,
          keyboard: false,
        }).addTo(spots);
        return { ...pin, marker, line, button };
      });
      const shown: Dot[] | Numbered[] = next.length > 0 ? next : dots;
      view = shown.length
        ? L.latLngBounds(shown.map(({ x, y }): [number, number] => [y, x]))
        : bounds(mapImage);
      fit();
      arrange();
    },
    go(number) {
      const pin = pins.find((candidate) => candidate.number === number);
      if (!pin) return;
      for (const { button } of pins) button.classList.toggle("picked", button === pin.button);
      flight.fly(L.latLng(pin.y, pin.x), Math.max(map.getZoom(), 0.8), pace.travel);
    },
    zoomIn: () => zoomBy(1),
    zoomOut: () => zoomBy(-1),
    reset() {
      const { center, zoom } = whole();
      flight.fly(center, zoom, pace.travel);
    },
    destroy() {
      flight.stop();
      resized.disconnect();
      map.remove();
    },
  };
}
