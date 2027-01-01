import type { AchievementDocument, QuestDocument } from "../../../../pipeline/src/publish/document.ts"; // prettier-ignore
import { listPath, told } from "./achievementlinks.server.ts";
import { quests, questUrlAt } from "./documents.server.ts";
import type { Piece } from "./links.ts";
import { achievementPhoto, photosOf } from "./photos.server.ts";
import { piecesOf } from "./guidetext.server.ts";
import { hasSharedScene, sceneAt } from "./quests.server.ts";

/** An achievement in the list. */
export interface Award {
  address: string;
  name: string;
  icon: string;
  /** The page of the quest, the place or the person where a player gets it, or the list of what it takes. */
  href?: string | undefined;
  texts: Piece[][];
  /** The endings that give it. */
  endings: { name: string; href: string }[];
}
/** Who starts a quest. Several quests start in one place, whose picture would stand there twice. */
const giverOf = ([start]: QuestDocument["starts"]) =>
  start?.page ? photosOf(start.page.kind, start.page.address).cutout : undefined;
/** All achievements in their groups. Those that give an ending away stand below their quests. */
export function awards() {
  const { all, groups } = told;
  const awardOf = ({ address, name, texts, explained, isSecret }: AchievementDocument): Award => ({
    address,
    name,
    icon: achievementPhoto(address, "icon").src,
    href: isSecret ? undefined : `/${explained[0]}`,
    texts: texts.map(piecesOf),
    endings: explained.flatMap((page) => {
      const [path = "", part] = page.split("#");
      const ending = quests.get(path.replace(/^quests\//, ""))?.guide?.endings.find(({ id }) => id === part);
      return ending ? [{ name: ending.name, href: `/${page}` }] : [];
    }), // prettier-ignore
  });
  const questOf = ([address, own]: [string, AchievementDocument[]]) => {
    const quest = quests.get(address)!;
    return { address, name: quest.name, href: questUrlAt(address)!, scene: sceneAt(quest), giver: hasSharedScene(quest) ? giverOf(quest.starts) : undefined, awards: own.map(awardOf) }; // prettier-ignore
  };
  return {
    listPath,
    count: all.length,
    groups: groups.map(({ id, heading, texts }) => {
      const own = all.filter(({ group }) => group === id);
      const secret = Map.groupBy(own.filter(({ isSecret }) => isSecret), ({ explained: [page = ""] }) => page.replace(/^quests\/|#.*$/g, "")); // prettier-ignore
      return {
        id,
        heading,
        texts: texts.map(piecesOf),
        awards: own.filter(({ isSecret }) => !isSecret).map(awardOf),
        quests: [...secret].map(questOf),
      };
    }),
  };
}
export type Awards = ReturnType<typeof awards>;
