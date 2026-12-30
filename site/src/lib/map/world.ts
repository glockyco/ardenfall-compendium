// The map of the whole world: the game's own picture, the names of its places and thousands of marks. The same
// stage shows an interior in its place, so that a phone never holds two.
import type { WorldMap } from "../../../../pipeline/src/map/world.ts";
import { around, aroundSpots, type Area } from "./area.ts";
import { parting } from "./apart.ts";
import {
  countPart,
  CRIME,
  drawCounts,
  drawMarks,
  drawNames,
  drawPins,
  markSize,
  partOf,
  type Height,
  type MarkLook,
} from "./atlas.ts";
import { fitting, middle, scaleOf, type Point, type Size, type View } from "./camera.ts";
import { gathered, gatheringScale, isHeap } from "./heap.ts";
import { placeLabels, placeNear, type Box } from "./labels.ts";
import { groundsOf, type Drawn } from "./ground.ts";
import { colourOf, dots, paths, signs, type Atlas, type Colour, type Sign } from "./layers.ts";
import { markAt } from "./marks.ts";
import type { Side } from "./pins.ts";
import { mountStage, type Moment } from "./stage.ts";
import { closestOf } from "./tiles.ts";
import { layersOf, type Trace } from "./traces.ts";

export interface WorldMark extends Point {
  id: string;
  kind: string;
  unconfirmed: boolean;
  /** A red point on the mark says that the law forbids it. */
  isCrime?: boolean;
  /** Written beside the mark where there is room. */
  name?: string;
  /** Written beside the mark where it stands alone. */
  label?: string;
  /** Written in the mark in place of the sign of its kind, such as `3a` for a step of a quest. */
  number?: string;
  /** Other ground lies over it, or the ground below it is taken away. */
  height?: Height;
  /** The marks that this one stands for, because they would cover each other. */
  heap?: readonly WorldMark[];
}

/** An interior. It shows one of its grounds at a time. */
export interface Scene {
  /** By their names. */
  grounds: Record<string, Ground>;
  /** Every name that a mark in it can have. */
  names: string[];
}

interface Ground extends Drawn {
  /** The rectangle around the ground and everything that is there, some of it beyond the known ground. */
  whole: Area;
}

interface Options {
  container: HTMLElement;
  map: WorldMap;
  tileUrl: (tile: string) => string;
  looks: MarkLook[];
  regions: { name: string; x: number; y: number }[];
  /** The towns, whose names always show, also while their marks are hidden. */
  towns: { name: string; x: number; y: number }[];
  /** Every name that a mark can have, because they are drawn once. */
  names: string[];
  first?: View | undefined;
  /** What lies over the map, in its own pixels. Names keep clear of it. */
  covers: () => Box[];
  /** The parts of the pane that nothing covers. The first view takes the one in which it is largest. */
  rooms: () => Box[];
  /** Without a mark the reader has pressed on the ground. */
  onSelect: (id: string | undefined) => void;
  /** The reader has pressed on ground that the levels of an interior show differently. */
  onStack: () => void;
  /** The mark under the mouse. */
  onPoint: (mark: WorldMark | undefined, at: Point, heap?: string) => void;
  onMove: (moment: Moment) => void;
  onZoom: Parameters<typeof mountStage>[0]["onZoom"];
  onLost: () => void;
}

/** How far beyond the pane the names have their places while the map moves, in pixels. */
const BEYOND = 240;
/**
 * How much closer than the first view the names of small places and regions come, so that a glance finds the towns.
 * A map with only a few names shows them all from the start.
 */
const CLOSER = 0.6;
/** What stands beside the way by which the reader came. */
const ENTER = "You enter here";
/** How long the ring takes that shows it once, in milliseconds. */
const PULSE = 1400;
const FEW = 40;

