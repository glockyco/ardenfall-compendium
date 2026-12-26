// The map of a place page: the marks of what is there, as on the world map, and the names of places nearby.
// An interior shows its own ground, one floor at a time.
import type { WorldMap } from "../../../../pipeline/src/map/world.ts";
import type { Area } from "./area.ts";
import { drawMarks, drawNames, markSize, type MarkLook } from "./atlas.ts";
import { fitting, middle, scaleOf, type Point, type Size, type View } from "./camera.ts";
import { glow } from "./glow.ts";
import { placeNear, type Box } from "./labels.ts";
import { colourOf, dots, loadPicture, picture, signs, type Sign } from "./layers.ts";
import { markAt } from "./marks.ts";
import { mountStage, type Moment } from "./stage.ts";
import { tilesOf } from "./tiles.ts";

export interface PlaceMark extends Point {
  /** The row that it belongs to. */
  row: string;
  /** What stands at the mark when a reader points at it or chooses it. */
  name: string;
  kind: string;
  unconfirmed: boolean;
  /** The first and the last floor that shows it. Without them, each does. */
  floors?: readonly [first: number, last: number];
}
/** The ground of an interior, with a picture of each floor. */
export interface Inside {
  area: Area;
  pictures: readonly string[];
}
/** The name of a place on the ground. */
export interface GroundName extends Point {
  name: string;
  /** Whether it stands there from the start, to show a reader where he is. The others need a closer look. */
  isMain?: boolean;
}
interface Options {
  container: HTMLElement;
  map: WorldMap;
  tileUrl: (tile: string) => string;
  inside?: Inside | undefined;
  looks: MarkLook[];
  /** The names on the ground, the most important first. */
  names: GroundName[];
  /** What the map shows at first, the last one on top. */
  marks: readonly PlaceMark[];
  /** What the first view holds. */
  spots: readonly Point[];
  /** Undefined for a press on the ground. */
  onPick: (row: string | undefined) => void;
  /** The name of the mark under the mouse. */
  onPoint: (name: string | undefined, at: Point) => void;
  onVain: () => void;
  onZoom: Parameters<typeof mountStage>[0]["onZoom"];
  onLost: () => void;
}

const radius = markSize / 2;
/** How close the map comes to a place with a single spot. */
const CLOSE = 0.6;
/** How close it comes to a place with many, so that they lie apart. */
const CLOSEST = 1.4;
/** How visible the marks of the other floors are. */
const ELSEWHERE = 0.3;
/** So much water around the land is enough, in metres. */
const SHORE = 45;
/** So much closer than at first, in steps of the zoom, the other names come. */
const CLOSER = 0.5;

const around = (spots: readonly Point[]): Area => ({
  west: Math.min(...spots.map(({ x }) => x)),
  east: Math.max(...spots.map(({ x }) => x)),
  south: Math.min(...spots.map(({ y }) => y)),
  north: Math.max(...spots.map(({ y }) => y)),
});

const corners = ({ west, east, south, north }: Area): Point[] => [
  { x: west, y: south },
  { x: east, y: north },
];

