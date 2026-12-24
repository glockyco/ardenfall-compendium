import type { View } from "./camera.ts";

const ease = (t: number) => (t < 0.5 ? 4 * t ** 3 : 1 - (2 - 2 * t) ** 3 / 2);

/** How long a flight takes, in seconds. */
export const pace = { zoom: 0.35, travel: 0.9 };

/** The way from one view to another. `share` runs from 0 to 1. */
export type Way = (share: number) => View;

export const straight =
  (from: View, to: View): Way =>
  (share) => ({
    x: from.x + (to.x - from.x) * share,
    y: from.y + (to.y - from.y) * share,
    zoom: from.zoom + (to.zoom - from.zoom) * share,
  });

interface Options {
  /** What fades when the reader prefers reduced motion. */
  container: HTMLElement;
  /** Shows this part of the way at once. */
  show: (way: Way, share: number) => void;
}

/**
 * Moves the map with a soft start and a soft end. A reader who prefers reduced motion sees it fade out and
 * come back at the new place, so nothing travels.
 */
export function flights({ container, show }: Options) {
  const reduced = matchMedia("(prefers-reduced-motion: reduce)");
  let frame = 0;
  let fade: Animation | undefined;
  let way: Way | undefined;

  /** Each fade starts where the last one has got to, and the last one holds until then. */
  function fadeTo(opacity: 0 | 1, duration: number) {
    const [from, before] = [Number(getComputedStyle(container).opacity), fade];
    const fill = opacity === 0 ? "forwards" : "none";
    fade = container.animate({ opacity: [from, opacity] }, { duration, easing: "ease-out", fill });
    before?.cancel();
    return fade;
  }

  /** Ends the movement where it is. */
  function stop() {
    cancelAnimationFrame(frame);
    if (way && fade) fadeTo(1, 140);
    way = undefined;
  }

  /** Goes to the end of the way at once. */
  function land() {
    const last = way;
    stop();
    if (last) show(last, 1);
  }

  function fly(next: Way, seconds: number) {
    const leaving = way !== undefined && fade !== undefined;
    cancelAnimationFrame(frame);
    way = next;
    if (reduced.matches) {
      // On the way out already, only the place where the map comes back changes.
      if (leaving) return;
      fadeTo(0, 140).onfinish = () => {
        const arrived = way;
        way = undefined;
        if (arrived) show(arrived, 1);
        fadeTo(1, 240);
      };
      return;
    }
    let begin: number | undefined;
    const step = (now: number) => {
      begin ??= now;
      const t = Math.min(1, (now - begin) / (seconds * 1000));
      if (t < 1) frame = requestAnimationFrame(step);
      else way = undefined;
      show(next, ease(t));
    };
    frame = requestAnimationFrame(step);
  }

  return { fly, stop, land, still: () => reduced.matches };
}
