// The map of the guessing game: the mark of the player, and afterwards the way from it to the true place.
import type { WorldMap } from "../../../../pipeline/src/map/world.ts";
import { drawMarks, markSize, partOf, type MarkLook } from "./atlas.ts";
import type { Area } from "./area.ts";
import { fitting, middle, toPane, type Point, type Size, type View } from "./camera.ts";
import { groundsOf } from "./ground.ts";
import { placeAbove, placeNear, type Box } from "./labels.ts";
import { colourOf, dots, dotted, paths, signs } from "./layers.ts";
import type { GroundName } from "./place.ts";
import { mountStage, type Moment } from "./stage.ts";
import { closestOf } from "./tiles.ts";

interface Options {
  container: HTMLElement;
  map: WorldMap;
  tileUrl: (tile: string) => string;
  names: readonly GroundName[];
  /** How the mark of a place looks. */
  look: MarkLook;
  /** The small picture that travels to its place. */
  picture: HTMLElement;
  /** The player presses on a spot, or presses Enter for the one in the middle. */
  onMark: (spot: Point) => void;
  onZoom: Parameters<typeof mountStage>[0]["onZoom"];
  onVain: () => void;
  onLost: () => void;
}
/** Where a picture was taken. */
export interface Truth extends Point {
  name: string;
}

/** Around the marks of an answer, in pixels. */
const ROOM = { width: 200, height: 220 };
/** Closer than that, a place is only ground. */
const CLOSEST = 0.7;

const put = (element: HTMLElement, { x, y }: Point, more = "") =>
  (element.style.transform = `translate(${x}px, ${y}px) translate(-50%, -50%)${more}`);

