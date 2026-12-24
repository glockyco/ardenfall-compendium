import type { Point } from "./camera.ts";

interface Options {
  /**
   * Who a plain wheel and a single finger belong to. Beside text they scroll the page. On a page that is
   * nothing but a map they move the map.
   */
  grip: "page" | "map";
  /** The reader takes hold of the map, before anything moves. */
  onHold: () => void;
  /** The mouse has dragged the map by this many pixels. */
  onDrag: (by: Point) => void;
  /** Two fingers have moved. `from` and `to` are the points between them, and `scale` how they spread. */
  onPinch: (from: Point, to: Point, scale: number) => void;
  /** Ctrl and the wheel, or a pinch on a trackpad. `steps` counts zoom levels. */
  onWheel: (at: Point, steps: number) => void;
  /** One step closer or away, from a key or a double click, which names its spot. */
  onStep: (steps: 1 | -1, at?: Point) => void;
  /** An arrow key moves the view by this many pixels. */
  onArrow: (by: Point) => void;
  /** One finger dragged sideways, which moves neither the map nor the page. */
  onVain: () => void;
  /** The reader clicked or tapped the map itself, not a button on it. */
  onTap: (at: Point) => void;
  /** The mouse rests at a point of the map, or has left it. */
  onPoint: (at: Point | undefined) => void;
}

const arrows: Record<string, Point> = {
  ArrowLeft: { x: -80, y: 0 },
  ArrowRight: { x: 80, y: 0 },
  ArrowUp: { x: 0, y: -80 },
  ArrowDown: { x: 0, y: 80 },
};

/**
 * Turns the mouse, fingers and keys into movements. A plain wheel and a single finger stay with the page,
 * which deck.gl's own controller doesn't offer. Points are pixels in the container.
 */
export function watchGestures(container: HTMLElement, options: Options) {
  const gone = new AbortController();
  const { signal } = gone;
  const inside = ({ clientX, clientY }: { clientX: number; clientY: number }): Point => {
    const { left, top } = container.getBoundingClientRect();
    return { x: clientX - left, y: clientY - top };
  };

  // The mouse drags the map. A drag that starts on a pin must not follow its link when it ends there.
  let held: { id: number; x: number; y: number } | undefined;
  let dragged = false;
  container.addEventListener(
    "pointerdown",
    (event) => {
      dragged = false;
      options.onHold();
      if (event.pointerType !== "mouse" || event.button !== 0) return;
      held = { id: event.pointerId, x: event.clientX, y: event.clientY };
    },
    { signal, capture: true },
  );
  container.addEventListener(
    "pointermove",
    (event) => {
      if (held?.id !== event.pointerId) return;
      const by = { x: event.clientX - held.x, y: event.clientY - held.y };
      if (!dragged) {
        if (Math.hypot(by.x, by.y) < 4) return;
        dragged = true;
        container.setPointerCapture(event.pointerId);
        container.classList.add("dragging");
      }
      held = { id: held.id, x: event.clientX, y: event.clientY };
      options.onDrag(by);
    },
    { signal },
  );
  const release = () => {
    held = undefined;
    container.classList.remove("dragging");
  };
  for (const type of ["pointerup", "pointercancel"] as const)
    container.addEventListener(type, release, { signal });
  const onButton = ({ target }: Event) => (target as Element).closest("a, button") !== null;
  container.addEventListener(
    "click",
    (event) => {
      if (dragged) event.preventDefault();
      else if (!onButton(event)) options.onTap(inside(event));
    },
    { signal, capture: true },
  );
  container.addEventListener(
    "pointermove",
    (event) => {
      if (event.pointerType !== "mouse") return;
      options.onPoint(held || onButton(event) ? undefined : inside(event));
    },
    { signal },
  );
  container.addEventListener("pointerleave", () => options.onPoint(undefined), { signal });

  // Two fingers move and zoom the map.
  let first: Point | undefined;
  let pinch: { at: Point; apart: number } | undefined;
  const between = ([a, b]: TouchList) => ({
    at: inside({ clientX: (a!.clientX + b!.clientX) / 2, clientY: (a!.clientY + b!.clientY) / 2 }),
    apart: Math.max(1, Math.hypot(a!.clientX - b!.clientX, a!.clientY - b!.clientY)),
  });
  const touched = ({ touches }: TouchEvent) => {
    first = touches.length === 1 ? { x: touches[0]!.clientX, y: touches[0]!.clientY } : undefined;
    pinch = touches.length === 2 ? between(touches) : undefined;
  };
  for (const type of ["touchstart", "touchend", "touchcancel"] as const)
    container.addEventListener(type, touched, { signal, passive: true });
  container.addEventListener(
    "touchmove",
    (event) => {
      if (pinch && event.touches.length === 2) {
        // The browser has started to scroll the page, so the fingers are its own.
        if (!event.cancelable) return;
        event.preventDefault();
        const next = between(event.touches);
        options.onPinch(pinch.at, next.at, next.apart / pinch.apart);
        pinch = next;
      } else if (first && options.grip === "map") {
        event.preventDefault();
        const to = { x: event.touches[0]!.clientX, y: event.touches[0]!.clientY };
        const by = { x: to.x - first.x, y: to.y - first.y };
        if (!dragged && Math.hypot(by.x, by.y) < 6) return;
        dragged = true;
        first = to;
        options.onDrag(by);
      } else if (first) {
        const [x, y] = [event.touches[0]!.clientX - first.x, event.touches[0]!.clientY - first.y];
        if (Math.abs(x) > 40 && Math.abs(x) > 2 * Math.abs(y)) options.onVain();
      }
    },
    { signal, passive: false },
  );

  // Browsers report a pinch on a trackpad as a wheel with Ctrl. A plain wheel scrolls the page.
  container.addEventListener(
    "wheel",
    (event) => {
      if (options.grip === "page" && !event.ctrlKey && !event.metaKey) return;
      event.preventDefault();
      const pixels =
        event.deltaMode === WheelEvent.DOM_DELTA_LINE ? event.deltaY * 20 : event.deltaY;
      options.onHold();
      // A wheel turns in steps of about 100 pixels, and a pinch on a trackpad in many small ones.
      const share = event.ctrlKey || event.metaKey ? 0.01 : 0.004;
      options.onWheel(inside(event), -Math.max(-60, Math.min(60, pixels)) * share);
    },
    { signal, passive: false },
  );
  // Safari on a Mac reports the same pinch with events of its own. On a phone the fingers do.
  let scale = 1;
  container.addEventListener(
    "gesturestart",
    (event) => {
      event.preventDefault();
      scale = 1;
    },
    { signal },
  );
  container.addEventListener(
    "gesturechange",
    (event) => {
      event.preventDefault();
      if (pinch) return;
      const gesture = event as MouseEvent & { scale: number };
      options.onWheel(inside(gesture), Math.log2(gesture.scale / scale));
      scale = gesture.scale;
    },
    { signal },
  );

  container.addEventListener(
    "dblclick",
    (event) => {
      if (onButton(event)) return;
      options.onStep(event.shiftKey ? -1 : 1, inside(event));
    },
    { signal },
  );
  container.addEventListener(
    "keydown",
    (event) => {
      if (event.ctrlKey || event.metaKey || event.altKey) return;
      const steps = ({ "+": 1, "=": 1, "-": -1 } as const)[event.key];
      const arrow = arrows[event.key];
      if (steps) options.onStep(steps);
      else if (arrow) options.onArrow(arrow);
      else return;
      event.preventDefault();
    },
    { signal },
  );

  return () => gone.abort();
}
