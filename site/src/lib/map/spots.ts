// The map of a quest page: numbered steps, a dot for each spot, and the names of places nearby.
import type { WorldMap } from "../../../../pipeline/src/map/world.ts";
import type { Area } from "./area.ts";
import { fitting, middle, scaleOf, type Point, type Size, type View } from "./camera.ts";
import { glow } from "./glow.ts";
import { meet, visibilityAt } from "./labels.ts";
import { colourOf, dots, dotted, paths, picture, type Colour, type Dot as Mark } from "./layers.ts";
import type { GroundName } from "./place.ts";
import { spread } from "./spread.ts";
import { mountStage, type Moment } from "./stage.ts";
import { tilesOf } from "./tiles.ts";

export interface Numbered {
  /** Such as `3`, or `3a` for one of the ways within a step. */
  label: string;
  name: string;
  x: number;
  y: number;
  /** The custom property with the color of its ending. */
  tone?: string | undefined;
}
/** A way that is hard to find. */
export interface Path {
  points: [x: number, y: number][];
  /** The custom property with its color. */
  tone: string;
}
export interface Dot {
  x: number;
  y: number;
  tone?: string | undefined;
}
interface Options {
  container: HTMLElement;
  map: WorldMap;
  tileUrl: (tile: string) => string;
  names: GroundName[];
  onPick: (label: string) => void;
  /** The reader dragged in a way that moves nothing. */
  onVain: () => void;
  onZoom: Parameters<typeof mountStage>[0]["onZoom"];
  onLost: () => void;
}

/** The width of a pin with its outline. SpotMap.svelte draws it. */
const pinSize = 28;

/** So much closer than at first, in steps of the zoom, the names of small places come. */
const CLOSER = 0.5;

const around = (spots: readonly Point[]): Area => ({
  west: Math.min(...spots.map(({ x }) => x)),
  east: Math.max(...spots.map(({ x }) => x)),
  south: Math.min(...spots.map(({ y }) => y)),
  north: Math.max(...spots.map(({ y }) => y)),
});
const place = (element: HTMLElement, { x, y }: Point) =>
  (element.style.transform = `translate(${x}px, ${y}px) translate(-50%, -50%)`);

