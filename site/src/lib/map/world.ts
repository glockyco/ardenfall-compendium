// The map of the whole world: the game's own picture, the names of its places and thousands of marks.
import type { WorldMap } from "../../../../pipeline/src/map/world.ts";
import { drawMarks, drawNames, markSize, type MarkLook } from "./atlas.ts";
import { fitting, middle, scaleOf, type Point, type Size, type View } from "./camera.ts";
import { placeLabels, placeNear, type Box } from "./labels.ts";
import { glow } from "./glow.ts";
import { colourOf, dots, picture, signs, type Atlas, type Sign } from "./layers.ts";
import { markAt } from "./marks.ts";
import type { Side } from "./pins.ts";
import { mountStage, type Moment } from "./stage.ts";
import { tilesOf } from "./tiles.ts";

export interface WorldMark extends Point {
  id: string;
  kind: string;
  unconfirmed: boolean;
  /** Written beside the mark where there is room. */
  name?: string;
  /** A town keeps its name where other marks crowd around it. */
  isTown?: boolean;
}

interface Options {
  container: HTMLElement;
  map: WorldMap;
  tileUrl: (tile: string) => string;
  looks: MarkLook[];
  regions: { name: string; x: number; y: number }[];
  /** Every name that a mark can have, because they are drawn once. */
  names: string[];
  first?: View | undefined;
  /** What lies over the map, in its own pixels. Names keep clear of it. */
  covers: () => Box[];
  /** How far the bar at the top reaches down, in pixels. */
  top: () => number;
  /** Without a mark the reader has pressed on the ground. */
  onSelect: (id: string | undefined) => void;
  /** The mark under the mouse. */
  onPoint: (id: string | undefined, at: Point) => void;
  onMove: (moment: Moment) => void;
  onZoom: Parameters<typeof mountStage>[0]["onZoom"];
  onLost: () => void;
}

/** How long a mark or a name takes to come or go, as `--quick` and `--calm` in app.css. */
const [QUICK, CALM] = [160, 320];

/** Values that move softly from one state to the next, all with the same clock. */
function fades(again: () => void) {
  const values = new Map<string, { now: number; to: number; at: number }>();
  return (key: string, to: number, time: number, from = 0) => {
    const at = performance.now();
    let value = values.get(key);
    if (!value) values.set(key, (value = { now: from, to, at }));
    const step = (at - value.at) / time;
    value.now = to > value.now ? Math.min(to, value.now + step) : Math.max(to, value.now - step);
    value.at = at;
    if (value.now !== to) again();
    return value.now;
  };
}

