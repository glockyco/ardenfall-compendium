// The map of the quest guide: the ground and the ways between the pins. It shows the whole quest and stands
// still until the reader moves it.
import type { Area } from "./area.ts";
import { fitting, middle } from "./camera.ts";
import { colourOf, dots, dotted, loadPicture, paths, picture, type Dot } from "./layers.ts";
import type { Line } from "./pins.ts";
import { mountStage, type Moment } from "./stage.ts";

interface Options {
  container: HTMLElement;
  image: string;
  imageArea: Area;
  view: Area;
  lines: Line[];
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
  const { container, view } = options;
  const image = await loadPicture(options.image);
  const edge = colourOf(container, "--ground-deep");
  const ways = options.lines.map(({ points, tone }) => ({
    points,
    fill: colourOf(container, `--tone-${tone}`),
  }));
  const casing = ways.map(({ points }) => points);

  let dotsAt = 0;
  let along: Dot[] = [];

  const stage = mountStage({
    container,
    within: grown(options.imageArea, 0.3),
    home: (size) => ({ ...middle(view), zoom: fitting(view, size) }),
    maxZoom: 3.2,
    step: 0.6,
    draw(moment) {
      options.onMove(moment);
      const { scale } = moment;
      if (scale !== dotsAt) {
        along = ways.flatMap(({ points, fill }) => dotted(points, fill, scale));
        dotsAt = scale;
      }
      return [
        picture("ground", image, options.imageArea),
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
  return stage;
}
export type QuestMap = Awaited<ReturnType<typeof mountQuest>>;
