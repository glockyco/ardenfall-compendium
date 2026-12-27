// Every map of the site stands on this stage. deck.gl draws the picture, the lines and the marks on one
// canvas, and names and buttons are HTML above it. Both are placed from one view in one step, so they
// can't part. A world of tiles is a TileLayer among the layers, thousands of marks are one layer, and the
// edge of the playable area is a path.
import { Deck, OrthographicView, type Layer } from "@deck.gl/core";
import { NoGraphics } from "./graphics.ts";
import type { Area } from "./area.ts";
import {
  fitting,
  holding,
  limited,
  scaleOf,
  toGame,
  toPane,
  type Point,
  type Size,
  type View,
} from "./camera.ts";
import { flights, straight, type Way } from "./flight.ts";
import { watchGestures } from "./gestures.ts";
import type { Box } from "./labels.ts";

/** One moment of the map. */
export interface Moment {
  /** Where a spot of the game stands in the pane, in pixels. */
  at: (spot: Point) => Point;
  /** The spot of the game under a point of the pane. */
  under: (at: Point) => Point;
  size: Size;
  /** Pixels for each unit of the game. */
  scale: number;
  /** The movement is over. */
  still: boolean;
  view: View;
}

interface Options {
  /** Holds the names and buttons. The canvas goes below them. */
  container: HTMLElement;
  /** The pane never leaves this area, or its middle doesn't, as `camera.ts` says. */
  within: Area;
  hold: "pane" | "middle";
  /** The view with everything that matters, which the map shows first and again on demand. */
  home: (size: Size) => View;
  /** What the map shows until the reader moves it, where that isn't everything. */
  start?: (size: Size) => View;
  /** The area that fills the pane at the lowest zoom. Without it, that is the first view. */
  farthest?: Area;
  maxZoom: number;
  /** How many zoom levels a button, a key or a double click changes. */
  step: number;
  /** Places the HTML and returns what the canvas shows at the same moment, from the ground up. */
  draw: (moment: Moment) => Layer[];
  onZoom: (limits: { canZoomIn: boolean; canZoomOut: boolean }) => void;
  onVain: () => void;
  /** Who a plain wheel and a single finger belong to, as `gestures.ts` says. */
  grip: "page" | "map";
  /** The spot of the game that the buttons and keys keep in its place when they zoom. Without it, the middle. */
  anchor?: () => Point | undefined;
  onTap?: (at: Point, moment: Moment) => void;
  onPoint?: (at: Point | undefined, moment: Moment) => void;
  /** The view of the address that the reader came with. */
  first?: View | undefined;
  /** The browser can't draw the map any longer. */
  onLost: () => void;
}

/**
 * Whether the browser draws WebGL on this canvas. deck.gl reports a missing one, but also throws it at the
 * page. deck.gl goes on with the context made here, so the options are the ones it would ask for. A second
 * canvas for the question isn't safe: Firefox at times refuses a context right after another was dropped.
 */
const hasGraphics = (canvas: HTMLCanvasElement) =>
  canvas.getContext("webgl2", {
    preserveDrawingBuffer: true,
    powerPreference: "high-performance",
  }) !== null;

/**
 * `setProps` keeps new layers for deck.gl's next frame, and `redraw` would show the old ones in the new view.
 * Ground that has only just come into sight would then be missing for a frame.
 */
class PromptDeck extends Deck<OrthographicView> {
  /** Draws the layers that were set last, at once. */
  drawNow() {
    this.layerManager?.updateLayers();
    this.redraw("view");
  }
}