export async function mountPlace(options: Options) {
  const { container, map, inside } = options;
  let { marks, spots: held } = options;
  const css = (name: string) => getComputedStyle(container).getPropertyValue(name).trim();
  const [dark, beam] = [css("--ground-deep"), colourOf(container, "--beam")];
  const tiles = tilesOf(map, options.tileUrl, () => stage.refresh());
  const [floors, words, light] = await Promise.all([
    Promise.all((inside?.pictures ?? []).map(loadPicture)),
    drawNames(
      options.names.map(({ name }) => name),
      { dark, colour: css("--ink-soft"), font: css("--display"), size: 15 },
    ),
    inside ? undefined : glow(map, options.tileUrl, css("--shallows")),
    tiles.ready,
  ]);
  const icons = drawMarks(options.looks, dark);
  const [ground, margin] = inside ? [around([...corners(inside.area), ...held]), 4] : [map, 100];
  const world: Area = {
    west: ground.west - margin,
    east: ground.east + margin,
    south: ground.south - margin,
    north: ground.north + margin,
  };
  let floor = 0;

  let picked: readonly PlaceMark[] = [];
  let pointed: PlaceMark | undefined;
  /** The name at the chosen marks. */
  let label: Awaited<ReturnType<typeof drawNames>> | undefined;
  /** Where each name stood last, so that it doesn't jump while the map moves. */
  const moves = new Map<string, [number, number]>();

  function framing(spots: readonly Point[], size: Size): View {
    if (spots.length === 0) return { ...middle(map), zoom: fitting(world, size) };
    const area = around(spots);
    const zoom = Math.min(
      inside ? 4 : spots.length > 5 ? CLOSEST : CLOSE,
      fitting(area, size, { width: 100, height: 56 }),
    );
    const { x, y } = middle(area);
    // The buttons lie along the right side.
    return { x: x + 21 / scaleOf(zoom), y, zoom: Math.max(fitting(world, size), zoom) };
  }
  /** The first view shows the marks with the land around them, and no more sea than it has to. */
  function home(size: Size): View {
    if (inside) {
      const zoom = Math.min(5, fitting(world, size, { width: 24, height: 24 }));
      return { ...middle(world), zoom };
    }
    const view = framing(held, size);
    if (!light || held.length === 0) return view;
    const scale = scaleOf(view.zoom);
    const [w, h] = [size.width / 2 / scale, size.height / 2 / scale];
    const land: Point[] = [];
    for (let x = view.x - w; x <= view.x + w; x += 12)
      for (let y = view.y - h; y <= view.y + h; y += 12)
        if (light.isLand({ x, y })) land.push({ x, y });
    if (land.length === 0) return view;
    const [shore, marked] = [around(land), around(held)];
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
  const isHere = ({ floors: own }: PlaceMark) => !own || (floor >= own[0] && floor <= own[1]);
  const signOf = (mark: PlaceMark): Sign => ({
    x: mark.x,
    y: mark.y,
    part: mark.unconfirmed ? `${mark.kind}?` : mark.kind,
    alpha: isHere(mark) ? 1 : ELSEWHERE,
  });

  /** The buttons of the map lie in its upper right corner. */
  const corner = ({ width }: Size) => ({ left: width - 70, right: width, top: 0, bottom: 170 });

  function names({ at, under, size, still, view }: Moment): Sign[] {
    const isClose = view.zoom >= home(size).zoom + CLOSER;
    // While the map moves, its edge and its buttons cut a name instead of taking it away.
    const beyond = still ? -4 : 240;
    const pane = {
      left: -beyond,
      top: -beyond,
      right: size.width + beyond,
      bottom: size.height + beyond,
    };
    const taken: Box[] = [...marks, ...picked].map((mark) => {
      const { x, y } = at(mark);
      return { left: x - radius, right: x + radius, top: y - radius, bottom: y + radius };
    });
    if (still) taken.push(corner(size));
    return options.names.flatMap(({ name, x, y, isMain }) => {
      // A chosen mark says its name itself.
      if ((!isMain && !isClose) || picked.some((mark) => mark.name === name)) return [];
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

  /** Whether the edge of the map cuts none of the mark. A half one says nothing and looks like a fault. */
  const isWhole = (mark: PlaceMark, { at, size }: Moment) => {
    const { x, y } = at(mark);
    return x >= radius && y >= radius && x <= size.width - radius && y <= size.height - radius;
  };
  const draw = (moment: Moment) => [
    ...(light ? [picture("glow", light.image, light.area)] : []),
    ...(inside ? [picture("floor", floors[floor]!, inside.area)] : tiles.layers(moment)),
    signs("names", names(moment), words),
    signs(
      "marks",
      marks
        .filter((mark) => isWhole(mark, moment))
        .toSorted((a, b) => Number(isHere(a)) - Number(isHere(b)))
        .map(signOf),
      icons,
    ),
    signs("pointed", pointed ? [{ ...signOf(pointed), scale: 1.2 }] : [], icons),
    dots(
      "rings",
      picked.map(({ x, y }) => ({ x, y, radius: radius * 1.2 + 3, fill: [0, 0, 0, 0] })),
      beam,
    ),
    signs(
      "picked",
      picked.map((mark) => ({ ...signOf(mark), scale: 1.2 })),
      icons,
    ),
    ...(label
      ? [
          signs(
            "label",
            picked.map(({ x, y, name }) => ({ x, y, part: name, shift: [0, -34] })),
            label,
          ),
        ]
      : []),
  ];
  const found = (press: Point, moment: Moment) =>
    markAt(
      [...marks.filter((mark) => isWhole(mark, moment)), ...picked].filter(isHere),
      press,
      moment.at,
      radius,
    );

  const stage = mountStage({
    container,
    within: world,
    hold: "pane",
    home,
    farthest: world,
    maxZoom: inside ? 5.2 : 3.2,
    step: 0.8,
    grip: "page",
    draw,
    onZoom: options.onZoom,
    onVain: options.onVain,
    onTap: (press, moment) => options.onPick(found(press, moment)?.row),
    onPoint(point, moment) {
      const mark = point && found(point, moment);
      container.style.cursor = mark ? "pointer" : "";
      options.onPoint(mark?.name, mark ? moment.at(mark) : { x: 0, y: 0 });
      if (mark === pointed) return;
      pointed = mark;
      stage.refresh();
    },
    onLost: options.onLost,
  });
  await stage.ready;

  return {
    ...stage,
    /** Shows other marks, and starts again when the first view has to hold other spots. */
    show(next: readonly PlaceMark[], spots: readonly Point[]) {
      marks = next;
      picked = [];
      pointed = undefined;
      const isSame = JSON.stringify(spots) === JSON.stringify(held);
      held = spots;
      if (isSame) stage.refresh();
      else stage.start();
    },
    /** Shows another floor of an interior. */
    stand(next: number) {
      floor = next;
      stage.refresh();
    },
    /** Lets the marks of a row stand out, with their name when it is one, wherever the map is. */
    async pick(next: readonly PlaceMark[]) {
      picked = next;
      pointed = undefined;
      label = undefined;
      stage.refresh();
      const [first] = next;
      // The names of several places would cover each other and the map.
      if (!first || next.some(({ name }) => name !== first.name)) return;
      const drawn = await drawNames([first.name], { dark, colour: css("--ink"), font: css("--display"), size: 18 }); // prettier-ignore
      if (picked !== next) return;
      label = drawn;
      stage.refresh();
    },
    /** Moves to all of these spots when one of them is out of sight. */
    frame(spots: readonly Point[]) {
      const { clientWidth: width, clientHeight: height } = container;
      const buttons = corner({ width, height });
      if (spots.every((spot) => stage.sees(spot, buttons))) return;
      stage.aimAt((size) => framing(spots, size));
    },
  };
}
export type PlaceMap = Awaited<ReturnType<typeof mountPlace>>;
