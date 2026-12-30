// The map of a quest page: numbered steps, a dot for each spot, and the names of places nearby.
import type { WorldMap } from "../../../../pipeline/src/map/world.ts";
import { aroundSpots, type Area } from "./area.ts";
import { fitting, middle, scaleOf, type Point, type Size, type View } from "./camera.ts";
import { drawMarks, markSize, partOf, type MarkLook } from "./atlas.ts";
import { groundsOf, wholeOf, type Ground } from "./ground.ts";
import { placeNear, visibilityAt } from "./labels.ts";
import {
  colourOf,
  dots,
  dotted,
  paths,
  signs as icons,
  type Colour,
  type Dot as Mark,
} from "./layers.ts";
import type { GroundName, Inside } from "./place.ts";
import { labelsOf } from "./numbers.ts";
import { spread } from "./spread.ts";
import { mountStage, type Moment } from "./stage.ts";
import { closestOf } from "./tiles.ts";

export interface Numbered {
  /** Such as `3`, or `3a` for one of the ways within a step. Steps at one spot share a pin, such as `1, 3`. */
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
/** Something that a text names and that has no number, such as a whirlpool. */
export interface Sign {
  /** The id of its kind, such as `whirlpools`. */
  kind: string;
  x: number;
  y: number;
}
/** Everything that the map can show at one time. */
export interface ShownSpots {
  /** Without it, the world. */
  inside: Inside | undefined;
  pins: readonly Numbered[];
  dots: readonly Dot[];
  ways: readonly Path[];
  /** They keep the first view as it is, because some lie far from everything else. */
  signs: readonly Sign[];
  /** How many of the highest layers of an interior are gone. */
  lifted: number;
}
interface Options extends ShownSpots {
  container: HTMLElement;
  map: WorldMap;
  tileUrl: (tile: string) => string;
  names: GroundName[];
  /** How a way out of an interior and each kind of sign looks. */
  looks: readonly MarkLook[];
  onPick: (label: string) => void;
  /** The pin under the mouse or with the focus. */
  onPoint: (label: string | undefined) => void;
  /** The reader has pressed on ground that the levels of an interior show differently. */
  onStack: () => void;
  /** The reader dragged in a way that moves nothing. */
  onVain: () => void;
  onZoom: Parameters<typeof mountStage>[0]["onZoom"];
  onLost: () => void;
}

/** The width of a pin with its outline. SpotMap.svelte draws it. */
const pinSize = 28;

/** So much closer than at first, in steps of the zoom, the names of small places come. */
const CLOSER = 0.5;

const place = (element: HTMLElement, { x, y }: Point) =>
  (element.style.transform = `translate(${x}px, ${y}px) translate(-50%, -50%)`);

export async function mountSpots(options: Options) {
  const { container, map } = options;
  const css = (name: string) => getComputedStyle(container).getPropertyValue(name).trim();
  const groundFor = groundsOf(colourOf(container, "--beam"), map, options.tileUrl, css("--shallows"), () => stage.refresh()); // prettier-ignore
  let { inside, lifted } = options;
  let ground = await groundFor(inside);
  const reach = (): Area => {
    const [{ west, east, south, north }, margin] = [ground.area, inside ? 4 : 100];
    return {
      west: west - margin,
      east: east + margin,
      south: south - margin,
      north: north + margin,
    };
  };
  const colour = (name: string) => colourOf(container, name);
  const [red, green, blue] = colour("--ink");
  const edge = colour("--ground-deep");
  const fill = colour("--tone-blossom");

  /** A name with where it stood last, so that it doesn't jump while the map moves. */
  type Named = Omit<GroundName, "name"> & {
    element: HTMLElement;
    shift?: [number, number] | undefined;
  };
  const named = (all: readonly GroundName[]): Named[] =>
    all.map(({ name, x, y, isMain }) => {
      const element = document.createElement("span");
      element.className = "map-name";
      element.textContent = name;
      container.append(element);
      return { element, x, y, ...(isMain ? { isMain } : {}) };
    });
  let names = named(inside?.names ?? options.names);
  let pins: (Numbered & { button: HTMLElement })[] = [];
  /** The buttons of the map lie in its upper right corner. */
  const corner = ({ width }: Size) => ({ left: width - 60, right: width, top: 0, bottom: 170 });
  let marks: Mark[] = [];
  let ways: { points: [x: number, y: number][]; fill: Colour }[] = [];
  /** The dots along the ways, which keep their distance at every zoom. */
  let along: { scale: number; dots: Mark[] } = { scale: 0, dots: [] };
  let shown: Area = map;
  let signs: readonly Sign[] = [];
  const drawn = drawMarks(options.looks, css("--ground-deep"));

  /** The view with every mark. The buttons lie along the right side. */
  function home(size: Size): View {
    if (inside) return wholeOf(reach(), size, ground.hasStacks);
    const margin = { width: 110, height: 68 };
    const zoom = Math.max(fitting(reach(), size), Math.min(0.6, fitting(shown, size, margin)));
    const { x, y } = middle(shown);
    // Beside the buttons, as far as the first mark on the left keeps its distance from the edge.
    const free = (size.width - (shown.east - shown.west) * scaleOf(zoom)) / 2;
    const shift = Math.min(21, Math.max(0, free - 1.25 * pinSize));
    return { x: x + shift / scaleOf(zoom), y, zoom };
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
    for (const { x, y } of signs.map(at)) {
      const half = markSize / 2;
      taken.push({ left: x - half, right: x + half, top: y - half, bottom: y + half });
    }
    if (still) taken.push(corner(size));
    const seen = free.map((spot) => visibilityAt(spot, pinSize / 2, size));
    for (const [index, { button }] of pins.entries()) {
      place(button, free[index]!);
      const shown = seen[index]!;
      button.style.opacity = `${shown}`;
      button.style.pointerEvents = shown < 0.5 ? "none" : "";
    }
    const isClose = inside !== undefined || moment.view.zoom >= home(size).zoom + CLOSER;
    // While the map moves, its edge and its buttons cut a name instead of taking it away.
    const beyond = still ? -4 : 240;
    const pane = {
      left: -beyond,
      top: -beyond,
      right: size.width + beyond,
      bottom: size.height + beyond,
    };
    for (const own of names) {
      const { element, x, y, isMain } = own;
      const spot = at({ x, y });
      // The name of a way out stands below its mark.
      if (inside) spot.y += 26;
      const [width, height] = [element.offsetWidth, element.offsetHeight];
      const isIn =
        spot.x > pane.left && spot.y > pane.top && spot.x < pane.right && spot.y < pane.bottom;
      const shift =
        (isMain || isClose) && isIn
          ? placeNear({ ...spot, width, height }, { x: 72, y: 40 }, taken, pane, still ? undefined : own.shift) // prettier-ignore
          : undefined;
      own.shift = shift;
      element.style.visibility = shift ? "visible" : "hidden";
      if (!shift) continue;
      const middle = { x: spot.x + shift[0], y: spot.y + shift[1] };
      place(element, middle);
      const [left, top] = [middle.x - width / 2, middle.y - height / 2];
      // Between two names there is at least a line.
      taken.push({ left: left - height, right: left + width + height, top: top - height, bottom: top + 2 * height }); // prettier-ignore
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
      ...ground.layers(moment, lifted),
      paths("casing", ways.map(({ points }) => points), edge, 7), // prettier-ignore
      dots("ways", along.dots),
      icons(
        "doors",
        (inside?.names ?? []).map(({ x, y }) => ({ x, y, part: partOf("ways", false) })),
        drawn,
      ),
      icons("signs", signs.map(({ kind, x, y }) => ({ x, y, part: partOf(kind, false) })), drawn), // prettier-ignore
      // A pin fades at the edge, and its tie goes with it.
      paths("ties", ties, (_, { index }) => [red, green, blue, 255 * seen[index]!], 2),
      dots("spots", marks, edge),
    ];
  }

  /** Gives the pins of these labels a class, and takes it from all others. */
  function tell(kind: "picked" | "pointed", labels: readonly string[]) {
    for (const { button, label } of pins)
      button.classList.toggle(
        kind,
        labelsOf(label).some((own) => labels.includes(own)),
      );
  }

  const stage = mountStage({
    container,
    get within() {
      return reach();
    },
    home,
    get farthest() {
      return reach();
    },
    get maxZoom() {
      return inside ? 5.2 : closestOf(map);
    },
    step: 0.8,
    draw,
    onZoom: options.onZoom,
    onVain: options.onVain,
    onTap(press, { under }) {
      if (ground.isStack?.(under(press))) options.onStack();
    },
    onPoint(point, { under }) {
      container.style.cursor = point && ground.isStack?.(under(point)) ? "pointer" : "";
    },
    grip: "page",
    hold: "pane",
    onLost: options.onLost,
  });
  await stage.ready;
  let current: ShownSpots = options;
  let latest = current;
  let isShown = false;
  let isStarted = false;
  /** Where the reader has moved each ground, so that the way back leads there. */
  const views = new Map<Ground, View>();

  return {
    ...stage,
    async show(next: ShownSpots): Promise<void> {
      latest = next;
      const base = await groundFor(next.inside);
      if (latest !== next) return;
      const isSame =
        isShown &&
        base === ground &&
        JSON.stringify([next.pins, next.dots, next.ways, next.signs]) ===
          JSON.stringify([current.pins, current.dots, current.ways, current.signs]);
      [current, isShown, lifted] = [next, true, next.lifted];
      if (isSame) {
        stage.refresh();
        return;
      }
      if (base !== ground) {
        for (const { element } of names) element.remove();
        names = named(next.inside?.names ?? options.names);
        if (stage.isMoved()) views.set(ground, stage.view());
        else views.delete(ground);
      }
      const isSameGround = isStarted && base === ground;
      isStarted = true;
      const before = isSameGround ? undefined : views.get(base);
      [inside, ground] = [next.inside, base];
      for (const { button } of pins) button.remove();
      options.onPoint(undefined);
      marks = next.dots.map(({ x, y, tone }) => ({
        x,
        y,
        radius: 5,
        fill: tone ? colour(tone) : fill,
      }));
      ways = next.ways.map(({ points, tone }) => ({ points, fill: colour(tone) }));
      along = { scale: 0, dots: [] };
      signs = next.signs;
      pins = next.pins.map((pin) => {
        const button = document.createElement("button");
        button.type = "button";
        button.className = "map-number";
        button.textContent = pin.label;
        if (pin.tone) button.style.setProperty("--tone", `var(${pin.tone})`);
        button.setAttribute("aria-label", `${pin.label}: ${pin.name}`);
        button.addEventListener("click", () => options.onPick(pin.label));
        button.addEventListener("focus", () => {
          if (!button.matches(":focus-visible")) return;
          stage.reveal(pin);
          options.onPoint(pin.label);
        });
        button.addEventListener("pointerenter", ({ pointerType }) => {
          if (pointerType !== "touch") options.onPoint(pin.label);
        });
        for (const type of ["blur", "pointerleave"])
          button.addEventListener(type, () => options.onPoint(undefined));
        container.append(button);
        return { ...pin, button };
      });
      const all: readonly Point[] = next.pins.length > 0 ? next.pins : next.dots;
      shown = all.length ? aroundSpots(all) : map;
      if (isSameGround) stage.reset();
      else if (before) stage.jump(before);
      else stage.start();
    },
    /** Marks the number that the reader has chosen, without moving the map. */
    mark: (label: string | undefined) => tell("picked", label === undefined ? [] : [label]),
    /** Lets the numbers of the steps stand out that the reader points at. */
    point: (labels: readonly string[]) => tell("pointed", labels),
    /** Marks a number of the table, and moves there when it is out of sight. */
    go(label: string) {
      const pin = pins.find((candidate) => labelsOf(candidate.label).includes(label));
      if (!pin) return;
      tell("picked", [label]);
      const { clientWidth: width, clientHeight: height } = container;
      if (!stage.sees(pin, corner({ width, height }))) stage.goTo(pin, inside ? 2 : 0.8);
    },
    destroy() {
      stage.destroy();
      for (const { button } of pins) button.remove();
      for (const { element } of names) element.remove();
    },
  };
}
export type SpotMap = Awaited<ReturnType<typeof mountSpots>>;