/** Throws, or lets `ready` fail, when the browser can't draw. The page keeps what it showed before. */
export function mountStage(options: Options) {
  const canvas = document.createElement("canvas");
  if (!hasGraphics(canvas)) throw new NoGraphics();
  const { container } = options;
  // deck.gl adds elements of its own beside the canvas, so both get a box below the names and buttons.
  const ground = document.createElement("div");
  ground.setAttribute("aria-hidden", "true");
  ground.className = "ground";
  ground.style.isolation = "isolate";
  ground.append(canvas);
  container.prepend(ground);

  let size: Size = { width: container.clientWidth, height: container.clientHeight };
  // Until deck.gl has measured the canvas, it draws at the size it finds.
  canvas.style.cssText = "position: absolute; width: 100%; height: 100%";
  canvas.width = Math.round(size.width * devicePixelRatio);
  canvas.height = Math.round(size.height * devicePixelRatio);
  /** What the map shows for a size, until the reader moves it. */
  const begins = options.start ?? options.home;
  let aim: ((size: Size) => View) | undefined = options.first ? undefined : begins;
  let view = options.first ?? begins(size);
  /** Where the arrow keys lead. The map follows softly. */
  let goal: View | undefined;
  let ready = false;
  let frame = 0;
  let resting = 0;
  let begin: () => void;
  let fail: (error: Error) => void;
  const started = new Promise<void>((resolve, reject) => ([begin, fail] = [resolve, reject]));
  let still = true;

  const limits = () => {
    const home = options.home(size);
    const minZoom = options.farthest ? fitting(options.farthest, size) : home.zoom;
    return { within: options.within, hold: options.hold, home, minZoom, maxZoom: options.maxZoom };
  };

  const deck = new PromptDeck({
    canvas,
    views: new OrthographicView({ flipY: false }),
    viewState: { target: [view.x, view.y], zoom: view.zoom },
    layers: [],
    // gestures.ts moves the map, and the page keeps a single finger.
    controller: false,
    touchAction: options.grip === "page" ? "pan-x pan-y" : "none",
    getCursor: () => "inherit",
    onLoad: () => {
      // The keys belong to the container.
      canvas.removeAttribute("tabindex");
      view = limited(view, size, limits());
      ready = true;
      draw();
      begin();
    },
    onResize: resize,
    onError: (error, layer) => {
      if (layer) console.error(error);
      else if (!ready) {
        destroy();
        fail(error);
      }
    },
  });
  canvas.addEventListener("webglcontextlost", () => ready && options.onLost());

  function momentOf(): Moment {
    const [now, box] = [view, size];
    return {
      at: (spot) => toPane(now, box, spot),
      under: (at) => toGame(now, box, at),
      size: box,
      scale: scaleOf(now.zoom),
      still,
      view: now,
    };
  }

  /** Draws the canvas and places the HTML in one step. */
  function draw() {
    cancelAnimationFrame(frame);
    frame = 0;
    if (!ready) return;
    const now = view;
    const layers = options.draw(momentOf());
    deck.setProps({ viewState: { target: [now.x, now.y], zoom: now.zoom }, layers });
    deck.drawNow();
    const { minZoom, maxZoom } = limits();
    options.onZoom({
      canZoomIn: now.zoom < maxZoom - 0.01,
      canZoomOut: now.zoom > minZoom + 0.01,
    });
  }
  const drawSoon = () => (frame ||= requestAnimationFrame(draw));

  /**
   * Shows a view. A pinch is many small movements, so the names wait until it is over. `isLast` says that no
   * other follows.
   */
  function show(next: View, isLast = false) {
    view = next;
    still = isLast;
    clearTimeout(resting);
    if (isLast) return;
    resting = window.setTimeout(() => {
      still = true;
      draw();
    }, 140);
  }

  const flight = flights((next, isLast) => {
    show(next, isLast);
    draw();
  });

  function resize(next: Size) {
    if (next.width === size.width && next.height === size.height) return;
    // Whatever is on its way arrives, because the way was made for the old size.
    flight.land();
    goal = undefined;
    size = { width: next.width, height: next.height };
    view = aim ? aim(size) : limited(view, size, limits());
    still = true;
    draw();
  }

  /** The reader moves the map from here on. */
  function takeOver() {
    aim = undefined;
    halt();
  }
  /** Stops where the map is. */
  function halt() {
    goal = undefined;
    flight.stop();
  }

  /**
   * The way that changes the zoom and keeps the spot under a point of the pane in its place. The steps count from
   * `start`, which is another zoom than the one that shows while the map still moves.
   */
  function zooming(steps: number, at: Point, start = view.zoom): Way {
    const [from, spot, rules] = [view, toGame(view, size, at), limits()];
    const to = limited({ ...from, zoom: start + steps }, size, rules).zoom;
    return (share) =>
      limited(holding(spot, at, size, from.zoom + (to - from.zoom) * share), size, rules);
  }
  function centre(): Point {
    const spot = options.anchor?.();
    const at = spot && toPane(view, size, spot);
    const isIn = at && at.x > 0 && at.y > 0 && at.x < size.width && at.y < size.height;
    return isIn ? at : { x: size.width / 2, y: size.height / 2 };
  }
  /** One step closer or away. A press during the last step adds to it, or quick presses would swallow each other. */
  function step(steps: number, at = centre()) {
    const start = flight.end()?.zoom;
    takeOver();
    flight.fly(zooming(steps * options.step, at, start));
  }

  let followed = 0;
  function follow(now: number) {
    if (!goal) return;
    const share = 1 - Math.exp((followed - now) / 70);
    followed = now;
    const near = Math.hypot(goal.x - view.x, goal.y - view.y) * scaleOf(view.zoom) < 0.5;
    show(near ? goal : straight(view, goal)(share), near);
    if (near) goal = undefined;
    else requestAnimationFrame(follow);
    draw();
  }
  /** Moves the view by pixels, softly, also while a key stays down. */
  function nudge(by: Point) {
    const [from, running] = [goal ?? view, goal !== undefined];
    takeOver();
    const scale = scaleOf(from.zoom);
    const next = { x: from.x + by.x / scale, y: from.y - by.y / scale, zoom: from.zoom };
    const to = limited(next, size, limits());
    if (flight.isReduced()) {
      show(to, true);
      drawSoon();
      return;
    }
    goal = to;
    if (running) return;
    followed = performance.now();
    requestAnimationFrame(follow);
  }

  let { grip } = options;
  const unwatch = watchGestures(container, {
    get grip() {
      return grip;
    },
    onTap: (at) => ready && options.onTap?.(at, momentOf()),
    onPoint: (at) => ready && options.onPoint?.(at, momentOf()),
    onHold: halt,
    onDrag({ x, y }) {
      takeOver();
      const scale = scaleOf(view.zoom);
      show(limited({ ...view, x: view.x - x / scale, y: view.y + y / scale }, size, limits()));
      drawSoon();
    },
    onPinch(from, to, scale) {
      takeOver();
      const rules = limits();
      const spot = toGame(view, size, from);
      const { zoom } = limited({ ...view, zoom: view.zoom + Math.log2(scale) }, size, rules);
      show(limited(holding(spot, to, size, zoom), size, rules));
      drawSoon();
    },
    onWheel(at, steps) {
      takeOver();
      show(zooming(steps, at)(1));
      drawSoon();
    },
    onStep: (steps, at) => step(steps, at),
    onArrow: nudge,
    onVain: options.onVain,
  });

  return {
    ready: started,
    /** Whom a single finger and a plain wheel move from now on. A map over the whole page has them for itself. */
    grab(by: "page" | "map") {
      grip = by;
      canvas.style.touchAction = by === "page" ? "pan-x pan-y" : "none";
    },
    zoomIn: () => step(1),
    zoomOut: () => step(-1),
    /** Shows the first view again. */
    reset: () => aimAt(options.home),
    aimAt,
    view: () => view,
    /** Whether the map shows anything else than its first view. */
    isMoved: () => aim !== begins && aim !== options.home,
    sees,
    /** Moves a spot into the middle, at least as close as `zoom`. */
    goTo: (spot: Point, zoom: number) =>
      aimAt(() => ({ x: spot.x, y: spot.y, zoom: Math.max(view.zoom, zoom) })),
    /** Shows the first view at once, for example because it holds something else now. */
    start() {
      halt();
      aim = begins;
      view = aim(size);
      still = true;
      draw();
    },
    /** Shows a view at once. */
    jump(next: View) {
      halt();
      aim = undefined;
      view = limited(next, size, limits());
      still = true;
      draw();
    },
    /** Brings a spot into the pane that lies outside it, for example because its link has the focus. */
    reveal(spot: Point) {
      if (sees(spot)) return;
      const { x, y } = toPane(view, size, spot);
      const out = (value: number, room: number, edge: number) =>
        value < edge ? value - edge : value > room - edge ? value - room + edge : 0;
      nudge({ x: out(x, size.width, 80), y: out(y, size.height, 60) });
    },
    /** Draws again because something other than the view has changed. */
    refresh: drawSoon,
    destroy,
  };

  function destroy() {
    ready = false;
    goal = undefined;
    flight.stop();
    cancelAnimationFrame(frame);
    clearTimeout(resting);
    unwatch();
    deck.finalize();
    ground.remove();
  }

  /** Whether a mark at this spot shows as a whole and beside what lies `over` the map. */
  function sees(spot: Point, over?: Box) {
    const { x, y } = toPane(view, size, spot);
    if (over && x > over.left && x < over.right && y > over.top && y < over.bottom) return false;
    return Math.min(x, y, size.width - x, size.height - y) >= 36;
  }

  /**
   * Goes to what `next` shows, and keeps it when the pane changes its size. The way there is a flight, unless
   * the map `jumps`, because the reader has only just opened it.
   */
  function aimAt(next: (size: Size) => View, jumps = false) {
    halt();
    aim = next;
    flight.fly(straight(view, limited(next(size), size, limits())));
    if (jumps) flight.land();
  }
}

export type Stage = ReturnType<typeof mountStage>;
