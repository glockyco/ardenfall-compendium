// The map beside a page: marks as on the world map, and the names of places nearby. The same stage shows the world
// and the interiors in which something of the page lies.
import type { WorldMap } from "../../../../pipeline/src/map/world.ts";
import { aroundSpots, type Area } from "./area.ts";
import { parting } from "./apart.ts";
import {
  countPart,
  CRIME,
  drawCounts,
  drawMarks,
  drawNames,
  halved,
  markSize,
  partOf,
  type MarkLook,
} from "./atlas.ts";
import { fitting, middle, scaleOf, type Point, type Size, type View } from "./camera.ts";
import { groundsOf, wholeOf, type Drawn, type Ground } from "./ground.ts";
import { gathered, gatheringScale, isHeap } from "./heap.ts";
import { placeAbove, placeNear, type Box } from "./labels.ts";
import { type Atlas, colourOf, type Dot, dots, paths, signs, type Sign } from "./layers.ts";
import { markAt } from "./marks.ts";
import { mountStage, type Moment } from "./stage.ts";
import { closestOf } from "./tiles.ts";
import { isWide, layersOf, type Trace } from "./traces.ts";

export interface PlaceMark extends Point {
  /** The row that it belongs to. */
  row: string;
  /** What stands at the mark when a reader points at it or chooses it. */
  name: string;
  kind: string;
  /** A red point on the mark says that the law forbids it. */
  isCrime?: boolean;
  /** The one person who stands there. */
  who?: string;
  /** How many layers of an interior have to be gone at least and at most to show it. Without them, it always shows. */
  range?: readonly [least: number, most: number];
  /** The interior behind it, by its address, and how much of the page lies in there. */
  into?: string;
  count?: number;
  /** The marks that this one stands for, because they would cover each other. */
  heap?: readonly PlaceMark[];
}
/** An interior with the names of its ways out. */
export interface Inside extends Drawn {
  names: readonly GroundName[];
}
/** The name of a place on the ground. */
export interface GroundName extends Point {
  name: string;
  /** Whether it stands there from the start, to show a reader where he is. The others need a closer look. */
  isMain?: boolean;
}
interface Options extends Shown {
  container: HTMLElement;
  map: WorldMap;
  tileUrl: (tile: string) => string;
  looks: MarkLook[];
  /** The names on the ground, the most important first. */
  names: GroundName[];
  /** Undefined for a press on the ground. */
  onPick: (mark: PlaceMark | undefined) => void;
  /** The reader has pressed on ground that the levels of an interior show differently. */
  onStack: () => void;
  /** The mark under the mouse, and where it stands in the pane. */
  onPoint: (mark: PlaceMark | undefined, at: Point) => void;
  /** How many marks of a list that has changed lie out of sight, because the map stays where the reader moved it. */
  onOutside: (count: number) => void;
  /** Whether the map draws any ground that someone keeps to or sees. */
  onTrace: (isDrawn: boolean) => void;
  onVain: () => void;
  onZoom: Parameters<typeof mountStage>[0]["onZoom"];
  onLost: () => void;
}

/** Everything that the map can show at one time. */
export interface Shown {
  /** Without it, the world. */
  inside: Inside | undefined;
  marks: readonly PlaceMark[];
  /** What the first view holds. */
  spots: readonly Point[];
  /** The chosen marks, which stand out with their name. */
  picked: readonly PlaceMark[];
  /** What the marks keep to, see or walk along. */
  traces: readonly Trace[];
  /** How many of the highest layers of an interior are gone. */
  lifted: number;
}

const radius = markSize / 2;
/** So much room a mark needs at the edge, and beside the buttons along the right side, in pixels. */
const EDGE = 32;
const BUTTONS = 84;
/** How close the map comes to a place with a single spot. */
const CLOSE = 0.6;
/** So far away a village still says where a spot is, in meters. */
const NEAR = 400;
/** How close it comes to a place with many, so that they lie apart. */
const CLOSEST = 1.4;
/** So much water around the land is enough, in metres. */
const SHORE = 45;
/** So much closer than at first, in steps of the zoom, the other names come. */
const CLOSER = 0.5;
/** So long a reader points at the same row before the map names it, in milliseconds. A mouse that crosses a list stays below. */
const REST = 150;