export async function mountSpots(options: Options) {
  const { container, map } = options;
  const light = await glow(
    map,
    options.tileUrl,
    getComputedStyle(container).getPropertyValue("--shallows").trim(),
  );
  const tiles = tilesOf(map, options.tileUrl, () => stage.refresh());
  await tiles.ready;
  const world: Area = {
    west: map.west - 100,
    east: map.east + 100,
    south: map.south - 100,
    north: map.north + 100,
  };
  const colour = (name: string, alpha = 255): Colour => {
    const [red, green, blue] = colourOf(container, name);
    return [red, green, blue, alpha];
  };
  const [red, green, blue] = colour("--ink");
  const edge = colour("--ground-deep");
  const fill = colour("--tone-blossom");

  const names = options.names.map(({ name, x, y, isMain }) => {
    const element = document.createElement("span");
    element.className = "map-name";
    element.textContent = name;
    container.append(element);
    return { element, x, y, isMain };
  });
  let pins: (Numbered & { button: HTMLElement })[] = [];
  /** The buttons of the map lie in its upper right corner. */
  const corner = ({ width }: Size) => ({ left: width - 60, right: width, top: 0, bottom: 170 });
  let marks: Mark[] = [];
  let ways: { points: [x: number, y: number][]; fill: Colour }[] = [];
  /** The dots along the ways, which keep their distance at every zoom. */
  let along: { scale: number; dots: Mark[] } = { scale: 0, dots: [] };
  let shown: Area = map;

  /** The view with every mark. The buttons lie along the right side. */
  function home(size: Size): View {
    const margin = { width: 110, height: 68 };
    const zoom = Math.max(fitting(world, size), Math.min(0.6, fitting(shown, size, margin)));
    const { x, y } = middle(shown);
    return { x: x + 21 / scaleOf(zoom), y, zoom };
  }

  /** Keeps the pins apart, ties each to its spot and shows the names that have room. */
  function draw(moment: Moment) {
    const { at, under, size, still } = moment;
    const free = spread(pins.map(at), pinSize + 3);
    const taken = free.map(({ x, y }) => ({
      left: x - pinSize / 2,
      right: x + pinSize / 2,
      top: y - pinSize / 2,
      bottom: y + pinSize / 2,
    }));
    if (still) taken.push(corner(size));
    const seen = free.map((spot) => visibilityAt(spot, pinSize / 2, size));
    for (const [index, { button }] of pins.entries()) {
      place(button, free[index]!);
      const shown = seen[index]!;
      button.style.opacity = `${shown}`;
      button.style.pointerEvents = shown < 0.5 ? "none" : "";
    }
    const isClose = moment.view.zoom >= home(size).zoom + CLOSER;
    for (const { element, x, y, isMain } of names) {
      const middle = at({ x, y });
      const [w, h] = [element.offsetWidth / 2, element.offsetHeight / 2];
      const box = {
        left: middle.x - w,
        right: middle.x + w,
        top: middle.y - h,
        bottom: middle.y + h,
      };
      // While the map moves, its edge and its buttons cut a name instead of taking it away.
      const isWhole =
        box.left > 4 && box.right < size.width - 4 && box.top > 4 && box.bottom < size.height - 4;
      const clear =
        (isMain || isClose) &&
        (isWhole || !still) &&
        !taken.some((other) => meet(box, other, 2 * h));
      place(element, middle);
      element.style.visibility = clear ? "visible" : "hidden";
      if (clear) taken.push(box);
    }
    const ties = pins.map((pin, index): [number, number][] => {
      const { x, y } = under(free[index]!);
      return [
        [pin.x, pin.y],
        [x, y],
      ];
    });
    const { scale } = moment;
    if (scale !== along.scale)
      along = { scale, dots: ways.flatMap(({ points, fill }) => dotted(points, fill, scale)) };
    return [
      ...(light ? [picture("glow", light.image, light.area)] : []),
      ...tiles.layers(moment),
      paths("casing", ways.map(({ points }) => points), edge, 7), // prettier-ignore
      dots("ways", along.dots),
      // A pin fades at the edge, and its tie goes with it.
      paths("ties", ties, (_, { index }) => [red, green, blue, 255 * seen[index]!], 2),
      dots("spots", marks, edge),
    ];
  }

  const stage = mountStage({
    container,
    within: world,
    home,
    farthest: world,
    maxZoom: 2.5,
    step: 0.8,
    draw,
    onZoom: options.onZoom,
    onVain: options.onVain,
    grip: "page",
    hold: "pane",
    onLost: options.onLost,
  });
  await stage.ready;

  return {
    ...stage,
    show(next: Numbered[], spots: Dot[], found: Path[] = []) {
      for (const { button } of pins) button.remove();
      marks = spots.map(({ x, y, tone }) => ({
        x,
        y,
        radius: 5,
        fill: tone ? colour(tone) : fill,
      }));
      ways = found.map(({ points, tone }) => ({ points, fill: colour(tone) }));
      along = { scale: 0, dots: [] };
      pins = next.map((pin) => {
        const button = document.createElement("button");
        button.type = "button";
        button.className = "map-number";
        button.textContent = pin.label;
        if (pin.tone) button.style.setProperty("--tone", `var(${pin.tone})`);
        button.setAttribute("aria-label", `${pin.label}: ${pin.name}`);
        button.addEventListener("click", () => options.onPick(pin.label));
        button.addEventListener("focus", () => {
          if (button.matches(":focus-visible")) stage.reveal(pin);
        });
        container.append(button);
        return { ...pin, button };
      });
      const all: Point[] = next.length > 0 ? next : spots;
      shown = all.length ? around(all) : map;
      stage.start();
    },
    /** Marks a number of the table, and moves there when it is out of sight. */
    go(label: string) {
      const pin = pins.find((candidate) => candidate.label === label);
      if (!pin) return;
      for (const { button, label: own } of pins) button.classList.toggle("picked", own === label);
      const { clientWidth: width, clientHeight: height } = container;
      if (!stage.sees(pin, corner({ width, height }))) stage.goTo(pin, 0.8);
    },
    destroy() {
      stage.destroy();
      for (const { button } of pins) button.remove();
      for (const { element } of names) element.remove();
    },
  };
}
export type SpotMap = Awaited<ReturnType<typeof mountSpots>>;
