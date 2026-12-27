// Takes the icons of the achievements from Steam and stops when Steam has others than the documents.
//
//   bun run --cwd site achievements <Steam app> <documents>
//
// It writes `photos/achievements/<address>/icon.webp` into the folder of the documents.
import { mkdir, readFile } from "node:fs/promises";
import { join } from "node:path";
import sharp from "sharp";
import type { AchievementsDocument } from "../../pipeline/src/publish/document.ts";

interface OnSteam {
  internal_name: string;
  localized_name: string;
  icon: string;
}
const [app, documents, ...rest] = Bun.argv.slice(2);
if (!app || !documents || rest.length > 0)
  throw new Error("usage: achievements <Steam app> <documents>");
const { all } = JSON.parse(
  await readFile(join(documents, "achievements.json"), "utf8"),
) as AchievementsDocument;
const answer = await fetch(
  `https://api.steampowered.com/IPlayerService/GetGameAchievements/v1/?appid=${app}&language=english`,
);
if (!answer.ok) throw new Error(`Steam answers with ${answer.status}`);
const { response } = (await answer.json()) as { response: { achievements?: OnSteam[] } };
const onSteam = response.achievements ?? [];
const told = (keys: { key: string; name: string }[]) =>
  keys.map(({ key, name }) => `${key} ${name}`).toSorted().join("\n"); // prettier-ignore
const theirs = told(onSteam.map((one) => ({ key: one.internal_name, name: one.localized_name })));
if (theirs !== told([...all]))
  throw new Error(`the documents tell of other achievements than Steam:\n${theirs}`);

const SIZE = 192;
const GROUND = "#171013";
/** So many of the points around a drawing that reaches the edges are light. */
const FULL = { light: 90, share: 1 / 6 };
for (const { key, address } of all) {
  const { icon } = onSteam.find((one) => one.internal_name === key)!;
  const found = await fetch(
    `https://shared.akamai.steamstatic.com/community_assets/images/apps/${app}/${icon}`,
  );
  if (!found.ok) throw new Error(`Steam has no icon for ${address}`);
  // The game's own frame around each icon is cut off, because the site sets it in a painted ring.
  const picture = sharp(await found.arrayBuffer());
  const { width = 0 } = await picture.metadata();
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
  const folder = join(documents, "photos/achievements", address);
  await mkdir(folder, { recursive: true });
  await sharp(await sharp(cut).resize(inner).png().toBuffer())
    .extend({ top: border, bottom: border, left: border, right: border, background: GROUND })
    .webp({ quality: 82 })
    .toFile(join(folder, "icon.webp"));
}
console.warn(`${all.length} icons`);
