import { join } from "node:path";
import sharp from "sharp";
import type { Entry } from "./record";

const COLUMNS = 4;
const ROWS = 6;
const WIDTH = 480;
const HEIGHT = 270;
const CAPTION = 34;

/** Draws all pictures of a run side by side, good ones first, and gives the files. */
export async function drawSheets(folder: string, entries: readonly Entry[]): Promise<string[]> {
  const drawn = entries
    .flatMap((entry) => ("failure" in entry ? [] : [entry]))
    .toSorted((one, other) => Number(one.problems.length > 0) - Number(other.problems.length > 0));
  const files: string[] = [];
  for (let first = 0; first < drawn.length; first += COLUMNS * ROWS) {
    const page = drawn.slice(first, first + COLUMNS * ROWS);
    const file = join(folder, `sheet-${files.length + 1}.jpg`);
    const layers = await Promise.all(
      page.map(async (entry, index) => {
        const left = (index % COLUMNS) * WIDTH;
        const top = Math.floor(index / COLUMNS) * (HEIGHT + CAPTION);
        const picture = await sharp(join(folder, entry.file))
          .resize(WIDTH, HEIGHT, { fit: "contain" })
          .toBuffer();
        return [
          { input: picture, left, top },
          { input: caption(entry.shot.name, entry.problems), left, top: top + HEIGHT },
        ];
      }),
    );
    await sharp({
      create: {
        width: COLUMNS * WIDTH,
        height: Math.ceil(page.length / COLUMNS) * (HEIGHT + CAPTION),
        channels: 3,
        background: "#181818",
      },
    })
      .composite(layers.flat())
      .jpeg({ quality: 85 })
      .toFile(file);
    files.push(file);
  }
  return files;
}

function caption(name: string, problems: readonly string[]): Buffer {
  const text = (value: string) =>
    value.replaceAll("&", "&amp;").replaceAll("<", "&lt;").replaceAll(">", "&gt;");
  return Buffer.from(
    `<svg xmlns="http://www.w3.org/2000/svg" width="${WIDTH}" height="${CAPTION}" font-family="Helvetica, sans-serif">
      <text x="6" y="14" font-size="13" fill="#ffffff">${text(name)}</text>
      <text x="6" y="29" font-size="11" fill="#ff9a6b">${text(problems.join(" ").slice(0, 80))}</text>
    </svg>`,
  );
}