export async function mountWorld(options: Options) {
  const { container, map } = options;
  const css = (name: string) => getComputedStyle(container).getPropertyValue(name).trim();
  const [dark, beam] = [css("--ground-deep"), colourOf(container, "--beam")];
  const ink = colourOf(container, "--ink");
  const look = { dark, colour: css("--ink"), font: css("--display") };
  const groundFor = groundsOf(colourOf(container, "--beam"), map, options.tileUrl, css("--shallows"), () => stage.refresh()); // prettier-ignore
  const [outside, middling, large, enter, land] = await Promise.all([
    drawNames(options.names, { ...look, size: 18 }),
    drawNames(options.names, { ...look, size: 23 }),
    drawNames(
      options.regions.map(({ name }) => name),
      { ...look, size: 26, colour: css("--ink-soft") },
    ),
    drawNames([ENTER], { ...look, size: 18, colour: css("--beam") }),
    groundFor(undefined),
  ]);
  const icons = drawMarks(options.looks, dark);
  const counts = drawCounts({ dark, colour: css("--ink"), crime: css("--crimson") });
  const titles = new Map(options.looks.map(({ id, title }) => [id, title.toLowerCase()]));

  /** The names beside the marks. */
  let small = outside;
  let scene: Record<string, Ground & { cave: Awaited<ReturnType<typeof groundFor>> }> | undefined;
  /** The ground of the interior that shows. */
  let ground = "";
  /** How many of its highest layers are gone. */
  let lifted = 0;
  /** Counts the changes between the world and the interiors, because pictures can come late. */
  let turns = 0;
  /** Everything that a reader can point at, the last one on top. */
  let marks: readonly WorldMark[] = [];
  /** The marks of each kind. */
  let groups = new Map<string, readonly Sign[]>();
  /** What a search has found. Everything else steps back. */
  let hits: readonly WorldMark[] | undefined;
  /** The numbers of what a search has found. */
  let pins = drawPins([], { dark, colour: css("--ink") });
  let selected: WorldMark | undefined;
  let pointed: WorldMark | undefined;
  /** The marks of the row that the reader points at in a list. */
  let lit: readonly WorldMark[] = [];
  /** The way by which the reader came into the interior. */
  let arrived: WorldMark | undefined;
  /** When its ring began to spread. */
  let began = -PULSE;
  let enterSide: Side | undefined;
  /** What the chosen mark keeps to or sees, and where someone is at other hours. */
  let traces: readonly Trace[] = [];
  let stops: readonly (Point & { kind: string; isPicked: boolean })[] = [];
  /** The side of each name, so that it stays there while it can. */
  let sides = new Map<string, Side>();
  /** The same for the names of regions and towns. */
  const moves = new Map<string, [number, number]>();
  /** Whether the reader is close enough for all names. An interior shows them from the start. */
  let isClose = false;
  /** Whether so few marks have a name that all of them can show at once. */
  let isFew = false;
  /** The names in their places, and the moment for which they were chosen. */
  let placed: { layers: Map<Atlas, Sign[]>; moment: Moment } | undefined;

  /** An interior is small, so it can come closer. */
  const closest = () => (scene ? 5.2 : closestOf(map));
  const within = (): Area => (scene ? around(Object.values(scene).map(({ whole }) => whole)) : map);
  const home = (size: Size): View => {
    const shown = scene?.[ground]?.whole ?? within();
    // Half a mark reaches beyond its spot.
    const margin = scene ? 44 : 24;
    const views = options.rooms().map(({ left, right, top, bottom }): View => {
      const room = { width: right - left, height: bottom - top };
      const zoom = Math.min(closest(), fitting(shown, room, { width: margin, height: margin }));
      const { x, y } = middle(shown);
      return {
        x: x - ((left + right) / 2 - size.width / 2) / scaleOf(zoom),
        y: y + ((top + bottom) / 2 - size.height / 2) / scaleOf(zoom),
        zoom,
      };
    });
    return views.reduce((a, b) => (b.zoom > a.zoom ? b : a));
  };
  const titleOf = ({ name, label, heap }: WorldMark) => name ?? (heap ? undefined : label);
  const groupOf = ({ kind, unconfirmed, height }: WorldMark) => partOf(kind, unconfirmed, height);
  const signOf = (mark: WorldMark): Sign => ({
    x: mark.x,
    y: mark.y,
    part: mark.number ?? groupOf(mark),
  });
  const partedAt = parting({ size: markSize, most: 44, small: 0.72 });
  let stood: ReturnType<typeof standsAt> | undefined;
  /** Many marks at one spot become one with their number. As close as it gets, each stands for itself. */
  function gather(some: readonly WorldMark[], pixels: number): readonly WorldMark[] {
    if (pixels >= scaleOf(closest()) - 0.01) return some;
    const chosen = selected?.id;
    return gathered(some, gatheringScale(pixels), {
      reach: markSize,
      groupOf: (mark) =>
        mark.name || mark.number || mark.id === chosen ? undefined : groupOf(mark),
    }).map((one) => (isHeap(one) ? { ...one.at, id: `heap ${one.at.id}`, heap: one.all } : one));
  }
  let kept: { key: string; some: readonly WorldMark[]; all: readonly WorldMark[] } | undefined;
  /** Where the marks that a reader can press stand at a zoom, so that none covers another. */
  function standsAt(some: readonly WorldMark[], pixels: number) {
    const key = `${gatheringScale(pixels)} ${pixels >= scaleOf(closest()) - 0.01} ${selected?.id}`;
    if (kept?.key !== key || kept.some !== some) kept = { key, some, all: gather(some, pixels) };
    const { all } = kept;
    const parted = partedAt(all, pixels);
    const shifts = new Map(all.map(({ id }, index) => [id, parted.shifts[index]!]));
    const shiftOf = ({ id }: WorldMark): [number, number] => [...(shifts.get(id) ?? [0, 0])];
    const signs = all.map((mark): Sign => ({ ...signOf(mark), shift: shiftOf(mark), scale: parted.scale })); // prettier-ignore
    const isParted =
      all.length < some.length ||
      signs.some(({ shift, scale }) => scale !== 1 || Math.hypot(...shift!) > 0);
    return {
      some,
      chosen: selected?.id,
      all,
      pixels,
      scale: parted.scale,
      shiftOf,
      signs,
      isParted,
    };
  }
  function standing({ scale: pixels, at }: Pick<Moment, "scale" | "at">) {
    const some = hits ?? marks;
    if (stood?.some !== some || stood.pixels !== pixels || stood.chosen !== selected?.id)
      stood = standsAt(some, pixels);
    const { shiftOf } = stood;
    return {
      ...stood,
      at(mark: WorldMark): Point {
        const { x, y } = at(mark);
        const [right, down] = shiftOf(mark);
        return { x: x + right, y: y + down };
      },
    };
  }
  const radius = markSize / 2;
  const towns = new Set<string | undefined>(options.towns.map(({ name }) => name));

  /**
   * Finds a place for the names. While the reader drags the map, they move with it as they are, so that none
   * comes, goes or jumps in sight. What covers them counts again when the map rests.
   */
  function names(moment: Moment): Map<Atlas, Sign[]> {
    const { at, under, size, scale, view, still } = moment;
    const stand = standing(moment);
    const isSliding = placed?.moment.scale === scale;
    if (placed && isSliding && !still && !placed.moment.still) {
      const { x, y } = placed.moment.view;
      if (Math.hypot(view.x - x, view.y - y) * scale < BEYOND / 2) return placed.layers;
    }
    // While the reader zooms, no name comes or goes.
    if (still || !placed)
      isClose = isFew || scene !== undefined || view.zoom >= home(size).zoom + CLOSER;
    /** Names keep their places, except at rest after a zoom. */
    const keeps = isSliding || !still;
    const beyond = still ? -4 : BEYOND;
    const pane = {
      left: -beyond,
      top: -beyond,
      right: size.width + beyond,
      bottom: size.height + beyond,
    };
    const half = radius * stand.scale;
    /** The chosen mark and the way in are larger and have a ring. */
    const reachOf = ({ id }: WorldMark) => half + (id === selected?.id || id === arrived?.id ? 9 : 0); // prettier-ignore
    const around = ({ x, y }: Point): Box => ({
      left: x - half,
      right: x + half,
      top: y - half,
      bottom: y + half,
    });
    const taken = still ? [...options.covers()] : [];
    const named: { mark: WorldMark; spot: Point }[] = [];
    const far = still ? 60 : 60 + BEYOND;
    for (const mark of hits ? marks : stand.all) {
      const spot = stand.at(mark);
      const isOut =
        spot.x < -far || spot.y < -far || spot.x > size.width + far || spot.y > size.height + far;
      if (isOut) continue;
      taken.push(around(spot));
      if (titleOf(mark) && isClose && !hits && !towns.has(mark.name)) named.push({ mark, spot });
    }
    if (hits) for (const hit of stand.all) taken.push(around(stand.at(hit)));
    // A name that shows goes before one that comes into sight.
    if (keeps) named.sort((a, b) => Number(sides.has(b.mark.id)) - Number(sides.has(a.mark.id)));
    const layers = new Map<Atlas, Sign[]>([
      [large, []],
      [small, []],
      [middling, []],
      [enter, []],
    ]);

    /** Names that don't belong at the side of a mark. They choose their place before the others. */
    function free(id: string, name: string, spot: Point, atlas: Atlas, reach: Point) {
      const part = atlas.parts[name]!;
      const width = part.width / atlas.sharpness;
      const height = part.height / atlas.sharpness - 6;
      const before = keeps ? moves.get(id) : undefined;
      const shift = placeNear({ ...spot, width, height }, reach, taken, pane, before);
      if (!shift) {
        moves.delete(id);
        return;
      }
      moves.set(id, shift);
      const [x, y] = [spot.x + shift[0], spot.y + shift[1]];
      taken.push({
        left: x - width / 2,
        right: x + width / 2,
        top: y - height / 2,
        bottom: y + height / 2,
      });
      layers.get(atlas)!.push({ ...under(spot), part: name, shift });
    }
    /** Whether the name of the way in stands below its own words, so that it needs no other place. */
    let isEntryNamed = false;
    if (arrived) {
      const spot = stand.at(arrived);
      const reach = reachOf(arrived);
      const sizeIn = (atlas: Atlas, text: string) => {
        const { width, height } = atlas.parts[text]!;
        return { width: width / atlas.sharpness, height: height / atlas.sharpness - 6 };
      };
      const [words, title] = [sizeIn(enter, ENTER), sizeIn(small, arrived.name!)];
      const order: Side[] = ["above", "right", "left", "below"];
      if (enterSide && keeps) order.unshift(enterSide);
      // Both lines where they fit, or else the words alone.
      for (const lines of [[words, title], [words]]) {
        const width = Math.max(...lines.map((line) => line.width));
        const height = lines.reduce((sum, line) => sum + line.height, 0);
        const label = { id: ENTER, ...spot, width, height, sides: order };
        enterSide = placeLabels([label], reach, taken, pane).get(ENTER);
        if (!enterSide) continue;
        const [right, down] = [reach + 2 + width / 2, reach + height / 2 + 2];
        const shifts = {
          right: [right, 0],
          left: [-right, 0],
          below: [0, down],
          above: [0, -down],
        };
        const [across, along] = shifts[enterSide] as [number, number];
        const [x, y] = [spot.x + across, spot.y + along];
        taken.push({ left: x - width / 2, right: x + width / 2, top: y - height / 2, bottom: y + height / 2 }); // prettier-ignore
        isEntryNamed = lines.length === 2;
        const from = under(spot);
        /** Beside the mark, both lines begin at it. */
        const beside = (line: { width: number }) => enterSide === "right" ? across - (width - line.width) / 2 : enterSide === "left" ? across + (width - line.width) / 2 : across; // prettier-ignore
        layers.get(enter)!.push({ ...from, part: ENTER, shift: [beside(words), along - (height - words.height) / 2] }); // prettier-ignore
        if (isEntryNamed)
          layers.get(small)!.push({ ...from, part: arrived.name!, shift: [beside(title), along + (height - title.height) / 2] }); // prettier-ignore
        break;
      }
      if (!enterSide) free(ENTER, ENTER, spot, enter, { x: 120, y: 96 });
    }
    for (const { name, x, y } of scene ? [] : options.towns)
      free(`town ${name}`, name, at({ x, y }), middling, { x: 120, y: 96 });
    for (const { name, x, y } of scene || !isClose ? [] : options.regions)
      free(`region ${name}`, name, at({ x, y }), large, { x: 48, y: 48 });

    const others = isEntryNamed ? named.filter(({ mark }) => mark.id !== arrived!.id) : named;
    const labels = others.map(({ mark, spot }) => {
      const { id } = mark;
      const { width, height } = small.parts[titleOf(mark)!]!;
      const order: Side[] = ["below", "right", "left", "above"];
      const before = sides.get(id);
      if (before && keeps) order.unshift(before);
      return {
        id,
        ...spot,
        width: width / small.sharpness,
        height: height / small.sharpness - 6,
        sides: order,
      };
    });
    sides = placeLabels(labels, half, taken, pane);
    for (const { mark } of others) {
      const side = sides.get(mark.id);
      if (!side) continue;
      const part = small.parts[titleOf(mark)!]!;
      const reach = reachOf(mark);
      const right = reach + 2 + part.width / small.sharpness / 2;
      const down = reach + part.height / small.sharpness / 2 - 1;
      const shift = { right: [right, 0], left: [-right, 0], below: [0, down], above: [0, -down] };
      const [across, along] = shift[side] as [number, number];
      const [moved, sunk] = stand.shiftOf(mark);
      layers.get(small)!.push({
        x: mark.x,
        y: mark.y,
        part: titleOf(mark)!,
        shift: [across + moved, along + sunk],
      });
    }
    placed = { layers, moment };
    return layers;
  }

  function draw(moment: Moment) {
    options.onMove(moment);
    const layers = names(moment);
    const stand = standing(moment);
    /** The marks that had to leave their spots by so much that a reader could take them for another one. */
    const ties = stand.isParted
      ? stand.all.flatMap((mark): [number, number][][] => {
          if (Math.hypot(...stand.shiftOf(mark)) < (radius * stand.scale) / 2) return [];
          const { x, y } = moment.under(stand.at(mark));
          return [
            [
              [mark.x, mark.y],
              [x, y],
            ],
          ];
        })
      : [];
    const chosen = selected && moment.under(stand.at(selected));
    // What a reader points at or has chosen lies on top and stands out.
    const own = arrived && (marks.find(({ id }) => id === arrived!.id) ?? arrived);
    const spread = Math.min(1, (performance.now() - began) / PULSE);
    const ring = radius * stand.scale * 1.3 + 3;
    const front = [
      ...(own && own.id !== selected?.id && own.id !== pointed?.id ? [{ mark: own, scale: 1.3 }] : []), // prettier-ignore
      ...[...new Set([...lit, ...(pointed ? [pointed] : [])])]
        .filter(({ id }) => id !== selected?.id)
        .map((mark) => ({ mark, scale: 1.2 })),
      ...(selected ? [{ mark: selected, scale: 1.3 }] : []),
    ];
    return [
      ...(scene ? (scene[ground]?.cave.layers(moment, lifted) ?? []) : land.layers(moment, 0)),
      ...layersOf(container, traces, moment),
      signs("regions", layers.get(large)!, large),
      ...(hits || !stand.isParted
        ? [...groups].map(([id, data]) => signs(`marks ${id}`, data, icons, hits ? 0.06 : 1))
        : []),
      paths("ties", ties, ink, 1.5),
      dots(
        "spots",
        ties.map(([[x, y] = [0, 0]]) => ({ x, y, radius: 2.5, fill: ink })),
      ),
      signs("hits", hits || stand.isParted ? stand.signs : [], stand.all.some(({ number }) => number) ? pins : icons), // prettier-ignore
      signs(
        "counts",
        stand.all.flatMap((mark) => {
          if (!mark.heap) return [];
          const [right, down] = stand.shiftOf(mark);
          const corner = radius * stand.scale;
          return [{ x: mark.x, y: mark.y, part: countPart(mark.heap.length), shift: [right + corner - 3, down + 5 - corner] }]; // prettier-ignore
        }),
        counts,
      ),
      signs("names", layers.get(small)!, small),
      signs("towns", layers.get(middling)!, middling),
      signs("enter", layers.get(enter)!, enter),
      dots(
        "pulse",
        own && spread < 1 ? [{ ...moment.under(stand.at(own)), radius: ring + 30 * spread, fill: [0, 0, 0, 0] }] : [], // prettier-ignore
        [beam[0], beam[1], beam[2], 255 * (1 - spread)],
      ),
      dots(
        "pointed",
        lit.map((mark) => ({
          ...moment.under(stand.at(mark)),
          radius: ring,
          fill: [0, 0, 0, 0],
        })),
        ink,
      ),
      dots(
        "selected",
        [...(own && own.id !== selected?.id ? [moment.under(stand.at(own))] : []), ...(chosen ? [chosen] : [])].map((at) => ({ ...at, radius: ring, fill: [0, 0, 0, 0] })), // prettier-ignore
        beam,
      ),
      signs(
        "stops",
        stops.map(({ x, y, kind }) => ({ x, y, part: partOf(kind, false) })),
        icons,
      ),
      dots(
        "stop",
        stops.flatMap(({ x, y, isPicked }) =>
          isPicked ? [{ x, y, radius: radius + 3, fill: [0, 0, 0, 0] as Colour }] : [],
        ),
        beam,
      ),
      ...[false, true].map((isPin) =>
        signs(
          isPin ? "front pins" : "front",
          front
            .filter(({ mark }) => (mark.number !== undefined) === isPin)
            .map(({ mark, scale }) => ({
              ...signOf(mark),
              shift: stand.shiftOf(mark),
              scale: scale * stand.scale,
            })),
          isPin ? pins : icons,
        ),
      ),
      signs(
        "crimes",
        stand.all.flatMap((mark) => {
          if (!mark.isCrime || mark.heap || mark.height) return [];
          const [right, down] = stand.shiftOf(mark);
          const scale = front.find((each) => each.mark.id === mark.id)?.scale ?? 1;
          const corner = radius * stand.scale * scale * 0.75;
          return [{ x: mark.x, y: mark.y, part: CRIME, shift: [right + corner, down + corner] }];
        }),
        counts,
      ),
    ];
  }

  /** A bit farther than the whole map, because a list can cover half of a phone. */
  const farthest = (): Area => {
    const { west, east, south, north } = within();
    const [wide, high] = [(east - west) / 2, (north - south) / 2];
    return { west: west - wide, east: east + wide, south: south - high, north: north + high };
  };
  const found = (press: Point, moment: Moment) =>
    markAt(standing(moment).all, press, standing(moment).at, radius);
  const isStack = (press: Point, moment: Moment) =>
    scene?.[ground]?.cave.isStack?.(moment.under(press)) ?? false;
  const stage = mountStage({
    container,
    get within() {
      return within();
    },
    hold: "middle",
    home,
    anchor: () => selected,
    get farthest() {
      return farthest();
    },
    first: options.first,
    get maxZoom() {
      return closest();
    },
    step: 0.8,
    grip: "map",
    draw,
    onZoom: options.onZoom,
    onVain: () => undefined,
    onTap(press, moment) {
      const mark = found(press, moment);
      if (mark?.heap) open(mark.heap);
      else if (!mark && isStack(press, moment)) options.onStack();
      else options.onSelect(mark?.id);
    },
    onPoint(point, moment) {
      const mark = point && found(point, moment);
      container.style.cursor = mark || (point && isStack(point, moment)) ? "pointer" : "";
      if (mark?.id === pointed?.id) return;
      pointed = mark;
      const heap = mark?.heap && `${mark.heap.length} ${titles.get(mark.kind)}`;
      options.onPoint(mark, mark ? standing(moment).at(mark) : { x: 0, y: 0 }, heap);
      stage.refresh();
    },
    onLost: options.onLost,
  });
  /** Comes so close to a heap that its marks come apart, in the part of the map that nothing covers. */
  function open(heap: readonly WorldMark[]) {
    const least = stage.view().zoom + 1;
    stage.aimAt((size) => {
      const [room = { left: 0, right: size.width, top: 0, bottom: size.height }] = options.rooms();
      const area = aroundSpots(heap);
      const pane = { width: room.right - room.left, height: room.bottom - room.top };
      const zoom = Math.min(closest(), Math.max(least, fitting(area, pane, { width: 120, height: 80 }))); // prettier-ignore
      const { x, y } = middle(area);
      return {
        x: x - ((room.left + room.right) / 2 - size.width / 2) / scaleOf(zoom),
        y: y + ((room.top + room.bottom) / 2 - size.height / 2) / scaleOf(zoom),
        zoom,
      };
    });
  }
  await stage.ready;

  return {
    ...stage,
    /** Shows an interior, or the world again, without any marks. False when another call came later. */
    async enter(next: Scene | undefined): Promise<boolean> {
      const turn = ++turns;
      const [grounds, words] = await Promise.all([
        Promise.all(
          Object.entries(next?.grounds ?? {}).map(async ([name, own]) => {
            return [name, { ...own, cave: await groundFor(own) }] as const;
          }),
        ),
        next ? drawNames(next.names, { ...look, size: 18 }) : outside,
      ]);
      if (turn !== turns) return false;
      small = words;
      scene = next && Object.fromEntries(grounds);
      [marks, hits, selected, pointed, arrived] = [[], undefined, undefined, undefined, undefined];
      enterSide = undefined;
      groups = new Map();
      placed = undefined;
      moves.clear();
      sides = new Map();
      return true;
    },
    /** Shows one of the grounds without as many of its highest layers. */
    stand(on: string, without: number) {
      [ground, lifted] = [on, without];
      stage.refresh();
    },
    /** The view of the whole map. */
    home: () => home({ width: container.clientWidth, height: container.clientHeight }),
    /** Shows these marks and no others. The last one lies on top. */
    show(next: readonly WorldMark[]) {
      marks = next;
      isFew = next.filter(({ name }) => name).length <= FEW;
      groups = new Map([...Map.groupBy(next, groupOf)].map(([id, own]) => [id, own.map(signOf)]));
      pointed = undefined;
      stage.refresh();
    },
    /** Lets the results of a search stand out, or ends that. */
    find(next: readonly WorldMark[] | undefined) {
      hits = next;
      pins = drawPins(next?.flatMap(({ number }) => number ?? []) ?? [], { dark, colour: css("--ink") }); // prettier-ignore
      pointed = undefined;
      stage.refresh();
    },
    select(mark: WorldMark | undefined) {
      selected = mark;
      stage.refresh();
    },
    /** Marks the way by which the reader came in. A ring spreads from it once, unless they want no movement. */
    arrive(mark: WorldMark | undefined) {
      arrived = mark;
      stage.refresh();
      if (!mark || matchMedia("(prefers-reduced-motion: reduce)").matches) return;
      const start = (began = performance.now());
      const step = () => {
        if (began !== start || !container.isConnected) return;
        stage.refresh();
        if (performance.now() - start < PULSE) requestAnimationFrame(step);
      };
      requestAnimationFrame(step);
    },
    /** Shows what the chosen mark keeps to, and where someone is at other hours. */
    trace(next: readonly Trace[], at: typeof stops) {
      [traces, stops] = [next, at];
      stage.refresh();
    },
    /** Lets marks stand out while their row in a list has the focus or the mouse. */
    point(some: readonly WorldMark[]) {
      if (lit.length + some.length === 0) return;
      lit = some;
      stage.refresh();
    },
    /** Moves a mark into the middle of the part that nothing covers. */
    reach(mark: Point, free: Box, jumps = false) {
      stage.aimAt((size) => {
        const zoom = Math.max(stage.view().zoom, scene ? 2 : 0.5);
        const scale = scaleOf(zoom);
        return {
          x: mark.x - ((free.left + free.right) / 2 - size.width / 2) / scale,
          y: mark.y + ((free.top + free.bottom) / 2 - size.height / 2) / scale,
          zoom,
        };
      }, jumps);
    },
    /** Brings a mark out from under what covers it, by no more than that takes. */
    clear(mark: Point, free: Box) {
      stage.aimAt(() => {
        const view = stage.view();
        const scale = scaleOf(view.zoom);
        const { clientWidth, clientHeight } = container;
        const [x, y] = [
          clientWidth / 2 + (mark.x - view.x) * scale,
          clientHeight / 2 - (mark.y - view.y) * scale,
        ];
        const out = (at: number, from: number, to: number) =>
          at < from ? at - from : at > to ? at - to : 0;
        const edge = markSize;
        return {
          x: view.x + out(x, free.left + edge, free.right - edge) / scale,
          y: view.y - out(y, free.top + edge, free.bottom - edge) / scale,
          zoom: view.zoom,
        };
      });
    },
    /** Shows all of these spots in the part that nothing covers. */
    frame(spots: readonly Point[], free: Box, jumps: boolean) {
      const area = aroundSpots(spots);
      const room = { width: free.right - free.left, height: free.bottom - free.top };
      stage.aimAt((size) => {
        const zoom = Math.min(scene ? 3 : 1.2, fitting(area, room, { width: 40, height: 40 }));
        const scale = scaleOf(zoom);
        const { x, y } = middle(area);
        return {
          x: x - ((free.left + free.right) / 2 - size.width / 2) / scale,
          y: y + ((free.top + free.bottom) / 2 - size.height / 2) / scale,
          zoom,
        };
      }, jumps);
    },
  };
}
export type World = Awaited<ReturnType<typeof mountWorld>>;