/** The name of some marks, drawn once. */
interface Label {
  name: string;
  letters: Atlas;
}

/** The one farthest north, above which no other mark lies. */
const topOf = <T extends Point>(marks: readonly T[]): T =>
  marks.reduce((top, mark) => (mark.y > top.y ? mark : top));

const corners = ({ west, east, south, north }: Area): Point[] => [
  { x: west, y: south },
  { x: east, y: north },
];

export async function mountPlace(options: Options) {
  const { container, map } = options;
  let { marks, spots: held, inside } = options;
  const css = (name: string) => getComputedStyle(container).getPropertyValue(name).trim();
  const [dark, beam] = [css("--ground-deep"), colourOf(container, "--beam")];
  const ink = colourOf(container, "--ink");
  const nameLook = { dark, colour: css("--ink-soft"), font: css("--display"), size: 15 };
  const groundFor = groundsOf(colourOf(container, "--beam"), map, options.tileUrl, css("--shallows"), () => stage.refresh()); // prettier-ignore
  let ground: Ground;
  let names: readonly GroundName[];
  let words: Awaited<ReturnType<typeof drawNames>>;
  let turns = 0;
  /** Loads the world or an interior. False when another call came later. */
  async function load(next: Inside | undefined): Promise<boolean> {
    const turn = ++turns;
    const own = next?.names ?? options.names;
    const [base, letters] = await Promise.all([
      groundFor(next),
      drawNames(
        own.map(({ name }) => name),
        next ? { ...nameLook, colour: css("--ink"), size: 17 } : nameLook,
      ),
    ]);
    if (turn !== turns) return false;
    [inside, ground, names, words] = [next, base, own, letters];
    return true;
  }
  let wanted = inside;
  let loading = load(inside);
  await loading;
  /** The ground that the map has started with. */
  let drawn = ground!;
  let shown: Shown | undefined;
  const counts = drawCounts({ dark, colour: css("--ink"), crime: css("--crimson") });
  const titles = new Map(options.looks.map(({ id, title }) => [id, title.toLowerCase()]));
  const icons = drawMarks(options.looks, dark);
  const reach = (): Area => {
    const [area, margin] = inside
      ? [aroundSpots([...corners(ground.area), ...held]), 4]
      : [ground.area, 100];
    return {
      west: area.west - margin,
      east: area.east + margin,
      south: area.south - margin,
      north: area.north + margin,
    };
  };
  let { lifted, picked, traces } = options;
  let pointed: PlaceMark | undefined;
  /** The marks of the rows that the reader points at. */
  let lit: readonly PlaceMark[] = [];
  /** The name at the chosen marks. */
  let label: Label | undefined;
  /** The marks at which the reader rests, with their name. That of the chosen ones steps back for it. */
  let rested: { marks: readonly PlaceMark[]; label: Label | undefined } = {
    marks: [],
    label: undefined,
  };
  let resting: ReturnType<typeof setTimeout> | undefined;
  /** Where each name stood last, so that it doesn't jump while the map moves. */
  const moves = new Map<string, [number, number]>();

  function framing(spots: readonly Point[], size: Size): View {
    if (spots.length === 0) return { ...middle(map), zoom: fitting(reach(), size) };
    const near = inside ? [] : names.filter(({ x, y, isMain }) => isMain && spots.some((spot) => Math.hypot(spot.x - x, spot.y - y) < NEAR)); // prettier-ignore
    // With the village nearby in view, a reader sees where the spots are.
    const area = aroundSpots([...spots, ...near]);
    const zoom = Math.min(
      // Ground around a few spots tells something only from close by. An interior shows a part with its next turns.
      inside ? 2.5 : spots.length > 5 || traces.length > 0 ? CLOSEST : CLOSE,
      fitting(area, size, { width: EDGE + BUTTONS, height: 2 * EDGE }),
    );
    const { x, y } = middle(area);
    return {
      x: x + (BUTTONS - EDGE) / 2 / scaleOf(zoom),
      y,
      zoom: Math.max(fitting(reach(), size), zoom),
    };
  }
  /** The first view shows the marks with the land around them, and no more sea than it has to. */
  function home(size: Size): View {
    if (inside)
      return held.length === 0 ? wholeOf(reach(), size, ground.hasStacks) : framing(held, size);
    const view = framing(held, size);
    const { isLand } = ground;
    if (!isLand || held.length === 0) return view;
    const scale = scaleOf(view.zoom);
    const [w, h] = [size.width / 2 / scale, size.height / 2 / scale];
    const coast: Point[] = [];
    for (let x = view.x - w; x <= view.x + w; x += 12)
      for (let y = view.y - h; y <= view.y + h; y += 12) if (isLand({ x, y })) coast.push({ x, y });
    if (coast.length === 0) return view;
    const [shore, marked] = [aroundSpots(coast), aroundSpots(held)];
    // The buttons lie at the right side.
    // What the page is about stays in the middle half.
    const [room, aside] = [Math.max(48 / scale, w / 2), Math.max(100 / scale, w / 2)];
    const along = (
      middle: number,
      half: number,
      low: number,
      high: number,
      first: number,
      last: number,
      beyond = room,
    ) => {
      // prettier-ignore
      const [before, after] = [low - SHORE - (middle - half), middle + half - (high + SHORE)];
      if (before > 0 && after <= 0) return Math.min(before, Math.max(0, first - room - (middle - half))); // prettier-ignore
      if (after > 0 && before <= 0)
        return -Math.min(after, Math.max(0, middle + half - last - beyond));
      return 0;
    };
    return {
      x: view.x + along(view.x, w, shore.west, shore.east, marked.west, marked.east, aside),
      y: view.y + along(view.y, h, shore.south, shore.north, marked.south, marked.north),
      zoom: view.zoom,
    };
  }
  const partedAt = parting({ size: markSize, most: 44, small: 0.72 });
  const keyOf = ({ row, into, x, y }: PlaceMark) => [row, into, x, y].join("|");
  const closest = () => (inside ? 5.2 : closestOf(map));
  /** Many marks at one spot become one with their number. As close as it gets, each stands for itself. */
  function gather(pixels: number): readonly PlaceMark[] {
    if (pixels >= scaleOf(closest()) - 0.01) return marks;
    const chosen = new Set(picked.map(keyOf));
    return gathered(marks, gatheringScale(pixels), {
      reach: markSize,
      groupOf: (mark) =>
        !mark.row || mark.kind === "places" || mark.kind === "interiors" || chosen.has(keyOf(mark))
          ? undefined
          : `${mark.kind} ${heightOf(mark)}`,
    }).map((one) => {
      if (!isHeap(one)) return one;
      const [heap, count] = [one.all, one.all.length];
      return { ...one.at, row: `heap ${one.at.row}`, name: `${count} ${titles.get(one.at.kind)}`, count, heap }; // prettier-ignore
    });
  }
  /** Where the marks stand at a zoom, so that none covers another. */
  function standing(moment: Moment) {
    if (stood?.moment !== moment || stood.marks !== marks || stood.picked !== picked)
      stood = { moment, marks, picked, own: standsAt(moment) };
    return stood.own;
  }
  let stood:
    | {
        moment: Moment;
        marks: typeof marks;
        picked: typeof picked;
        own: ReturnType<typeof standsAt>;
      }
    | undefined;
  let kept: { key: string; marks: typeof marks; picked: typeof picked; all: readonly PlaceMark[] } | undefined; // prettier-ignore
  function standsAt({ scale: pixels, at }: Moment) {
    const key = `${gatheringScale(pixels)} ${pixels >= scaleOf(closest()) - 0.01} ${lifted}`;
    if (kept?.key !== key || kept.marks !== marks || kept.picked !== picked)
      kept = { key, marks, picked, all: gather(pixels) };
    const { all } = kept;
    const { shifts, scale } = partedAt(all, pixels);
    const own = new Map(all.map((mark, index) => [keyOf(mark), shifts[index]!]));
    const shiftOf = (mark: PlaceMark) => own.get(keyOf(mark)) ?? ([0, 0] as const);
    return {
      all,
      scale,
      shiftOf,
      at(mark: PlaceMark): Point {
        const { x, y } = at(mark);
        const [right, down] = shiftOf(mark);
        return { x: x + right, y: y + down };
      },
    };
  }
  const heightOf = ({ range }: PlaceMark) =>
    range && lifted < range[0] ? "below" : range && lifted > range[1] ? "above" : undefined;
  const signOf = (mark: PlaceMark, moment: Moment, larger = 1): Sign => {
    const { scale, shiftOf } = standing(moment);
    return {
      x: mark.x,
      y: mark.y,
      part: partOf(mark.kind, heightOf(mark)),
      shift: [...shiftOf(mark)],
      scale: scale * larger,
    };
  };

  /** The buttons of the map lie in its upper right corner. */
  const corner = ({ width }: Size) => ({ left: width - 70, right: width, top: 0, bottom: 170 });

  function namesAt(moment: Moment): Sign[] {
    const { at, under, size, still, view } = moment;
    const isClose = inside !== undefined || view.zoom >= home(size).zoom + CLOSER;
    // While the map moves, its edge and its buttons cut a name instead of taking it away.
    const beyond = still ? -4 : 240;
    const pane = {
      left: -beyond,
      top: -beyond,
      right: size.width + beyond,
      bottom: size.height + beyond,
    };
    const stand = standing(moment);
    const half = radius * stand.scale;
    const taken: Box[] = [...stand.all, ...picked].map((mark) => {
      const { x, y } = stand.at(mark);
      return { left: x - half, right: x + half, top: y - half, bottom: y + half };
    });
    if (still) taken.push(corner(size));
    return names.flatMap(({ name, x, y, isMain }) => {
      // A mark that a reader has chosen or points at says its name itself.
      if ((!isMain && !isClose) || rested.label?.name === name || picked.some((mark) => mark.name === name)) return []; // prettier-ignore
      const spot = at({ x, y });
      const isIn =
        spot.x > pane.left && spot.y > pane.top && spot.x < pane.right && spot.y < pane.bottom;
      if (!isIn) return [];
      const part = words.parts[name]!;
      const width = part.width / words.sharpness;
      const height = part.height / words.sharpness - 6;
      const key = `${name} ${x} ${y}`;
      const before = still ? undefined : moves.get(key);
      const shift = placeNear({ ...spot, width, height }, { x: 72, y: 40 }, taken, pane, before);
      if (!shift) {
        moves.delete(key);
        return [];
      }
      moves.set(key, shift);
      const [left, top] = [spot.x + shift[0] - width / 2, spot.y + shift[1] - height / 2];
      // Between two names there is at least a line.
      taken.push({ left: left - height, right: left + width + height, top: top - height, bottom: top + 2 * height }); // prettier-ignore
      return [{ ...under(spot), part: name, shift }];
    });
  }

  /** Whether neither the edge of the map nor its buttons cut the mark. A half one says nothing and looks like a fault. */
  const isWhole = (mark: PlaceMark, moment: Moment) => {
    const { size } = moment;
    const { x, y } = standing(moment).at(mark);
    const { left, bottom } = corner(size);
    if (x > left - 6 && y < bottom + 6) return false;
    return x >= radius && y >= radius && x <= size.width - radius && y <= size.height - radius;
  };
  /** What stands on the map for the marks of these rows. One in a heap has the place of the heap. */
  function shownFor(some: readonly PlaceMark[], moment: Moment): PlaceMark[] {
    if (some.length === 0) return [];
    const { all } = standing(moment);
    const keys = new Set(some.map(keyOf));
    const own = all.filter((mark) => (mark.heap ?? [mark]).some((each) => keys.has(keyOf(each))));
    const known = new Set(own.flatMap((mark) => mark.heap ?? [mark]).map(keyOf));
    return [...own, ...some.filter((mark) => !known.has(keyOf(mark)))].filter((mark) => isWhole(mark, moment)); // prettier-ignore
  }
  /** The list has changed while the reader had moved the map. */
  let isBehind = false;
  let outside = 0;
  let hasGround = false;
  function draw(moment: Moment) {
    const reaches = traces.some((trace) => trace.isGround && isWide(trace, moment));
    if (reaches !== hasGround) options.onTrace((hasGround = reaches));
    const { all, scale, shiftOf } = standing(moment);
    const seen = all.filter((mark) => isWhole(mark, moment));
    if (moment.still) {
      isBehind &&= stage.isMoved();
      const listed = new Set(held.map(({ x, y }) => `${x},${y}`));
      const own = isBehind ? all.filter((mark) => !seen.includes(mark)) : [];
      const count = own.flatMap((mark) => mark.heap ?? [mark]).filter(({ x, y }) => listed.has(`${x},${y}`)).length; // prettier-ignore
      if (count !== outside) options.onOutside((outside = count));
    }
    /** The marks that had to leave their spots by so much that a reader could take them for another one. */
    const away = seen.filter((mark) => Math.hypot(...shiftOf(mark)) > (radius * scale) / 2);
    const ring = radius * scale * 1.2 + 3;
    const front = shownFor(lit, moment);
    const chosen = new Set(picked.map(keyOf));
    const others = rested.marks.every((mark) => chosen.has(keyOf(mark)))
      ? []
      : shownFor(rested.marks, moment);
    /** Only one name shows, that of what the reader points at. */
    const [named, told] =
      others.length > 0
        ? [others, rested.marks === lit ? rested.label : undefined]
        : [picked, label];
    return [
      ...ground.layers(moment, lifted),
      ...layersOf(container, traces, moment),
      signs("names", namesAt(moment), words),
      paths(
        "ties",
        away.map((mark): [number, number][] => {
          const { x, y } = moment.under(standing(moment).at(mark));
          return [
            [mark.x, mark.y],
            [x, y],
          ];
        }),
        ink,
        1.5,
      ),
      dots(
        "spots",
        away.map(({ x, y }) => ({ x, y, radius: 2.5, fill: ink })),
      ),
      signs(
        "marks",
        seen
          .toSorted((a, b) => Number(!heightOf(a)) - Number(!heightOf(b)))
          .map((mark) => signOf(mark, moment)),
        icons,
      ),
      signs(
        "counts",
        seen.flatMap((mark) => {
          const { x, y, count } = mark;
          const [right, down] = shiftOf(mark);
          const corner = radius * scale;
          return count
            ? [{ x, y, part: countPart(count), shift: [right + corner - 3, down + 5 - corner] }]
            : [];
        }),
        counts,
      ),
      dots("pointed", ringsAt(front, ring, moment), ink),
      dots("chosen", ringsAt(picked, ring, moment), beam),
      signs(
        "front",
        [...(pointed ? [pointed] : []), ...front, ...picked].map((mark) => signOf(mark, moment, 1.2)), // prettier-ignore
        icons,
      ),
      signs(
        "crimes",
        seen.flatMap((mark) => {
          if (!mark.isCrime || mark.heap || heightOf(mark)) return [];
          const [right, down] = shiftOf(mark);
          const larger = picked.some((each) => keyOf(each) === keyOf(mark)) ? 1.2 : 1;
          const corner = radius * scale * larger * 0.75;
          return [{ x: mark.x, y: mark.y, part: CRIME, shift: [right + corner, down + corner] }];
        }),
        counts,
      ),
      // Nothing covers what the reader wants to read.
      ...(told ? [signs("label", labelAt(topOf(named), told, ring, moment), told.letters)] : []),
    ];
  }
  const ringsAt = (some: readonly PlaceMark[], radius: number, moment: Moment): Dot[] =>
    some.map((mark) => ({
      ...moment.under(standing(moment).at(mark)),
      radius,
      fill: [0, 0, 0, 0],
    }));
  /** The name of a mark. It leaves the map with its mark. */
  function labelAt(
    mark: PlaceMark,
    { name, letters }: Label,
    ring: number,
    moment: Moment,
  ): Sign[] {
    // prettier-ignore
    const [spot, at] = [moment.at(mark), standing(moment).at(mark)];
    const { width, height } = moment.size;
    if (at.x < 0 || at.y < 0 || at.x > width || at.y > height) return [];
    const { parts, sharpness } = letters;
    const part = parts[name]!;
    const size = { width: part.width / sharpness, height: part.height / sharpness };
    const pane = { left: 6, top: 2, right: width - 6, bottom: height - 2 };
    /** The chosen marks, which a reader wants to keep in sight. */
    const busy = picked
      .filter((each) => keyOf(each) !== keyOf(mark))
      .map((each) => standing(moment).at(each))
      .map(({ x, y }) => ({ left: x - ring, right: x + ring, top: y - ring, bottom: y + ring }));
    const { x, y } = placeAbove(at, size, ring + size.height / 2 - 2, pane, corner(moment.size), busy); // prettier-ignore
    return [{ x: mark.x, y: mark.y, part: name, shift: [x - spot.x, y - spot.y] }];
  }
  const found = (press: Point, moment: Moment) =>
    markAt(
      [...standing(moment).all.filter((mark) => isWhole(mark, moment)), ...picked],
      press,
      standing(moment).at,
      radius,
    );

  const stage = mountStage({
    container,
    get within() {
      return reach();
    },
    hold: "pane",
    home,
    get farthest() {
      return reach();
    },
    get maxZoom() {
      return closest();
    },
    step: 0.8,
    grip: "page",
    draw,
    onZoom: options.onZoom,
    onVain: options.onVain,
    onTap(press, moment) {
      const mark = found(press, moment);
      if (mark?.heap) open(mark.heap);
      else if (!mark && ground.isStack?.(moment.under(press))) options.onStack();
      else options.onPick(mark);
    },
    onPoint(point, moment) {
      const mark = point && found(point, moment);
      const isPress = mark || (point && ground.isStack?.(moment.under(point)));
      container.style.cursor = isPress ? "pointer" : "";
      options.onPoint(mark, mark ? standing(moment).at(mark) : { x: 0, y: 0 });
      if (mark === pointed) return;
      pointed = mark;
      stage.refresh();
    },
    onLost: options.onLost,
  });
  /** Comes so close to a heap that its marks come apart. */
  function open(heap: readonly PlaceMark[]) {
    const least = stage.view().zoom + 1;
    stage.aimAt((size) => {
      const area = aroundSpots(heap);
      const zoom = Math.min(closest(), Math.max(least, fitting(area, size, { width: EDGE + BUTTONS, height: 2 * EDGE }))); // prettier-ignore
      const { x, y } = middle(area);
      return { x: x + (BUTTONS - EDGE) / 2 / scaleOf(zoom), y, zoom };
    });
  }
  /** Where the reader has moved each ground, so that the way back leads there. */
  const views = new Map<Ground, { view: View; spots: string }>();
  /** Draws the name of some marks once, when they share one. The names of several places would cover each other. */
  async function labelOf(some: readonly PlaceMark[]): Promise<Label | undefined> {
    const [first] = some;
    if (!first || some.some(({ name }) => name !== first.name)) return undefined;
    // In an interior the name would cover the ways between its marks.
    if (inside && some.length > 1) return undefined;
    const look = { dark, colour: css("--ink"), font: css("--display"), size: 18 };
    let { name } = first;
    let letters = await drawNames([name], look);
    // The edge of a narrow map would cut a long one.
    if (letters.parts[name]!.width / letters.sharpness > container.clientWidth - 12) {
      name = halved(name);
      letters = await drawNames([name], look);
    }
    return { name, letters };
  }
  async function write() {
    label = undefined;
    const own = picked;
    const next = await labelOf(own);
    if (picked !== own && picked[0]?.name !== own[0]?.name) return;
    label = next;
    stage.refresh();
  }
  /** Names what the reader rests at. A mark under the mouse has its name from the page already. */
  async function rest(marks: readonly PlaceMark[]) {
    const label = pointed ? undefined : await labelOf(marks);
    if (lit !== marks) return;
    rested = { marks, label };
    stage.refresh();
  }
  await stage.ready;

  return {
    ...stage,
    /** Shows the first view again, or one with the chosen marks in it when they lie outside of that. */
    reset() {
      const isHeld = ({ x, y }: Point) => held.some((spot) => spot.x === x && spot.y === y);
      if (inside || picked.every(isHeld)) return stage.reset();
      stage.aimAt((size) => framing([...held, ...picked], size));
    },
    /**
     * Shows this. The map starts again when the ground is another one, and moves when it has to hold other spots.
     * While a ground loads, the old one stays with its marks.
     */
    async show(next: Shown): Promise<void> {
      shown = next;
      if (next.inside?.shapes !== wanted?.shapes) {
        wanted = next.inside;
        loading = load(next.inside);
      }
      try {
        if (!(await loading) || shown !== next) return;
      } catch (error) {
        wanted = inside;
        loading = Promise.resolve(true);
        throw error;
      }
      const isSameGround = ground === drawn;
      const isSame = isSameGround && JSON.stringify(next.spots) === JSON.stringify(held);
      if (ground !== drawn) {
        if (stage.isMoved()) views.set(drawn, { view: stage.view(), spots: JSON.stringify(held) });
        else views.delete(drawn);
      }
      drawn = ground;
      const isNew = picked.map(({ name }) => name).join() !== next.picked.map(({ name }) => name).join(); // prettier-ignore
      ({ marks, spots: held, picked, lifted, traces } = next);
      pointed = undefined;
      if (isNew) void write();
      if (isSame) {
        stage.refresh();
        return;
      }
      if (isSameGround) {
        // Who has moved the map keeps that part of it, and hears of what lies outside.
        if (stage.isMoved()) {
          isBehind = true;
          stage.refresh();
        } else stage.reset();
        return;
      }
      isBehind = false;
      const before = views.get(drawn);
      if (before && before.spots === JSON.stringify(held)) stage.jump(before.view);
      else stage.start();
    },
    /** Lets the marks of the rows stand out that a reader points at, and names them once the reader rests there. */
    point(marks: readonly PlaceMark[]) {
      if (lit.length + marks.length === 0) return;
      lit = marks;
      stage.refresh();
      clearTimeout(resting);
      resting = setTimeout(() => void rest(marks), REST);
    },
    destroy() {
      clearTimeout(resting);
      stage.destroy();
    },
    /** Moves to all of these spots when one of them is out of sight. */
    async frame(spots: readonly Point[]) {
      if (!(await loading)) return;
      // A map that starts with the choice of a reader, such as over the page on a phone, has no name yet.
      if (!label) void write();
      const { clientWidth: width, clientHeight: height } = container;
      const buttons = corner({ width, height });
      if (spots.every((spot) => stage.sees(spot, buttons))) return;
      stage.aimAt((size) => framing(spots, size));
    },
  };
}
export type PlaceMap = Awaited<ReturnType<typeof mountPlace>>;