export async function mountWorld(options: Options) {
  const { container, map } = options;
  const css = (name: string) => getComputedStyle(container).getPropertyValue(name).trim();
  const [dark, beam] = [css("--ground-deep"), colourOf(container, "--beam")];
  const look = { dark, colour: css("--ink"), font: css("--display") };
  const [small, middling, large, light] = await Promise.all([
    drawNames(options.names, { ...look, size: 18 }),
    drawNames(options.names, { ...look, size: 23 }),
    drawNames(
      options.regions.map(({ name }) => name),
      { ...look, size: 26, colour: css("--ink-soft") },
    ),
    glow(map, options.tileUrl, css("--shallows")),
  ]);
  const icons = drawMarks(options.looks, dark);

  /** Everything that a reader can point at, the last one on top. */
  let marks: readonly WorldMark[] = [];
  /** The marks of each kind, which come and go together. */
  let groups = new Map<string, readonly Sign[]>();
  let shownGroups = new Set<string>();
  /** What a search has found. Everything else steps back. */
  let hits: readonly WorldMark[] | undefined;
  let hitSigns: readonly Sign[] = [];
  let selected: WorldMark | undefined;
  let pointed: WorldMark | undefined;
  /** The side of each name while the map moves, so that it doesn't jump. */
  let sides = new Map<string, Side>();
  /** The same for the names of regions and towns. */
  const moves = new Map<string, [number, number]>();
  /** The names that show or are still going, with their last place. */
  const showing = new Map<string, { sign: Sign; atlas: Atlas }>();
  const fade = fades(() => stage.refresh());

  const home = (size: Size): View => {
    const top = options.top();
    const zoom = fitting(map, size, { width: 24, height: top + 24 });
    const { x, y } = middle(map);
    return { x, y: y + top / 2 / scaleOf(zoom), zoom };
  };
  const tiles = tilesOf(map, options.tileUrl, () => stage.refresh());
  const partOf = ({ kind, unconfirmed }: WorldMark) => (unconfirmed ? `${kind}?` : kind);
  const signOf = (mark: WorldMark): Sign => ({ x: mark.x, y: mark.y, part: partOf(mark) });
  const radius = markSize / 2;

  /** Finds a place for the names and lets them come and go. */
  function names(moment: Moment) {
    const { at, under, size } = moment;
    const pane = { left: 4, top: 4, right: size.width - 4, bottom: size.height - 4 };
    const around = ({ x, y }: Point): Box => ({
      left: x - radius,
      right: x + radius,
      top: y - radius,
      bottom: y + radius,
    });
    const taken = [...options.covers()];
    const named: { mark: WorldMark; spot: Point }[] = [];
    const towns: { mark: WorldMark; spot: Point }[] = [];
    for (const mark of marks) {
      const spot = at(mark);
      const isOut =
        spot.x < -60 || spot.y < -60 || spot.x > size.width + 60 || spot.y > size.height + 60;
      if (isOut) continue;
      taken.push(around(spot));
      if (mark.isTown) towns.push({ mark, spot });
      else if (mark.name && !hits) named.push({ mark, spot });
    }
    for (const hit of hits ?? []) taken.push(around(at(hit)));
    const now = new Map<string, { sign: Sign; atlas: Atlas }>();

    /** Names that don't belong at the side of a mark. They choose their place before the others. */
    function free(id: string, name: string, spot: Point, atlas: Atlas, reach: Point) {
      const part = atlas.parts[name]!;
      const width = part.width / atlas.sharpness;
      const height = part.height / atlas.sharpness - 6;
      const before = moment.still ? undefined : moves.get(id);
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
      now.set(id, { sign: { ...under(spot), part: name, shift }, atlas });
    }
    for (const { mark, spot } of towns) free(mark.id, mark.name!, spot, middling, { x: 96, y: 56 });
    for (const { name, x, y } of options.regions)
      free(`region ${name}`, name, at({ x, y }), large, { x: 48, y: 48 });

    const labels = named.map(({ mark: { id, name }, spot }) => {
      const { width, height } = small.parts[name!]!;
      const order: Side[] = ["below", "right", "left", "above"];
      const before = sides.get(id);
      if (before && !moment.still) order.unshift(before);
      return {
        id,
        ...spot,
        width: width / small.sharpness,
        height: height / small.sharpness - 6,
        sides: order,
      };
    });
    sides = placeLabels(labels, radius, taken, pane);
    for (const { mark } of named) {
      const side = sides.get(mark.id);
      if (!side) continue;
      const part = small.parts[mark.name!]!;
      // The selected mark is larger and has a ring.
      const reach = radius + (mark.id === selected?.id ? 9 : 0);
      const right = reach + 2 + part.width / small.sharpness / 2;
      const down = reach + part.height / small.sharpness / 2 - 1;
      const shift = { right: [right, 0], left: [-right, 0], below: [0, down], above: [0, -down] };
      now.set(mark.id, {
        sign: {
          x: mark.x,
          y: mark.y,
          part: mark.name!,
          shift: shift[side] as [number, number],
        },
        atlas: small,
      });
    }

    for (const [id, name] of now) showing.set(id, name);
    const layers = new Map<Atlas, Sign[]>([
      [large, []],
      [small, []],
      [middling, []],
    ]);
    for (const [id, { sign, atlas }] of showing) {
      const alpha = fade(`name ${id}`, now.has(id) ? 1 : 0, QUICK);
      if (alpha === 0 && !now.has(id)) showing.delete(id);
      else layers.get(atlas)!.push({ ...sign, alpha });
    }
    return layers;
  }

  function draw(moment: Moment) {
    options.onMove(moment);
    const layers = names(moment);
    const back = fade("back", hits ? 0.06 : 1, CALM, 1);
    // What a reader points at or has chosen lies on top and stands out.
    const front = [
      ...(pointed && pointed !== selected ? [{ mark: pointed, scale: 1.2 }] : []),
      ...(selected ? [{ mark: selected, scale: 1.3 }] : []),
    ];
    return [
      ...(light ? [picture("glow", light.image, light.area)] : []),
      ...tiles.layers(moment),
      signs("regions", layers.get(large)!, large),
      ...[...groups].map(([id, data]) =>
        signs(
          `marks ${id}`,
          data,
          icons,
          fade(`marks ${id}`, shownGroups.has(id) ? 1 : 0, QUICK) * back,
        ),
      ),
      signs("hits", hitSigns, icons, fade("hits", hits ? 1 : 0, QUICK)),
      signs("names", layers.get(small)!, small),
      signs("towns", layers.get(middling)!, middling),
      dots(
        "selected",
        selected
          ? [{ x: selected.x, y: selected.y, radius: radius * 1.3 + 3, fill: [0, 0, 0, 0] }]
          : [],
        beam,
      ),
      signs(
        "front",
        front.map(({ mark, scale }) => ({ ...signOf(mark), scale })),
        icons,
      ),
    ];
  }

  // A bit farther than the whole map, because a list can cover half of a phone.
  const [wide, high] = [(map.east - map.west) / 2, (map.north - map.south) / 2];
  const farthest = {
    west: map.west - wide,
    east: map.east + wide,
    south: map.south - high,
    north: map.north + high,
  };
  const found = (press: Point, moment: Moment) => markAt(hits ?? marks, press, moment.at, radius);
  const stage = mountStage({
    container,
    within: map,
    hold: "middle",
    home,
    farthest,
    first: options.first,
    maxZoom: 3.2,
    step: 0.8,
    grip: "map",
    draw,
    onZoom: options.onZoom,
    onVain: () => undefined,
    onTap(press, moment) {
      options.onSelect(found(press, moment)?.id);
    },
    onPoint(point, moment) {
      const mark = point && found(point, moment);
      container.style.cursor = mark ? "pointer" : "";
      if (mark?.id === pointed?.id) return;
      pointed = mark;
      options.onPoint(mark?.id, mark ? moment.at(mark) : { x: 0, y: 0 });
      stage.refresh();
    },
    onLost: options.onLost,
  });
  await stage.ready;

  return {
    ...stage,
    /** The view of the whole map. */
    home: () => home({ width: container.clientWidth, height: container.clientHeight }),
    /** Shows these marks and no others. The last one lies on top. */
    show(next: readonly WorldMark[]) {
      marks = next;
      const now = Map.groupBy(next, partOf);
      shownGroups = new Set(now.keys());
      // A kind that goes keeps its marks until it has faded.
      const order = [...now.keys(), ...[...groups.keys()].filter((id) => !now.has(id))];
      groups = new Map(order.map((id) => [id, now.get(id)?.map(signOf) ?? groups.get(id)!]));
      pointed = undefined;
      stage.refresh();
    },
    /** Lets the results of a search stand out, or ends that. */
    find(next: readonly WorldMark[] | undefined) {
      hits = next;
      // The old ones stay while they fade.
      if (next) hitSigns = next.map(signOf);
      pointed = undefined;
      stage.refresh();
    },
    select(mark: WorldMark | undefined) {
      selected = mark;
      stage.refresh();
    },
    /** Lets a mark stand out while its row in a list has the focus or the mouse. */
    point(mark: WorldMark | undefined) {
      pointed = mark;
      stage.refresh();
    },
    /** Moves a mark into the middle of the part that nothing covers. */
    reach(mark: Point, free: Box) {
      stage.aimAt((size) => {
        const zoom = Math.max(stage.view().zoom, 0.5);
        const scale = scaleOf(zoom);
        return {
          x: mark.x - ((free.left + free.right) / 2 - size.width / 2) / scale,
          y: mark.y + ((free.top + free.bottom) / 2 - size.height / 2) / scale,
          zoom,
        };
      });
    },
    /** Shows all of these spots in the part that nothing covers. */
    frame(spots: readonly Point[], free: Box) {
      const area = {
        west: Math.min(...spots.map(({ x }) => x)),
        east: Math.max(...spots.map(({ x }) => x)),
        south: Math.min(...spots.map(({ y }) => y)),
        north: Math.max(...spots.map(({ y }) => y)),
      };
      const room = { width: free.right - free.left, height: free.bottom - free.top };
      stage.aimAt((size) => {
        const zoom = Math.min(1.2, fitting(area, room, { width: 40, height: 40 }));
        const scale = scaleOf(zoom);
        const { x, y } = middle(area);
        return {
          x: x - ((free.left + free.right) / 2 - size.width / 2) / scale,
          y: y + ((free.top + free.bottom) / 2 - size.height / 2) / scale,
          zoom,
        };
      });
    },
  };
}
export type World = Awaited<ReturnType<typeof mountWorld>>;
