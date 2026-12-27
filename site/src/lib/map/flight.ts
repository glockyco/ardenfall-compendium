import type { View } from "./camera.ts";

const ease = (t: number) => (t < 0.5 ? 4 * t ** 3 : 1 - (2 - 2 * t) ** 3 / 2);

/** How long a flight takes, in milliseconds. */
const LASTS = 300;

/** The way from one view to another. `share` runs from 0 to 1. */
export type Way = (share: number) => View;

export const straight =
  (from: View, to: View): Way =>
  (share) => ({
    x: from.x + (to.x - from.x) * share,
    y: from.y + (to.y - from.y) * share,
    zoom: from.zoom + (to.zoom - from.zoom) * share,
  });

/**
 * Moves the map with a soft start and a soft end. For a reader who prefers reduced motion, the map is at the
 * end of the way at once. Nothing fades in either case, because a map that goes dark and comes back
 * distracts more than one that jumps.
 */
export function flights(show: (view: View, isLast: boolean) => void) {
  const reduced = matchMedia("(prefers-reduced-motion: reduce)");
  let frame = 0;
  let way: Way | undefined;

  /** Ends the movement where it is. */
  function stop() {
    cancelAnimationFrame(frame);
    way = undefined;
  }

  /** Goes to the end of the way at once. */
  function land() {
    const last = way;
    stop();
    if (last) show(last(1), true);
  }

  function fly(next: Way) {
    stop();
    way = next;
    if (reduced.matches) return land();
    let begin: number | undefined;
    const step = (now: number) => {
      begin ??= now;
      const t = (now - begin) / LASTS;
      if (t >= 1) return land();
      frame = requestAnimationFrame(step);
      show(next(ease(t)), false);
    };
    frame = requestAnimationFrame(step);
  }

  return {
    fly,
    stop,
    land,
    /** Where the map arrives. None while it stands still. */
    end: () => way?.(1),
    isReduced: () => reduced.matches,
  };
}
