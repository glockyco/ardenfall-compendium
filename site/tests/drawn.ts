import { expect, type Page } from "@playwright/test";
import sharp from "sharp";
import { lines, pins } from "../src/lib/guide/content.ts";
import { mapImage } from "../src/lib/map/area.ts";

/** What the page says about the map at one moment, in pixels of the window. */
interface Layout {
  /** The part of the map that can be judged: in the window, below the header and not faded out. */
  sight: Box;
  pins: { id: string; x: number; y: number }[];
  /** Names, pins and buttons, which cover the canvas. */
  covers: Box[];
  colours: Record<string, string>;
}
interface Box {
  left: number;
  top: number;
  right: number;
  bottom: number;
}

const layout = (page: Page): Promise<Layout> =>
  page.evaluate(() => {
    const pane = document.querySelector('[role="region"][aria-label="Map of the quest"]')!;
    const box = pane.getBoundingClientRect();
    const header = document.querySelector("header")!.getBoundingClientRect();
    // The map fades out toward the text, at the left when it stands beside it and else at the bottom.
    const beside = box.width >= 34 * 16;
    const shown = (part: Element) => {
      const { opacity, visibility } = getComputedStyle(part);
      return opacity !== "0" && visibility === "visible";
    };
    const styles = getComputedStyle(document.documentElement);
    return {
      sight: {
        left: box.left + (beside ? 72 : 0),
        top: Math.max(box.top, header.bottom, 0),
        right: box.right,
        bottom: Math.min(box.bottom - (beside ? 0 : 64), innerHeight),
      },
      pins: [...pane.querySelectorAll<HTMLElement>(".pin")].map((pin) => {
        const { left, top, width, height } = pin.getBoundingClientRect();
        return { id: pin.dataset.name!, x: left + width / 2, y: top + height / 2 };
      }),
      covers: [...pane.querySelectorAll(".pin, .name, .place, button, .hint")]
        .filter(shown)
        .map((part) => {
          const { left, top, right, bottom } = part.getBoundingClientRect();
          // The outline of a pin and the shadow of a name reach further than their boxes.
          const more = part.matches(".pin") ? 8 : part.matches(".place") ? 16 : 3;
          return { left: left - more, top: top - more, right: right + more, bottom: bottom + more };
        }),
      colours: Object.fromEntries(
        ["blossom", "flower", "vine"].map((tone) => [
          tone,
          styles.getPropertyValue(`--tone-${tone}`).trim(),
        ]),
      ),
    };
  });

const within = (box: Box, x: number, y: number) =>
  x > box.left && x < box.right && y > box.top && y < box.bottom;
const rgb = (hex: string) => [1, 3, 5].map((at) => parseInt(hex.slice(at, at + 2), 16));

/** The picture file itself, to compare the drawn ground with. */
const ground = sharp("src/lib/assets/map-1560.avif")
  .removeAlpha()
  .raw()
  .toBuffer({ resolveWithObject: true });

