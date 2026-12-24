import { expect, type Page } from "@playwright/test";
import sharp from "sharp";
import { lines, pins } from "../src/lib/guide/content.ts";
import { mapImage } from "../src/lib/map/area.ts";

/** A map on a page, and what stands on it. */
interface Subject {
  /** The name of its region. */
  region: string;
  /** The elements that stand for a spot of the game, with their ids. */
  anchors: string;
  /** Where each of them is in the game. */
  spots: readonly { id: string; x: number; y: number }[];
  /** The marks that the edge of the map must not cut. */
  marks: string;
  /** Everything that covers the canvas. */
  covers: string;
}
export const questMap: Subject = {
  region: "Map of the quest",
  anchors: ".pin",
  spots: pins,
  marks: ".pin",
  covers: ".pin, .name, .place, button, .hint",
};

/** What the page says about the map at one moment, in pixels of the window. */
interface Layout {
  /** The part of the map that can be judged: in the window, below the header and not faded out. */
  sight: Box;
  pins: { id: string; x: number; y: number }[];
  /** Names, pins and buttons, which cover the canvas. */
  covers: Box[];
  colours: Record<string, string>;
  /** Marks that the edge cuts while they show. */
  cut: string[];
}
interface Box {
  left: number;
  top: number;
  right: number;
  bottom: number;
}

const layout = (page: Page, { region, anchors, marks, covers }: Subject): Promise<Layout> =>
  page.evaluate(
    ({ region, anchors, marks, covers }) => {
      const pane = document.querySelector(`[role="region"][aria-label="${region}"]`)!;
      const box = pane.getBoundingClientRect();
      const header = document.querySelector("header")!.getBoundingClientRect();
      // The map fades out toward the text, at the left when it stands beside it and else at the bottom.
      const faded = getComputedStyle(pane.querySelector("[role=group]")!).maskImage !== "none";
      const beside = faded && box.width >= 34 * 16;
      const below = faded && !beside;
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
          bottom: Math.min(box.bottom - (below ? 64 : 0), innerHeight),
        },
        pins: [...pane.querySelectorAll<HTMLElement>(anchors)].map((pin) => {
          const { left, top, width, height } = pin.getBoundingClientRect();
          return {
            id: pin.dataset.name ?? pin.textContent!,
            x: left + width / 2,
            y: top + height / 2,
          };
        }),
        covers: [...pane.querySelectorAll(covers)].filter(shown).map((part) => {
          const { left, top, right, bottom } = part.getBoundingClientRect();
          // The outline of a pin and the shadow of a name reach further than their boxes.
          const more = part.matches(".pin") ? 8 : part.matches(".place, .map-name") ? 16 : 3;
          return { left: left - more, top: top - more, right: right + more, bottom: bottom + more };
        }),
        colours: Object.fromEntries(
          ["--tone-blossom", "--tone-flower", "--tone-vine", "--ink", "--ink-soft"].map((name) => [
            name,
            styles.getPropertyValue(name).trim(),
          ]),
        ),
        cut: [...pane.querySelectorAll<HTMLElement>(marks)].flatMap((mark) => {
          const { left, top, right, bottom } = mark.getBoundingClientRect();
          const inside =
            left >= box.left && top >= box.top && right <= box.right && bottom <= box.bottom;
          let opacity = 1;
          for (let part: Element = mark; part !== pane; part = part.parentElement!)
            opacity *= Number(getComputedStyle(part).opacity);
          return inside || opacity < 0.02 ? [] : [mark.dataset.name ?? mark.textContent!];
        }),
      };
    },
    { region, anchors, marks, covers },
  );

const within = (box: Box, x: number, y: number) =>
  x > box.left && x < box.right && y > box.top && y < box.bottom;
const rgb = (hex: string) => [1, 3, 5].map((at) => parseInt(hex.slice(at, at + 2), 16));

/** The picture file itself, to compare the drawn ground with. */
const ground = sharp("src/lib/assets/map-1560.avif")
  .removeAlpha()
  .raw()
  .toBuffer({ resolveWithObject: true });

