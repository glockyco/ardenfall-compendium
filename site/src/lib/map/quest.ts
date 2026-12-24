// The map of the quest guide: its pins, the ways between them and the light on the place being read about.
import type { Area } from "./area.ts";
import { fitting, middle, type Point, type Size, type View } from "./camera.ts";
import { colourOf, dots, dotted, light, loadPicture, paths, picture, type Dot } from "./layers.ts";
import type { Line, Pin } from "./pins.ts";
import { mountStage, type Moment, type Stage } from "./stage.ts";

interface Options {
  container: HTMLElement;
  image: string;
  imageArea: Area;
  view: Area;
  lines: Line[];
  pins: Pin[];
  /** Places the names and the pins. */
  onMove: (moment: Moment) => void;
  onZoom: Parameters<typeof mountStage>[0]["onZoom"];
  onVain: () => void;
  onLost: () => void;
}

/** A part of an area's own size added on every side. */
const grown = ({ west, east, south, north }: Area, by: number): Area => {
  const [x, y] = [(east - west) * by, (north - south) * by];
  return { west: west - x, east: east + x, south: south - y, north: north + y };
};

export async function mountQuest(options: Options) {
  const { container, view, pins } = options;
  const image = await loadPicture(options.image);
  const edge = colourOf(container, "--ground-deep");
  const ways = options.lines.map(({ points, tone }) => ({
    points,
    fill: colourOf(container, `--tone-${tone}`),
  }));
  const casing = ways.map(({ points }) => points);
  const home = (size: Size): View => ({ ...middle(view), zoom: fitting(view, size) });

  let dotsAt = 0;
  let along: Dot[] = [];
  /** The place in the light. It moves from the last one with the map. */
  let lit: Point = middle(view);
  let strength = 0;
  let shines = false;

  const stage: Stage = mountStage({
    container,
    within: grown(options.imageArea, 0.3),
    home,
    maxZoom: 3.2,
    step: 0.6,
    draw(moment) {
      options.onMove(moment);
      const { scale, size } = moment;
      if (scale !== dotsAt) {
        along = ways.flatMap(({ points, fill }) => dotted(points, fill, scale));
        dotsAt = scale;
      }
      return [
        picture("ground", image, options.imageArea),
        light(lit, size.width + size.height, scale, strength),
        paths("casing", casing, edge, 7),
        dots("ways", along),
      ];
    },
    onZoom: options.onZoom,
    onVain: options.onVain,
    grip: "page",
    hold: "pane",
    onLost: options.onLost,
  });

  await stage.ready;

  /** Lets the light come up or go out. A fade stays when the reader prefers reduced motion. */
  let last = 0;
  let dimming = false;
  function dim(now: number) {
    const change = Math.min(50, now - last) / 700;
    last = now;
    strength = Math.max(0, Math.min(1, strength + (shines ? change : -change)));
    stage.refresh();
    dimming = strength !== Number(shines);
    if (dimming) requestAnimationFrame(dim);
  }

  return {
    ...stage,
    /** Moves closer to a pin, or back to the whole area without one. */
    follow(id: string | undefined) {
      const pin = pins.find((candidate) => candidate.id === id);
      if (shines !== Boolean(pin)) {
        shines = !shines;
        if (!dimming) {
          dimming = true;
          last = performance.now();
          requestAnimationFrame(dim);
        }
      }
      if (!pin) return stage.reset();
      // The first light comes up in its place, and later ones travel with the map.
      const from = strength > 0 ? lit : pin;
      lit = from;
      const centre = middle(view);
      // Halfway between the pin and the middle, so that its neighbours stay in sight.
      const [near, closer] = pin.close ? [0.85, pin.close] : [0.5, 0.4];
      stage.aimAt(
        (size) => ({
          x: centre.x + (pin.x - centre.x) * near,
          y: centre.y + (pin.y - centre.y) * near,
          zoom: fitting(view, size) + closer,
        }),
        (share) => {
          lit = { x: from.x + (pin.x - from.x) * share, y: from.y + (pin.y - from.y) * share };
        },
      );
    },
  };
}
export type QuestMap = Awaited<ReturnType<typeof mountQuest>>;