export async function mountGuess(options: Options) {
  const { container, map, picture } = options;
  const css = (name: string) => getComputedStyle(container).getPropertyValue(name).trim();
  const beam = colourOf(container, "--beam");
  const ink = colourOf(container, "--ink");
  const edge = colourOf(container, "--ground-deep");
  const ground = await groundsOf(beam, map, options.tileUrl, css("--shallows"), () => stage.refresh())(undefined); // prettier-ignore
  const drawn = drawMarks([options.look], css("--ground-deep"));
  const nameOf = (text: string) => {
    const element = document.createElement("span");
    element.className = "map-name";
    element.textContent = text;
    container.append(element);
    return element;
  };
  const names = options.names.map(({ name, x, y, isMain }) => ({ name, x, y, isMain, element: nameOf(name), shift: undefined as [number, number] | undefined })); // prettier-ignore

  let mark: Point | undefined;
  let truth: Truth | undefined;
  let own: HTMLElement | undefined;
  let mine: HTMLElement | undefined;
  /** How far the picture has come, from 0 to 1. */
  let share = 0;
  let isThere = false;

  const reach: Area = { west: map.west - 60, east: map.east + 60, south: map.south - 60, north: map.north + 60 }; // prettier-ignore
  const home = (size: Size): View => ({ ...middle(map), zoom: fitting(map, size, { width: 24, height: 24 }) }); // prettier-ignore
  const headOf = (from: Point, to: Point): Point => ({ x: from.x + (to.x - from.x) * share, y: from.y + (to.y - from.y) * share }); // prettier-ignore
  /** The view that holds both ends of the way. */
  const around =
    (a: Point, b: Point, most: number) =>
    (size: Size): View => {
      const area = { west: Math.min(a.x, b.x), east: Math.max(a.x, b.x) + 0.01, south: Math.min(a.y, b.y), north: Math.max(a.y, b.y) + 0.01 }; // prettier-ignore
      return { ...middle(area), zoom: Math.max(home(size).zoom, Math.min(most, fitting(area, size, ROOM))) }; // prettier-ignore
    };

  function draw(moment: Moment) {
    const { at, size, scale } = moment;
    const around = (spot: Point, half: number): Box => ({ left: spot.x - half, right: spot.x + half, top: spot.y - half, bottom: spot.y + half }); // prettier-ignore
    const pane = { left: 6, top: 6, right: size.width - 6, bottom: size.height - 6 };
    const buttons = { left: size.width - 70, right: size.width, top: 0, bottom: 170 };
    const taken: Box[] = [buttons, ...(mark ? [around(at(mark), 14)] : [])];
    const head = mark && truth && headOf(mark, truth);
    if (head && !isThere) {
      const [width, height] = [picture.offsetWidth, picture.offsetHeight];
      const spot = at(head);
      put(picture, spot);
      taken.push({ left: spot.x - width / 2, right: spot.x + width / 2, top: spot.y - height / 2, bottom: spot.y + height / 2 }); // prettier-ignore
    }
    if (mark && truth && isThere) {
      const ends = [at(truth), at(mark)] as const;
      taken.push(around(ends[0], markSize / 2));
      for (const [i, element] of [own!, mine!].entries()) {
        const [spot, other] = [ends[i]!, ends[1 - i]!];
        const [width, height] = [element.offsetWidth, element.offsetHeight];
        // The way comes from one side, so the name stands on the other.
        const isAbove = i === 0 ? other.y > spot.y : other.y >= spot.y;
        const away = 16 + height / 2;
        const place = placeAbove(isAbove ? spot : { x: spot.x, y: spot.y + 2 * away }, { width, height }, away, pane, buttons, []); // prettier-ignore
        put(element, place);
        taken.push({ left: place.x - width / 2, right: place.x + width / 2, top: place.y - height / 2, bottom: place.y + height / 2 }); // prettier-ignore
      }
    }
    const isClose = !truth && moment.view.zoom >= home(size).zoom + 0.8;
    for (const each of names) {
      const { element, isMain, name } = each;
      const spot = at(each);
      const [width, height] = [element.offsetWidth, element.offsetHeight];
      const isIn = spot.x > pane.left && spot.y > pane.top && spot.x < pane.right && spot.y < pane.bottom; // prettier-ignore
      const isTold = isThere && truth?.name === name;
      each.shift = (isMain || isClose) && isIn && !isTold ? placeNear({ ...spot, width, height }, { x: 72, y: 40 }, taken, pane, each.shift) : undefined; // prettier-ignore
      element.style.visibility = each.shift ? "visible" : "hidden";
      if (!each.shift) continue;
      const middle = { x: spot.x + each.shift[0], y: spot.y + each.shift[1] };
      put(element, middle);
      taken.push({ left: middle.x - width / 2 - 10, right: middle.x + width / 2 + 10, top: middle.y - height, bottom: middle.y + height }); // prettier-ignore
    }
    const way: [number, number][] = mark && head ? [[mark.x, mark.y], [head.x, head.y]] : []; // prettier-ignore
    return [
      ...ground.layers(moment, 0),
      paths("casing", way.length > 0 ? [way] : [], edge, 7),
      dots("way", dotted(way, ink, scale)),
      signs("truth", truth && isThere ? [{ x: truth.x, y: truth.y, part: partOf(options.look.id) }] : [], drawn), // prettier-ignore
      dots("mark", mark ? [{ ...mark, radius: 9, fill: beam }] : [], edge),
    ];
  }

  const stage = mountStage({
    container,
    within: reach,
    hold: "middle",
    home,
    farthest: reach,
    maxZoom: closestOf(map),
    step: 0.8,
    draw,
    onZoom: options.onZoom,
    onVain: options.onVain,
    onTap: (press, { under }) => options.onMark(under(press)),
    grip: "page",
    onLost: options.onLost,
  });
  const press = (event: KeyboardEvent) => {
    if (event.key !== "Enter" || event.target !== container) return;
    event.preventDefault();
    options.onMark(stage.view());
  };
  container.addEventListener("keydown", press);
  await stage.ready;
  let frame = 0;

  return {
    ...stage,
    /** Shows the whole world without any mark. */
    clear() {
      cancelAnimationFrame(frame);
      own?.remove();
      mine?.remove();
      mark = truth = own = mine = undefined;
      [share, isThere] = [0, false];
      stage.start();
    },
    mark(spot: Point) {
      mark = spot;
      stage.refresh();
    },
    /**
     * Lets the picture travel from the mark to its true place. `onStep` hears how far it has come, from 0 to 1. With
     * `isThereAlready` the map shows the end at once.
     */
    travel(to: Truth, onStep: (share: number) => void, isThereAlready = false): Promise<void> {
      const from = mark!;
      truth = to;
      own = nameOf(to.name);
      mine = nameOf("Your mark");
      for (const element of [own, mine]) {
        element.classList.add("own");
        element.style.visibility = "hidden";
      }
      /** The view that the way needs. The map stands still while it holds both ends. */
      const isHeld = stage.sees(from) && stage.sees(to);
      const start = stage.view();
      const land = () => {
        cancelAnimationFrame(frame);
        [share, isThere] = [1, true];
        for (const element of [own!, mine!]) element.style.visibility = "visible";
        onStep(1);
        const { clientWidth: width, clientHeight: height } = container;
        const [a, b] = [from, to].map((spot) => toPane(start, { width, height }, spot));
        // Two marks that lie on each other show no way between them.
        if (!isHeld || Math.hypot(a!.x - b!.x, a!.y - b!.y) < 90)
          stage.aimAt(around(from, to, CLOSEST)); // prettier-ignore
        else stage.refresh();
      };
      if (isThereAlready || matchMedia("(prefers-reduced-motion: reduce)").matches) {
        land();
        return Promise.resolve();
      }
      const away = Math.hypot(to.x - from.x, to.y - from.y);
      const lasts = 900 + 1500 * Math.min(1, away / 700);
      return new Promise((done) => {
        let begin: number | undefined;
        const step = (now: number) => {
          begin ??= now;
          const t = Math.min(1, (now - begin) / lasts);
          share = t < 0.5 ? 2 * t ** 2 : 1 - (2 - 2 * t) ** 2 / 2;
          onStep(share);
          if (isHeld) stage.refresh();
          else {
            // The map goes along only as far as the picture would leave it otherwise.
            const { clientWidth: width, clientHeight: height } = container;
            const goal = around(from, headOf(from, to), start.zoom)({ width, height });
            const soft = Math.min(1, t * 4);
            stage.jump({ x: start.x + (goal.x - start.x) * soft, y: start.y + (goal.y - start.y) * soft, zoom: start.zoom + (goal.zoom - start.zoom) * soft }); // prettier-ignore
          }
          if (t < 1) return (frame = requestAnimationFrame(step));
          land();
          done();
          return undefined;
        };
        frame = requestAnimationFrame(step);
      });
    },
    destroy() {
      cancelAnimationFrame(frame);
      container.removeEventListener("keydown", press);
      stage.destroy();
      own?.remove();
      mine?.remove();
      for (const { element } of names) element.remove();
    },
  };
}
export type GuessMap = Awaited<ReturnType<typeof mountGuess>>;