/** The pixels of the window and where every spot of the game has to be in them. */
async function survey(page: Page, subject: Subject) {
  const window = page.viewportSize()!;
  // The picture and the places have to belong to the same moment.
  let before = await layout(page, subject);
  let shot = await page.screenshot({ animations: "allow" });
  for (;;) {
    const after = await layout(page, subject);
    if (JSON.stringify(after) === JSON.stringify(before)) break;
    before = after;
    shot = await page.screenshot({ animations: "allow" });
  }
  const { sight, pins: marks, covers, colours, cut } = before;
  const { data, info } = await sharp(shot)
    .removeAlpha()
    .raw()
    .toBuffer({ resolveWithObject: true });
  const ratio = info.width / window.width;
  const colourAt = (x: number, y: number) => {
    const start = (Math.floor(y * ratio) * info.width + Math.floor(x * ratio)) * 3;
    return [data[start]!, data[start + 1]!, data[start + 2]!] as const;
  };

  // The two that are farthest apart tell where every spot of the game has to be.
  const at = new Map(marks.map((mark) => [mark.id, mark]));
  const known = subject.spots.filter(({ id }) => at.has(id));
  const apart = (a: (typeof known)[number], b: typeof a) =>
    Math.min(Math.abs(a.x - b.x), Math.abs(a.y - b.y));
  const [one, two] = known
    .flatMap((a) => known.map((b) => [a, b] as const))
    .reduce((far, pair) => (apart(...pair) > apart(...far) ? pair : far));
  const [vine, creature] = [one, two].map((game) => ({ game, here: at.get(game.id)! }));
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
  return { at, colours, colourAt, compare, cut, free, known, place, scaleX, scaleY, sight };
}

type Survey = Awaited<ReturnType<typeof survey>>;

const near = (colourAt: Survey["colourAt"], x: number, y: number) =>
  [-1, 0, 1].flatMap((dx) => [-1, 0, 1].map((dy) => colourAt(x + dx, y + dy)));
const isColour = (pixels: (readonly number[])[], hex: string) => {
  const colour = rgb(hex);
  return pixels.some(
    (pixel) => Math.hypot(...pixel.map((value, channel) => value - colour[channel]!)) < 60,
  );
};
/** Points along a line in the window, one for each pixel. */
function* along(a: readonly [number, number], b: readonly [number, number]) {
  const length = Math.hypot(b[0] - a[0], b[1] - a[1]);
  for (let way = 0; way < length; way++)
    yield [a[0] + ((b[0] - a[0]) * way) / length, a[1] + ((b[1] - a[1]) * way) / length] as const;
}

/** What is wrong about the places of the elements and the edge. */
function strayed(seen: Survey): string[] {
  const { at, cut, known, place, scaleX, scaleY } = seen;
  const faults = cut.map((id) => `the edge cuts ${id}`);
  if (Math.abs(scaleX + scaleY) > 0.01 * scaleX) faults.push(`scales ${scaleX} and ${scaleY}`);
  for (const { id, ...spot } of known) {
    const [x, y] = place(spot.x, spot.y);
    const here = at.get(id)!;
    if (Math.hypot(here.x - x, here.y - y) > 2) faults.push(`${id} is off its place`);
  }
  return faults;
}

