// The map of the whole world: the game's own picture, the names of its places and thousands of marks. The same
// stage shows an interior in its place, so that a phone never holds two.
import type { WorldMap } from "../../../../pipeline/src/map/world.ts";
import { around, type Area } from "./area.ts";
import { drawMarks, drawNames, markSize, type MarkLook } from "./atlas.ts";
import { fitting, middle, scaleOf, type Point, type Size, type View } from "./camera.ts";
import { placeLabels, placeNear, type Box } from "./labels.ts";
import { glow } from "./glow.ts";
import { colourOf, dots, loadPicture, picture, signs, type Atlas, type Sign } from "./layers.ts";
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
  /** It lies on another floor. */
  isElsewhere?: boolean;
}

/** An interior. It shows one of its grounds at a time. */
export interface Scene {
  /** By their names. */
  grounds: Record<string, Ground>;
  /** Every name that a mark in it can have. */
  names: string[];
}

export interface Ground {
  /** The rectangle around the ground and everything that is there, some of it beyond the known ground. */
  whole: Area;
  /** What the pictures show, one for each floor. */
  area: Area;
  pictures: readonly string[];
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
  /** The parts of the pane that nothing covers. The first view takes the one in which it is largest. */
  rooms: () => Box[];
  /** Without a mark the reader has pressed on the ground. */
  onSelect: (id: string | undefined) => void;
  /** The mark under the mouse. */
  onPoint: (id: string | undefined, at: Point) => void;
  onMove: (moment: Moment) => void;
  onZoom: Parameters<typeof mountStage>[0]["onZoom"];
  onLost: () => void;
}

/** How far beyond the pane the names have their places while the map moves, in pixels. */
const BEYOND = 240;
/** How much closer than the first view the names of small places and regions come, so that a glance finds the towns. */
const CLOSER = 0.6;
/** How visible the marks of the other floors are. */
const ELSEWHERE = 0.3;

