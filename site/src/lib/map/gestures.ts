import type { Map } from "leaflet";

interface Options {
  /** The reader has zoomed. */
  onZoom: () => void;
  /** The reader tried to zoom or drag in a way that scrolls the page instead. */
  onPageScroll: () => void;
}

/** Zooms with a pinch or with Ctrl and the wheel, and leaves everything else to the page. */
export function zoomWithGestures(map: Map, touch: boolean, options: Options) {
  const container = map.getContainer();
  const zoomAt = (event: MouseEvent, zoom: number) => {
    options.onZoom();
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
        else options.onZoom();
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