/** The pixels of the window and where every spot of the game has to be in them. */
async function survey(page: Page) {
  const window = page.viewportSize()!;
  // The picture and the places have to belong to the same moment.
  let before = await layout(page);
  let shot = await page.screenshot({ animations: "allow" });
  for (;;) {
    const after = await layout(page);
    if (JSON.stringify(after) === JSON.stringify(before)) break;
    before = after;
    shot = await page.screenshot({ animations: "allow" });
  }
  const { sight, pins: marks, covers, colours } = before;
  const { data, info } = await sharp(shot)
    .removeAlpha()
    .raw()
    .toBuffer({ resolveWithObject: true });
  const ratio = info.width / window.width;
  const colourAt = (x: number, y: number) => {
    const start = (Math.floor(y * ratio) * info.width + Math.floor(x * ratio)) * 3;
    return [data[start]!, data[start + 1]!, data[start + 2]!] as const;
  };

  // Two pins far apart tell where every spot of the game has to be.
  const at = new Map(marks.map((mark) => [mark.id, mark]));
  const [vine, creature] = ["vine", "creature"].map((id) => ({
    game: pins.find((pin) => pin.id === id)!,
    here: at.get(id)!,
  }));
  const scaleX = (creature!.here.x - vine!.here.x) / (creature!.game.x - vine!.game.x);
  const scaleY = (creature!.here.y - vine!.here.y) / (creature!.game.y - vine!.game.y);
  const place = (x: number, y: number) =>
    [
      vine!.here.x + (x - vine!.game.x) * scaleX,
      vine!.here.y + (y - vine!.game.y) * scaleY,
    ] as const;
  const free = (x: number, y: number) =>
    within(sight, x, y) && !covers.some((cover) => within(cover, x, y));
  const picture = await ground;
  const units = (mapImage.east - mapImage.west) / picture.info.width;
  /** The brightness of the drawn ground and of the picture file, at free points and `shift` beside them. */
  const compare = (shift: number) => {
    const pairs: { x: number; y: number; drawn: number; file: number }[] = [];
    for (let x = sight.left + 6; x < sight.right - 6; x += 9)
      for (let y = sight.top + 6; y < sight.bottom - 6; y += 9) {
        if (!free(x, y)) continue;
        const gx = vine!.game.x + (x + shift - vine!.here.x) / scaleX;
        const gy = vine!.game.y + (y + shift - vine!.here.y) / scaleY;
        const [px, py] = [
          Math.floor((gx - mapImage.west) / units),
          Math.floor((mapImage.north - gy) / units),
        ];
        if (px < 0 || py < 0 || px >= picture.info.width || py >= picture.info.height) continue;
        const start = (py * picture.info.width + px) * 3;
        const sum = (pixel: ArrayLike<number>, from = 0) =>
          pixel[from]! + pixel[from + 1]! + pixel[from + 2]!;
        pairs.push({ x, y, drawn: sum(colourAt(x, y)), file: sum(picture.data, start) });
      }
    return pairs;
  };
  return { at, colours, colourAt, compare, free, place, scaleX, scaleY };
}

/** Looks at the pixels of the window and tells what doesn't stand where the pins say. */
export async function misplaced(page: Page): Promise<{ faults: string[]; judged: number }> {
  const { at, colours, colourAt, compare, free, place, scaleX, scaleY } = await survey(page);
  const faults: string[] = [];
  if (Math.abs(scaleX + scaleY) > 0.01 * scaleX) faults.push(`scales ${scaleX} and ${scaleY}`);
  for (const pin of pins) {
    const [x, y] = place(pin.x, pin.y);
    const here = at.get(pin.id)!;
    if (Math.hypot(here.x - x, here.y - y) > 2) faults.push(`${pin.id} is off its place`);
  }

  let judged = 0;
  for (const { id, tone, points } of lines) {
    const colour = rgb(colours[tone]!);
    const seen = { dot: 0, dark: 0, neither: 0 };
    for (const [index, from] of points.slice(0, -1).entries()) {
      const [a, b] = [place(...from), place(...points[index + 1]!)];
      const length = Math.hypot(b[0] - a[0], b[1] - a[1]);
      for (let way = 0; way < length; way++) {
        const x = a[0] + ((b[0] - a[0]) * way) / length;
        const y = a[1] + ((b[1] - a[1]) * way) / length;
        if (!free(x, y)) continue;
        const near = [-1, 0, 1].flatMap((dx) => [-1, 0, 1].map((dy) => colourAt(x + dx, y + dy)));
        const far = (pixel: readonly number[]) =>
          Math.hypot(...pixel.map((value, channel) => value - colour[channel]!));
        if (near.some((pixel) => far(pixel) < 60)) seen.dot++;
        else if (near.some((pixel) => Math.max(...pixel) < 70)) seen.dark++;
        else seen.neither++;
      }
    }
    const total = seen.dot + seen.dark + seen.neither;
    if (total < 24) continue;
    judged++;
    if (seen.neither > 0.04 * total || seen.dot < 0.25 * total)
      faults.push(`the way "${id}" isn't at its place: ${JSON.stringify(seen)}`);
  }

  // The drawn ground has to follow the picture's own pattern better here than a few pixels beside.
  const alike = (shift: number) => {
    const pairs = compare(shift);
    if (pairs.length < 200) return undefined;
    const mean = (side: "drawn" | "file") =>
      pairs.reduce((all, pair) => all + pair[side], 0) / pairs.length;
    const [a, b] = [mean("drawn"), mean("file")];
    let [both, one, other] = [0, 0, 0];
    for (const { drawn: p, file: q } of pairs) {
      both += (p - a) * (q - b);
      one += (p - a) ** 2;
      other += (q - b) ** 2;
    }
    return both / Math.sqrt(one * other);
  };
  const [here, beside, behind] = [alike(0), alike(6), alike(-6)];
  if (here !== undefined && beside !== undefined && behind !== undefined) {
    judged++;
    if (here < beside || here < behind || here < 0.3)
      faults.push(`the ground is off: ${here.toFixed(2)} here, ${beside.toFixed(2)} beside`);
  }
  return { faults, judged };
}

