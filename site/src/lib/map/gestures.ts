import type { LatLng, Map } from "leaflet";

interface Options {
  /** The reader has zoomed. */
  onZoom: () => void;
  /** One step closer or away, from a key or a double click, which names its spot. */
  zoomBy: (steps: 1 | -1, around?: LatLng) => void;
  /** The reader dragged sideways with one finger, which moves neither the map nor the page. */
  onVain: () => void;
}

/** Zooms with a pinch or with Ctrl and the wheel, and leaves everything else to the page. */
export function zoomWithGestures(map: Map, touch: boolean, options: Options) {
  const container = map.getContainer();
  const zoomAt = (event: MouseEvent, zoom: number) => {
    options.onZoom();
    map.setZoomAround(map.mouseEventToContainerPoint(event), zoom, { animate: false });
  };
  // Leaflet would answer these with movements of its own. It listens on the same element, but later.
  container.addEventListener(
    "keydown",
    (event) => {
      const steps = ({ "+": 1, "=": 1, "-": -1 } as const)[event.key];
      if (!steps || event.ctrlKey || event.metaKey || event.altKey) return;
      event.preventDefault();
      event.stopImmediatePropagation();
      options.zoomBy(steps);
    },
    true,
  );
  container.addEventListener(
    "dblclick",
    (event) => {
      event.stopImmediatePropagation();
      options.zoomBy(event.shiftKey ? -1 : 1, map.mouseEventToLatLng(event));
    },
    true,
  );
  // Browsers report a pinch on a trackpad as a wheel with Ctrl. A plain wheel scrolls the page.
  container.addEventListener(
    "wheel",
    (event) => {
      if (!event.ctrlKey && !event.metaKey) return;
      event.preventDefault();
      const pixels =
        event.deltaMode === WheelEvent.DOM_DELTA_LINE ? event.deltaY * 20 : event.deltaY;
      zoomAt(event, map.getZoom() - Math.max(-60, Math.min(60, pixels)) * 0.01);
    },
    { passive: false },
  );
  if (touch) {
    let from = { x: 0, y: 0 };
    container.addEventListener(
      "touchstart",
      ({ touches: [touch] }) => {
        if (touch) from = { x: touch.clientX, y: touch.clientY };
      },
      { passive: true },
    );
    container.addEventListener(
      "touchmove",
      ({ touches }) => {
        if (touches.length > 1) return options.onZoom();
        const [x, y] = [touches[0]!.clientX - from.x, touches[0]!.clientY - from.y];
        if (Math.abs(x) > 40 && Math.abs(x) > 2 * Math.abs(y)) options.onVain();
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
}