export async function mountWorld(options: Options) {
  const { container, map } = options;
  const css = (name: string) => getComputedStyle(container).getPropertyValue(name).trim();
  const [dark, beam] = [css("--ground-deep"), colourOf(container, "--beam")];
  const look = { dark, colour: css("--ink"), font: css("--display") };
  const tiles = tilesOf(map, options.tileUrl, () => stage.refresh());
  const [outside, middling, large, light] = await Promise.all([
    drawNames(options.names, { ...look, size: 18 }),
    drawNames(options.names, { ...look, size: 23 }),
    drawNames(
      options.regions.map(({ name }) => name),
      { ...look, size: 26, colour: css("--ink-soft") },
    ),
    glow(map, options.tileUrl, css("--shallows")),
    tiles.ready,
  ]);
  const icons = drawMarks(options.looks, dark);

  /** The names beside the marks. */
  let small = outside;
  let scene: Record<string, Ground & { images: ImageBitmap[] }> | undefined;
  /** The ground of the interior that shows. */
  let ground = "";
  let floor = 0;
  /** Counts the changes between the world and the interiors, because pictures can come late. */
  let turns = 0;
  /** Everything that a reader can point at, the last one on top. */
  let marks: readonly WorldMark[] = [];
  /** The marks of each kind. */
  let groups = new Map<string, readonly Sign[]>();
  /** What a search has found. Everything else steps back. */
  let hits: readonly WorldMark[] | undefined;
  let hitSigns: readonly Sign[] = [];
  let selected: WorldMark | undefined;
  let pointed: WorldMark | undefined;
  /** The side of each name, so that it stays there while it can. */
  let sides = new Map<string, Side>();
  /** The same for the names of regions and towns. */
  const moves = new Map<string, [number, number]>();
  /** Whether the reader is close enough for all names. An interior shows them from the start. */
  let isClose = false;
  /** The names in their places, and the moment for which they were chosen. */
  let placed: { layers: Map<Atlas, Sign[]>; moment: Moment } | undefined;

  /** An interior is small, so it can come closer. */
  const closest = () => (scene ? 5.2 : 3.2);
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
  const partOf = ({ kind, unconfirmed }: WorldMark) => (unconfirmed ? `${kind}?` : kind);
  const groupOf = (mark: WorldMark) => partOf(mark) + (mark.isElsewhere ? " elsewhere" : "");
  const signOf = (mark: WorldMark): Sign => ({ x: mark.x, y: mark.y, part: partOf(mark) });
  const radius = markSize / 2;

  /**
   * Finds a place for the names. While the reader drags the map, they move with it as they are, so that none
   * comes, goes or jumps in sight. What covers them counts again when the map rests.
   */
  function names(moment: Moment): Map<Atlas, Sign[]> {
    const { at, under, size, scale, view, still } = moment;
    const isSliding = placed?.moment.scale === scale;
    if (placed && isSliding && !still && !placed.moment.still) {
      const { x, y } = placed.moment.view;
      if (Math.hypot(view.x - x, view.y - y) * scale < BEYOND / 2) return placed.layers;
    }
    // While the reader zooms, no name comes or goes.
    if (still || !placed) isClose = scene !== undefined || view.zoom >= home(size).zoom + CLOSER;
    /** Names keep their places, except at rest after a zoom. */
    const keeps = isSliding || !still;
    const beyond = still ? -4 : BEYOND;
    const pane = {
      left: -beyond,
      top: -beyond,
      right: size.width + beyond,
      bottom: size.height + beyond,
    };
    const around = ({ x, y }: Point): Box => ({
      left: x - radius,
      right: x + radius,
      top: y - radius,
      bottom: y + radius,
    });
    const taken = still ? [...options.covers()] : [];
    const named: { mark: WorldMark; spot: Point }[] = [];
    const towns: { mark: WorldMark; spot: Point }[] = [];
    const far = still ? 60 : 60 + BEYOND;
    for (const mark of marks) {
      const spot = at(mark);
      const isOut =
        spot.x < -far || spot.y < -far || spot.x > size.width + far || spot.y > size.height + far;
      if (isOut) continue;
      taken.push(around(spot));
      if (mark.isTown) towns.push({ mark, spot });
      else if (mark.name && isClose && !hits && !mark.isElsewhere) named.push({ mark, spot });
    }
    for (const hit of hits ?? []) taken.push(around(at(hit)));
    // A name that shows goes before one that comes into sight.
    if (keeps) named.sort((a, b) => Number(sides.has(b.mark.id)) - Number(sides.has(a.mark.id)));
    const layers = new Map<Atlas, Sign[]>([
      [large, []],
      [small, []],
      [middling, []],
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
    for (const { mark, spot } of towns)
      free(mark.id, mark.name!, spot, middling, { x: 120, y: 96 });
    for (const { name, x, y } of scene || !isClose ? [] : options.regions)
      free(`region ${name}`, name, at({ x, y }), large, { x: 48, y: 48 });

    const labels = named.map(({ mark: { id, name }, spot }) => {
      const { width, height } = small.parts[name!]!;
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
      layers.get(small)!.push({
        x: mark.x,
        y: mark.y,
        part: mark.name!,
        shift: shift[side] as [number, number],
      });
    }
    placed = { layers, moment };
    return layers;
  }

  /** The picture of the floor that the reader has chosen. */
  function floorOf(grounds: NonNullable<typeof scene>) {
    const own = grounds[ground];
    const image = own?.images[floor];
    return own && image ? [picture(`ground ${ground} ${floor}`, image, own.area)] : [];
  }

  function draw(moment: Moment) {
    options.onMove(moment);
    const layers = names(moment);
    // What a reader points at or has chosen lies on top and stands out.
    const front = [
      ...(pointed && pointed !== selected ? [{ mark: pointed, scale: 1.2 }] : []),
      ...(selected ? [{ mark: selected, scale: 1.3 }] : []),
    ];
    return [
      ...(scene
        ? floorOf(scene)
        : [...(light ? [picture("glow", light.image, light.area)] : []), ...tiles.layers(moment)]),
      signs("regions", layers.get(large)!, large),
      ...[...groups].map(([id, data]) =>
        signs(
          `marks ${id}`,
          data,
          icons,
          (id.endsWith("elsewhere") ? ELSEWHERE : 1) * (hits ? 0.06 : 1),
        ),
      ),
      signs("hits", hitSigns, icons),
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

  /** A bit farther than the whole map, because a list can cover half of a phone. */
  const farthest = (): Area => {
    const { west, east, south, north } = within();
    const [wide, high] = [(east - west) / 2, (north - south) / 2];
    return { west: west - wide, east: east + wide, south: south - high, north: north + high };
  };
  const found = (press: Point, moment: Moment) => markAt(hits ?? marks, press, moment.at, radius);
  const stage = mountStage({
    container,
    get within() {
      return within();
    },
    hold: "middle",
    home,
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
    /** Shows an interior, or the world again, without any marks. False when another call came later. */
    async enter(next: Scene | undefined): Promise<boolean> {
      const turn = ++turns;
      const [grounds, words] = await Promise.all([
        Promise.all(
          Object.entries(next?.grounds ?? {}).map(async ([name, own]) => {
            const images = await Promise.all(own.pictures.map(loadPicture));
            return [name, { ...own, images }] as const;
          }),
        ),
        next ? drawNames(next.names, { ...look, size: 18 }) : outside,
      ]);
      if (turn !== turns) return false;
      small = words;
      scene = next && Object.fromEntries(grounds);
      [marks, hits, hitSigns, selected, pointed] = [[], undefined, [], undefined, undefined];
      groups = new Map();
      placed = undefined;
      moves.clear();
      sides = new Map();
      return true;
    },
    /** Shows a floor of one of the grounds. */
    stand(on: string, at: number) {
      [ground, floor] = [on, at];
      stage.refresh();
    },
    /** The view of the whole map. */
    home: () => home({ width: container.clientWidth, height: container.clientHeight }),
    /** Shows these marks and no others. The last one lies on top. */
    show(next: readonly WorldMark[]) {
      marks = next;
      groups = new Map([...Map.groupBy(next, groupOf)].map(([id, own]) => [id, own.map(signOf)]));
      pointed = undefined;
      stage.refresh();
    },
    /** Lets the results of a search stand out, or ends that. */
    find(next: readonly WorldMark[] | undefined) {
      hits = next;
      hitSigns = (next ?? []).map((mark) => ({
        ...signOf(mark),
        alpha: mark.isElsewhere ? ELSEWHERE : 1,
      }));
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
    frame(spots: readonly Point[], free: Box, jumps = false) {
      const area = {
        west: Math.min(...spots.map(({ x }) => x)),
        east: Math.max(...spots.map(({ x }) => x)),
        south: Math.min(...spots.map(({ y }) => y)),
        north: Math.max(...spots.map(({ y }) => y)),
      };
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