/** How bright the ground is beside a pin and far from it, as shares of the picture file. */
export async function brightness(page: Page, id: string) {
  const { at, compare } = await survey(page);
  const pin = at.get(id)!;
  const near = { drawn: 0, file: 0 };
  const far = { drawn: 0, file: 0 };
  for (const { x, y, drawn, file } of compare(0)) {
    const away = Math.hypot(x - pin.x, y - pin.y);
    const part = away < 64 ? near : away > 220 ? far : undefined;
    if (!part) continue;
    part.drawn += drawn;
    part.file += file;
  }
  return { near: near.drawn / near.file, far: far.drawn / far.file };
}

/** Lets a test stop the map in the middle of a movement. Call it before the page opens. */
export const freezable = (page: Page) =>
  page.addInitScript(() => {
    const [ask, drop] = [requestAnimationFrame.bind(window), cancelAnimationFrame.bind(window)];
    const waiting = new Map<number, FrameRequestCallback>();
    let frozen = false;
    window.requestAnimationFrame = (run) => {
      const id = ask((now) => (frozen ? waiting.set(id, run) : run(now)));
      return id;
    };
    window.cancelAnimationFrame = (id) => {
      waiting.delete(id);
      drop(id);
    };
    Object.assign(window, {
      freezeMap(on: boolean) {
        frozen = on;
        if (on) return;
        ask((now) => {
          for (const [id, run] of [...waiting]) if (waiting.delete(id)) run(now);
        });
      },
    });
  });

/** Judges the pixels, also in the middle of a movement. */
export async function expectInPlace(page: Page, when: string): Promise<number> {
  const freeze = (on: boolean) =>
    page.evaluate(
      (value) => (window as unknown as { freezeMap(on: boolean): void }).freezeMap(value),
      on,
    );
  await freeze(true);
  // A fade mixes the colours, so it ends first.
  const faded = () =>
    page.evaluate(() => {
      const pane = document.querySelector('[aria-label="Map of the quest"]')!;
      const fades = pane.getAnimations({ subtree: true });
      const map = getComputedStyle(pane.querySelector("[role=group]")!).opacity;
      return map === "1" && fades.every((fade) => fade.playState !== "running");
    });
  await expect.poll(faded, when).toBe(true);
  // The browser scrolls softly after a turn of the wheel, and reading and looking take two steps.
  let top = -1;
  const scrolls = async () => {
    const before = top;
    top = await page.evaluate(() => scrollY);
    return top !== before;
  };
  await expect.poll(scrolls, { message: when, intervals: [100] }).toBe(false);
  let { faults, judged } = await misplaced(page);
  // A fade that began meanwhile has dimmed the picture, so the test looks again after it.
  while (!(await faded())) {
    await expect.poll(faded, when).toBe(true);
    ({ faults, judged } = await misplaced(page));
  }
  await freeze(false);
  expect(faults, when).toEqual([]);
  return judged;
}
