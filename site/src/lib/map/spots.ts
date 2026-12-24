// The map of an item page: numbered places, a dot for each spot, and the names of places nearby.
import { height, mapImage, width, type Area } from "./area.ts";
import { fitting, middle, scaleOf, type Point, type Size, type View } from "./camera.ts";
import { meet, visibilityAt } from "./labels.ts";
import {
  colourOf,
  dots,
  loadPicture,
  paths,
  picture,
  type Colour,
  type Dot as Mark,
} from "./layers.ts";
import { spread } from "./spread.ts";
import { mountStage, type Moment } from "./stage.ts";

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
interface Options {
  container: HTMLElement;
  image: string;
  names: { name: string; x: number; y: number }[];
  onPick: (number: number) => void;
  /** The reader dragged in a way that moves nothing. */
  onVain: () => void;
  onZoom: Parameters<typeof mountStage>[0]["onZoom"];
  onLost: () => void;
}

/** The part of the game's world that holds anything to find. */
const world: Area = { west: -900, east: 450, south: -1400, north: 400 };
/** What the map shows before it knows any spot. */
const start: Area = { west: -400, east: 60, south: -1200, north: -900 };

/** The width of a pin with its outline. SpotMap.svelte draws it. */
const pinSize = 28;

const grid: [x: number, y: number][][] = [
  ...Array.from({ length: width(world) / 100 + 1 }, (_, at): [number, number][] => {
    const x = world.west + at * 100;
    return [
      [x, world.south],
      [x, world.north],
    ];
  }),
  ...Array.from({ length: height(world) / 100 + 1 }, (_, at): [number, number][] => {
    const y = world.south + at * 100;
    return [
      [world.west, y],
      [world.east, y],
    ];
  }),
];

const around = (spots: readonly Point[]): Area => ({
  west: Math.min(...spots.map(({ x }) => x)),
  east: Math.max(...spots.map(({ x }) => x)),
  south: Math.min(...spots.map(({ y }) => y)),
  north: Math.max(...spots.map(({ y }) => y)),
});
const holds = (outer: Area, inner: Area) =>
  outer.west <= inner.west &&
  outer.east >= inner.east &&
  outer.south <= inner.south &&
  outer.north >= inner.north;

const place = (element: HTMLElement, { x, y }: Point) =>
  (element.style.transform = `translate(${x}px, ${y}px) translate(-50%, -50%)`);

export async function mountSpots(options: Options) {
  const { container } = options;
  const image = await loadPicture(options.image);
  const colour = (name: string, alpha = 255): Colour => {
    const [red, green, blue] = colourOf(container, name);
    return [red, green, blue, alpha];
  };
  const [ink, edge, squares] = [colour("--ink"), colour("--ground-deep"), colour("--line", 153)];
  const [sure, unsure] = [colour("--tone-blossom"), colour("--ink-soft")];

  const names = options.names.map(({ name, x, y }) => {
    const element = document.createElement("span");
    element.className = "map-name";
    element.textContent = name;
    container.append(element);
    return { element, x, y };
  });
  let pins: (Numbered & { button: HTMLElement })[] = [];
  let marks: Mark[] = [];
  let shown = start;

  /** The view with every mark. The buttons lie along the right side. */
  function home(size: Size): View {
    // Off the picture only the names around a mark tell where it is.
    const most = holds(mapImage, shown) ? 1 : -1;
    const margin = { width: 110, height: 68 };
    const zoom = Math.max(fitting(world, size), Math.min(most, fitting(shown, size, margin)));
    const { x, y } = middle(shown);
    return { x: x + 21 / scaleOf(zoom), y, zoom };
  }

  /** Keeps the pins apart, ties each to its spot and shows the names that have room. */
  function draw({ at, under, size }: Moment) {
    const free = spread(pins.map(at), pinSize + 3);
    const taken = free.map(({ x, y }) => ({
      left: x - pinSize / 2,
      right: x + pinSize / 2,
      top: y - pinSize / 2,
      bottom: y + pinSize / 2,
    }));
    // The buttons of the map lie in its upper right corner.
    taken.push({ left: size.width - 60, right: size.width, top: 0, bottom: 170 });
    for (const [index, { button }] of pins.entries()) {
      place(button, free[index]!);
      const shown = visibilityAt(free[index]!, pinSize / 2, size);
      button.style.opacity = `${shown}`;
      button.style.pointerEvents = shown < 0.5 ? "none" : "";
    }
    for (const { element, x, y } of names) {
      const middle = at({ x, y });
      const [w, h] = [element.offsetWidth / 2, element.offsetHeight / 2];
      const box = {
        left: middle.x - w,
        right: middle.x + w,
        top: middle.y - h,
        bottom: middle.y + h,
      };
      const clear =
        box.left > 4 &&
        box.right < size.width - 4 &&
        box.top > 4 &&
        box.bottom < size.height - 4 &&
        !taken.some((other) => meet(box, other, 3));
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
    return [
      paths("grid", grid, squares, 1),
      picture("ground", image, mapImage),
      paths("ties", ties, ink, 2),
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
    onLost: options.onLost,
  });
  await stage.ready;

  return {
    ...stage,
    show(next: Numbered[], spots: Dot[]) {
      for (const { button } of pins) button.remove();
      marks = spots.map(({ x, y, certain }) => ({
        x,
        y,
        radius: certain ? 5 : 4,
        fill: certain ? sure : unsure,
      }));
      pins = next.map((pin) => {
        const button = document.createElement("button");
        button.type = "button";
        button.className = "map-number";
        button.textContent = String(pin.number);
        button.setAttribute("aria-label", `${pin.number}: ${pin.name}`);
        button.addEventListener("click", () => options.onPick(pin.number));
        button.addEventListener("focus", () => {
          if (button.matches(":focus-visible")) stage.reveal(pin);
        });
        container.append(button);
        return { ...pin, button };
      });
      const all: Point[] = next.length > 0 ? next : spots;
      shown = all.length ? around(all) : mapImage;
      stage.start();
    },
    /** Moves to a number of the table. */
    go(number: number) {
      const pin = pins.find((candidate) => candidate.number === number);
      if (!pin) return;
      for (const { button } of pins) button.classList.toggle("picked", button === pin.button);
      stage.goTo(pin, 0.8);
    },
    destroy() {
      stage.destroy();
      for (const { button } of pins) button.remove();
      for (const { element } of names) element.remove();
    },
  };
}
export type SpotMap = Awaited<ReturnType<typeof mountSpots>>;
