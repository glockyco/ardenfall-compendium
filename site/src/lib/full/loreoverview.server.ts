import type { LoreOverviewDocument } from "../../../../pipeline/src/publish/document.ts";
import type { CardItem } from "./cards.ts";
import { pictureOf } from "./cast.server.ts";
import { factions, lore } from "./documents.server.ts";
import { homeWorld } from "./homeworld.server.ts";
import { cardOf, pictureFor, piecesOf, subjects as loreSubjects } from "./lore.server.ts";
import { slug } from "./marks.ts";
import { iconUrl } from "./pictures.ts";

// It stands apart from `lore.server.ts`, because the pages of people read that and the map of the world reads them.

/** Who rules, what happened and which pages tell more. */
function overviewOf({ picture, intro, post, powers, history, subjects }: LoreOverviewDocument) {
  const emblemOf = (href: string) => factions.get(href.replace("/factions/", ""))?.icon ?? null;
  return {
    picture: pictureFor({ picture }),
    intro: intro.map(piecesOf),
    post,
    powers: {
      title: powers.title,
      text: powers.text ? piecesOf(powers.text) : [],
      post: powers.post,
      all: powers.all.map(({ name, href, rules, text, post: added }) => {
        const emblem = href ? emblemOf(href) : null;
        return { name, href: href ?? undefined, rules, text: piecesOf(text), post: added, emblem: emblem ? iconUrl(emblem) : undefined }; // prettier-ignore
      }),
    },
    world: homeWorld(),
    history: {
      ...history,
      lines: history.lines.map(({ title, events }) => ({
        title,
        events: events.map(({ name, when, picture: own, text }) => ({ name, when, picture: pictureFor({ picture: own }), text: piecesOf(text) })), // prettier-ignore
      })),
    },
    subjects: {
      title: subjects.title,
      cards: subjects.all.map(({ name, href, line }): CardItem => ({ name, href, line, picture: pictureFor(loreSubjects.get(href.replace("/lore/", "")) ?? { picture: href.slice(1) }), kind: "places" })), // prettier-ignore
    },
  };
}

export function loreOverview() {
  const { overview, description, groups, books } = lore;
  return {
    overview: overviewOf(overview),
    description,
    groups: groups.map(({ title, questions: own }) => ({ id: slug(title), title, cards: own.map(cardOf) })), // prettier-ignore
    books: books.map(({ text, books: own }) => ({
      text,
      books: own.map(({ name, address }) => ({ name, href: `/items/${address}`, look: pictureOf(address!) })), // prettier-ignore
    })),
  };
}
