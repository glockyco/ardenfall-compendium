// Takes the icons of the achievements from Steam and stops when Steam has others than the documents.
//
//   bun run --cwd site achievements <Steam app> <documents> [Steam's file]
//
// It writes `photos/achievements/<address>/icon.webp` into the folder of the documents.
//
// Steam tells nobody the achievements of a game before its release. The program itself has them once somebody has
// started the game, as `appcache/stats/UserGameStatsSchema_<app>.bin` in its folder.
import { mkdir, readFile } from "node:fs/promises";
import { join } from "node:path";
import sharp from "sharp";
import type { AchievementsDocument } from "../../pipeline/src/publish/document.ts";

interface OnSteam {
  internal_name: string;
  localized_name: string;
  icon: string;
  hidden: boolean;
}
type Tree = { [name: string]: Tree | string | number };
/** Reads the binary form in which Steam keeps its settings: a kind, a name that ends with a zero, and the value. */
function treeOf(bytes: Buffer): Tree {
  let at = 0;
  const text = () => {
    const end = bytes.indexOf(0, at);
    const found = bytes.toString("utf8", at, end);
    at = end + 1;
    return found;
  };
  const read = (): Tree => {
    const tree: Tree = {};
    while (at < bytes.length) {
      const kind = bytes[at++];
      if (kind === 8) break;
      const name = text();
      if (kind === 0) tree[name] = read();
      else if (kind === 1) tree[name] = text();
      else if (kind === 2) {
        tree[name] = bytes.readInt32LE(at);
        at += 4;
      } else throw new Error(`Steam's file holds a value of the unknown kind ${kind}`);
    }
    return tree;
  };
  return read();
}
const below = (tree: Tree | string | number | undefined, name: string) =>
  typeof tree === "object" ? tree[name] : undefined;
const all = (tree: Tree | string | number | undefined) =>
  typeof tree === "object" ? Object.values(tree) : [];

async function inFile(app: string, file: string): Promise<OnSteam[]> {
  const stats = all(below(below(treeOf(await readFile(file)), app), "stats"));
  return stats.flatMap((stat) =>
    all(below(stat, "bits")).map((bit) => {
      const shown = below(bit, "display");
      return {
        internal_name: String(below(bit, "name")),
        localized_name: String(below(below(shown, "name"), "english")),
        icon: String(below(shown, "icon")),
        hidden: String(below(shown, "hidden")) === "1",
      };
    }),
  );
}
async function published(app: string): Promise<OnSteam[]> {
  const answer = await fetch(
    `https://api.steampowered.com/IPlayerService/GetGameAchievements/v1/?appid=${app}&language=english`,
  );
  if (!answer.ok) throw new Error(`Steam answers with ${answer.status}`);
  const { response } = (await answer.json()) as { response: { achievements?: OnSteam[] } };
  return response.achievements ?? [];
}

const [app, documents, file, ...rest] = Bun.argv.slice(2);
if (!app || !documents || rest.length > 0)
  throw new Error("usage: achievements <Steam app> <documents> [Steam's file]");
const { all: written } = JSON.parse(
  await readFile(join(documents, "achievements.json"), "utf8"),
) as AchievementsDocument;
const onSteam = file ? await inFile(app, file) : await published(app);
if (onSteam.length === 0) throw new Error(`Steam doesn't tell the achievements of ${app} yet`);
const told = (keys: { key: string; name: string }[]) =>
  keys.map(({ key, name }) => `${key} ${name}`).toSorted().join("\n"); // prettier-ignore
const theirs = told(onSteam.map((one) => ({ key: one.internal_name, name: one.localized_name })));
if (theirs !== told([...written]))
  throw new Error(`the documents tell of other achievements than Steam:\n${theirs}`);
const open = written.filter(({ key, isSecret }) => !isSecret && onSteam.find((one) => one.internal_name === key)!.hidden); // prettier-ignore
if (open.length > 0)
  throw new Error(`Steam hides ${open.map(({ name }) => name).join(", ")}, and the documents don't`); // prettier-ignore

const SIZE = 192;
const GROUND = "#171013";
/** So many of the points around a drawing that reaches the edges are light. */
const FULL = { light: 90, share: 1 / 6 };
/** The light that a drawing needs to stand out in its small ring, and from which on a point belongs to it. */
const DRAWN = { light: 185, from: 60 };
for (const { key, address } of written) {
  const { icon } = onSteam.find((one) => one.internal_name === key)!;
  const found = await fetch(
    `https://shared.akamai.steamstatic.com/community_assets/images/apps/${app}/${icon}`,
  );
  if (!found.ok) throw new Error(`Steam has no icon for ${address}`);
  // The game's own frame around each icon is cut off, because the site sets it in a painted ring.
  const picture = sharp(await found.arrayBuffer());
  const { width } = await picture.metadata();
  const edge = Math.round(width * 0.08);
  const cut = await picture
    .extract({ left: edge, top: edge, width: width - 2 * edge, height: width - 2 * edge })
    .png()
    .toBuffer();
  // A drawing that reaches the edges fills the circle. The others need room to fit into it.
  const small = 64;
  const points = await sharp(cut).resize(small, small).greyscale().raw().toBuffer();
  const rim = [...points].filter((_, at) => {
    const [x, y] = [at % small, Math.floor(at / small)];
    return Math.min(x, y, small - 1 - x, small - 1 - y) === 1;
  });
  const isFull = rim.filter((light) => light > FULL.light).length > rim.length * FULL.share;
  const inner = isFull ? SIZE : Math.round(SIZE * 0.76);
  const border = Math.round((SIZE - inner) / 2);
  const drawing = [...points].filter((light) => light > DRAWN.from).toSorted((a, b) => a - b);
  // The full game draws all of its icons in one dark gold. The ground keeps its color.
  const lift = isFull ? 1 : Math.max(1, DRAWN.light / drawing[Math.floor(drawing.length * 0.95)]!);
  const dark = [0x17, 0x10, 0x13].map((part) => part * (1 - lift));
  const folder = join(documents, "photos/achievements", address);
  await mkdir(folder, { recursive: true });
  await sharp(
    await sharp(cut).removeAlpha().linear([lift, lift, lift], dark).resize(inner).png().toBuffer(),
  )
    .extend({ top: border, bottom: border, left: border, right: border, background: GROUND })
    .webp({ quality: 82 })
    .toFile(join(folder, "icon.webp"));
}
console.warn(`${written.length} icons`);