/** Whether the drawn ground follows the picture's own pattern better here than a few pixels beside. */
function offPicture({ compare, scaleX }: Survey): { faults: string[]; judged: number } {
  const faults: string[] = [];
  const alike = (shift: number) => {
    const pairs = compare(shift);
    // From far away the picture is too small to compare. The pins and the ways tell its place there.
    if (pairs.length < 200 || scaleX < 0.8) return undefined;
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
  let judged = 0;
  if (here !== undefined && beside !== undefined && behind !== undefined) {
    judged++;
    if (here < beside || here < behind || here < 0.3)
      faults.push(`the ground is off: ${here.toFixed(2)} here, ${beside.toFixed(2)} beside`);
  }
  return { faults, judged };
}

/** Tells what doesn't stand where the pins of the quest map say. */
export async function misplaced(page: Page): Promise<{ faults: string[]; judged: number }> {
  const seen = await survey(page, questMap);
  const ground = offPicture(seen);
  const faults = [...strayed(seen), ...ground.faults];
  let { judged } = ground;
  const { colourAt, colours, free, place } = seen;
  for (const { id, tone, points } of lines) {
    const found = { dot: 0, dark: 0, neither: 0 };
    for (const [index, from] of points.slice(0, -1).entries())
      for (const [x, y] of along(place(...from), place(...points[index + 1]!))) {
        if (!free(x, y)) continue;
        const pixels = near(colourAt, x, y);
        if (isColour(pixels, colours[`--tone-${tone}`]!)) found.dot++;
        else if (pixels.some((pixel) => Math.max(...pixel) < 70)) found.dark++;
        else found.neither++;
      }
    const total = found.dot + found.dark + found.neither;
    if (total < 24) continue;
    judged++;
    if (found.neither > 0.04 * total || found.dot < 0.25 * total)
      faults.push(`the way "${id}" isn't at its place: ${JSON.stringify(found)}`);
  }
  return { faults, judged };
}

/** The spots of an item, as its page shows them. */
export interface ItemSpots {
  names: Subject["spots"];
  /** Each dot, and the number of its pin when it is the first of its place. */
  dots: { x: number; y: number; certain: boolean; pin?: string }[];
}

/** Tells what doesn't stand where the document of an item says. */
export async function misplacedItem(page: Page, { names, dots }: ItemSpots) {
  const subject = {
    region: "Map",
    anchors: ".map-name",
    spots: names,
    marks: ".map-number",
    covers: ".map-name, button, .hint",
  };
  const seen = await survey(page, subject);
  const faults = strayed(seen);
  let judged = 0;
  const { colourAt, colours, free, place, sight } = seen;
  const buttons = new Map(
    await page.locator(".map-number").evaluateAll((all) =>
      all.map((button) => {
        const { left, top, width, height } = button.getBoundingClientRect();
        const opacity = Number(getComputedStyle(button).opacity);
        const middle = [left + width / 2, top + height / 2] as const;
        return [button.textContent!, { middle, opacity }] as const;
      }),
    ),
  );
  // With their outlines, the dots reach up to 7 pixels.
  const underDot = (x: number, y: number) =>
    dots.some((dot) => {
      const [left, top] = place(dot.x, dot.y);
      return Math.hypot(left - x, top - y) < 8;
    });
  for (const { x, y, certain, pin } of dots) {
    const spot = place(x, y);
    if (free(...spot)) {
      judged++;
      const colour = colours[certain ? "--tone-blossom" : "--ink-soft"]!;
      if (!isColour(near(colourAt, ...spot), colour)) faults.push(`no dot at ${x}, ${y}`);
    }
    const button = pin && buttons.get(pin);
    if (!button) continue;
    // A pin that had to make room is tied to its spot, and at the edge the tie fades with it.
    const tie = [...along(spot, button.middle)].filter(
      (point) => free(...point) && !underDot(...point),
    );
    if (tie.length < 5) continue;
    const drawn = tie.filter((point) => isColour(near(colourAt, ...point), colours["--ink"]!));
    if (button.opacity > 0 && button.opacity < 1) continue;
    judged++;
    if (button.opacity === 0 && drawn.length > 0) faults.push(`the tie of ${pin} is left alone`);
    if (button.opacity === 1 && drawn.length < 0.9 * tie.length)
      faults.push(`the tie of ${pin} isn't at its place`);
  }
  // The invented ground has a line every 100 metres.
  for (let west = -500; west <= -100; west += 100) {
    const found = { line: 0, none: 0 };
    for (let north = -1270; north < -210; north += 7) {
      // The lines that cross it have the same colour.
      if (Math.abs((((north % 100) + 100) % 100) - 50) > 38) continue;
      const [x, y] = place(west, north);
      if (![-8, 0, 8].every((beside) => free(x + beside, y))) continue;
      // From far away a line is thin and mixes with the ground, but it stays bluer than its sides.
      const blue = Math.max(...near(colourAt, x, y).map((pixel) => pixel[2]!));
      if (blue > colourAt(x - 8, y)[2]! + 12 && blue > colourAt(x + 8, y)[2]! + 12) found.line++;
      else found.none++;
    }
    if (found.line + found.none < 6 || place(west, 0)[0] < sight.left) continue;
    judged++;
    // Dots and their ties lie over it.
    if (found.none > 0.25 * (found.line + found.none))
      faults.push(`the ground isn't at ${west}: ${JSON.stringify(found)}`);
  }
  return { faults, judged };
}

/** How bright the ground is beside a pin and far from it, as shares of the picture file. */
export async function brightness(page: Page, id: string) {
  const { at, compare } = await survey(page, questMap);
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
export async function expectInPlace(
  page: Page,
  when: string,
  region = questMap.region,
  look = misplaced,
): Promise<number> {
  const freeze = (on: boolean) =>
    page.evaluate(
      (value) => (window as unknown as { freezeMap(on: boolean): void }).freezeMap(value),
      on,
    );
  await freeze(true);
  // A fade mixes the colours, so it ends first.
  const faded = () =>
    page.evaluate((name) => {
      const pane = document.querySelector(`[role="region"][aria-label="${name}"]`)!;
      const fades = pane.getAnimations({ subtree: true });
      const map = getComputedStyle(pane.querySelector("[role=group]")!).opacity;
      return map === "1" && fades.every((fade) => fade.playState !== "running");
    }, region);
  await expect.poll(faded, when).toBe(true);
  // The browser scrolls softly after a turn of the wheel, and reading and looking take two steps.
  let top = -1;
  const scrolls = async () => {
    const before = top;
    top = await page.evaluate(() => scrollY);
    return top !== before;
  };
  await expect.poll(scrolls, { message: when, intervals: [100] }).toBe(false);
  let { faults, judged } = await look(page);
  // A fade that began meanwhile has dimmed the picture, so the test looks again after it.
  while (!(await faded())) {
    await expect.poll(faded, when).toBe(true);
    ({ faults, judged } = await look(page));
  }
  await freeze(false);
  expect(faults, when).toEqual([]);
  return judged;
}
