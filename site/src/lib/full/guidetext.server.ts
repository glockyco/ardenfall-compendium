// The written texts about quests, with links to everything that they name.
import type { GuideLink, GuideText } from "../../../../pipeline/src/publish/document.ts";
import { achievementUrl } from "./achievementlinks.server.ts";
import { castUrl } from "./cast.server.ts";
import { creation, itemAt, questUrlAt } from "./documents.server.ts";
import { factionNamed } from "./factionlinks.server.ts";
import { linked, type Piece } from "./links.ts";
import { placePath } from "./placelinks.ts";
import { itemUrl, versionUrl } from "./itemlinks.server.ts";

const urlOf = ({
  item,
  version,
  place,
  cast,
  spell,
  quest,
  achievement,
}: GuideLink): string | undefined =>
  item?.address
    ? version === null
      ? itemUrl(item)
      : versionUrl(itemAt(item.address), { label: version, name: item.name })
    : place
      ? placePath(place)
      : cast
        ? castUrl(cast)
        : spell
          ? `/spells/${spell.address}`
          : quest
            ? questUrlAt(quest.address)
            : achievement
              ? achievementUrl(achievement.address)
              : undefined;

const traitsIn = (text: string) =>
  creation.traits
    .map(({ name, address }) => ({ name: `${name} trait`, href: `/character#${address}` }))
    .filter(({ name }) => text.includes(name));

export function piecesOf({ text, links }: GuideText): Piece[] {
  const faction = / reputation with (?:the )?([\p{L}' ]+?)(?:$|[,.]| and )/u.exec(text)?.[1] ?? "";
  const href = factionNamed(faction)?.href;
  return linked(text, [
    ...links.flatMap((link) => {
      const url = urlOf(link);
      return url ? [{ name: link.text, href: url }] : [];
    }),
    ...(href ? [{ name: faction, href }] : []),
    ...traitsIn(text),
  ]);
}
