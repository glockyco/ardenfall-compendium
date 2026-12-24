import type { LatLng, Map } from "leaflet";

/** The parts of Leaflet that its own flights use. Its public ones start at full speed. */
interface Moving {
  _stop(): void;
  _moveStart(zoomChanged: boolean, noMoveStart: boolean): void;
  _move(center: LatLng, zoom: number, data: { flyTo: boolean }): void;
  _moveEnd(zoomChanged: boolean): void;
}

const ease = (t: number) => (t < 0.5 ? 4 * t ** 3 : 1 - (2 - 2 * t) ** 3 / 2);

/**
 * Moves a map to a place with a soft start and a soft end. A reader who prefers reduced motion sees the
 * map fade out and come back at the new place, so nothing travels.
 */
export function flights(map: Map) {
  const reduced = matchMedia("(prefers-reduced-motion: reduce)");
  const inner = map as unknown as Moving;
  const container = map.getContainer();
  let frame = 0;
  let fade: Animation | undefined;
  let finish: (() => void) | undefined;

  function stop() {
    if (frame) {
      cancelAnimationFrame(frame);
      frame = 0;
      inner._moveEnd(true);
    }
    fade?.cancel();
    fade = undefined;
  }
  /** The reader takes over. What moved along goes to its end, because nothing will take it there. */
  function takeOver() {
    if (!frame) return;
    stop();
    finish?.();
  }

  /** `along` runs with the share of the way that is done, for what moves together with the map. */
  function fly(center: LatLng, zoom: number, seconds: number, along?: (share: number) => void) {
    stop();
    inner._stop();
    const from = map.getCenter();
    const start = map.getZoom();
    const still = from.distanceTo(center) < 0.01 && Math.abs(start - zoom) < 0.001;
    if (still && !along) return;
    finish = along && (() => along(1));

    if (reduced.matches) {
      const out = container.animate({ opacity: 0 }, { duration: 140, easing: "ease-out" });
      fade = out;
      out.onfinish = () => {
        map.setView(center, zoom, { animate: false });
        along?.(1);
        fade = container.animate({ opacity: [0, 1] }, { duration: 240, easing: "ease-out" });
      };
      return;
    }

    inner._moveStart(true, false);
    let begin: number | undefined;
    const step = (now: number) => {
      begin ??= now;
      const t = Math.min(1, (now - begin) / (seconds * 1000));
      const share = ease(t);
      const at = map.unproject(
        map
          .project(from, 0)
          .multiplyBy(1 - share)
          .add(map.project(center, 0).multiplyBy(share)),
        0,
      );
      inner._move(at, start + (zoom - start) * share, { flyTo: true });
      along?.(share);
      if (t < 1) frame = requestAnimationFrame(step);
      else {
        frame = 0;
        inner._moveEnd(true);
      }
    };
    frame = requestAnimationFrame(step);
  }

  container.addEventListener("pointerdown", takeOver, true);
  container.addEventListener("wheel", (event) => (event.ctrlKey || event.metaKey) && takeOver(), {
    passive: true,
  });

  /** Changes the zoom within its limits. The spot that it goes around stays where it is. */
  function zoomBy(delta: number, around = map.getCenter()) {
    const zoom = Math.max(map.getMinZoom(), Math.min(map.getMaxZoom(), map.getZoom() + delta));
    const share = map.getZoomScale(map.getZoom(), zoom);
    const center = map.getCenter();
    const to = map.unproject(
      map
        .project(around, 0)
        .multiplyBy(1 - share)
        .add(map.project(center, 0).multiplyBy(share)),
      0,
    );
    fly(to, zoom, pace.zoom);
  }

  // The arrow keys move the map in steps, and without motion a step has no way in between.
  const panBy = map.panBy.bind(map);
  map.panBy = (offset, options) =>
    panBy(offset, reduced.matches ? { ...options, animate: false } : options);

  return { fly, zoomBy, stop };
}

/** How long a flight takes, in seconds. */
export const pace = { zoom: 0.35, travel: 0.9 };
