import type {
  CastLink,
  Condition,
  Source,
  Version,
} from "../../../../pipeline/src/publish/document.ts";
import { questUrl } from "./quests.server.ts";
import { castUrl, faceOf } from "./cast.server.ts";
import type { SourceRow, VersionSources } from "./itemsources.ts";
import { linked, type Piece } from "./links.ts";
import {
  conditionsOf,
  giver,
  goTo,
  isUnconfirmed,
  markOf,
  placeKey,
  told,
  valueOf,
  waysOf,
  worth,
} from "./sources.ts";

/** So many sources of each way stand open. A fold that would hide only a few is left out. */
const SOME = 4;
const FEW = 2;

const placeUrl = (address: string) => `/places/${address}`;
const sentence = (text: string) => (/[.!?]$/.test(text) ? text : `${text}.`);

/** A sentence with links to the keys and items that it is about, also to those that it doesn't name. */
function piecesOf(text: string, items: Condition["items"]): Piece[] {
  const things = items.flatMap(({ name, address }) =>
    address ? [{ name, href: `/items/${address}` }] : [],
  );
  const pieces = linked(sentence(text), things);
  const unsaid = things.filter(({ href }) => !pieces.some((piece) => piece.href === href));
  return [...pieces, ...unsaid.flatMap(({ name, href }) => [{ text: " " }, { text: name, href }])];
}
/** Sentences one after the other. */
const joined = (sentences: readonly Piece[][]) =>
  sentences.flatMap((pieces, at) => (at > 0 ? [{ text: " " }, ...pieces] : pieces));
/** What a player needs or risks. */
const toldOf = (condition: Condition) =>
  piecesOf(
    condition.kind === "unconfirmed" ? `Unconfirmed. ${condition.text}` : told(condition),
    condition.items,
  );

/** Whoever has a name stands first. A chest is only known by its place. */
const isSomeone = ({ kind, from }: Source) =>
  from !== null && /^(?:shop|person|minko|creature|gift|reward)$/.test(kind);

const faceUrl = (page: CastLink | null) =>
  page ? faceOf(page.kind, page.address)?.srcset.split(" ")[0] : undefined;

export function rowOf(source: Source, id: string): SourceRow {
  const { place, page, from, kind, count, chance } = source;
  const first = place && { text: place.name, href: placeUrl(place.address) };
  const ways: Piece[] = (place?.entrances ?? []).flatMap(({ place: name, address }, at) => [
    { text: at === 0 ? "Way in: " : " or " },
    { text: name, href: placeUrl(address) },
  ]);
  const someone = isSomeone(source);
  const name = someone ? from! : (first?.text ?? giver(source));
  const quest = kind === "reward" && from !== null ? questUrl(from) : undefined;
  const href = quest ?? (someone ? castUrl(page) : first?.href);
  const face = faceUrl(page);
  const { note } = worth(source);
  /** What the heading of the group doesn't say already. */
  const what = kind === "gift" ? "Gift" : kind === "reward" ? "Reward" : /^(?:lying|plant)$/.test(kind) ? "" : giver(source); // prettier-ignore
  const beside = [
    ...(someone ? [[{ text: what }]].filter(() => /^(?:gift|reward)$/.test(kind)) : what && place ? [[{ text: what }]] : []), // prettier-ignore
    ...(someone && first ? [[first]] : []),
    ...(ways.length > 0 ? [ways] : []),
  ].flatMap((pieces, at) => (at > 0 ? [{ text: ". " }, ...pieces] : pieces));
  const details = joined([
    ...(note ? [[{ text: sentence(note.replace(/^./, (letter) => letter.toUpperCase())) }]] : []), // prettier-ignore
    ...conditionsOf(source)
      .filter(({ kind: about }) => about !== "theft")
      .map(toldOf),
  ]);
  const { value, unit, many } = valueOf(source);
  const doubt = source.conditions.find(({ kind: about }) => about === "unconfirmed");
  return {
    id,
    name,
    ...(place && place.name !== name ? { label: place.name } : {}),
    ...(href ? { href } : {}),
    // How many people or creatures give it. Of chests, the second line says so.
    ...(many
      ? { many }
      : someone && count > 1 && chance.kind !== "certain"
        ? { many: `${count}` }
        : {}),
    ...(value ? { value } : {}),
    ...(unit ? { unit } : {}),
    lines: [beside, details].filter(({ length }) => length > 0),
    ...(source.conditions.some(({ kind: about }) => about === "theft") ? { isTheft: true } : {}),
    kind: markOf[kind],
    ...(face ? { face } : {}),
    ...(doubt ? { unconfirmed: doubt.text } : {}),
    spots: goTo(source).map(({ x, z }) => ({ x, z })),
  };
}

/** The recipes that make a version, with how a player learns them. */
export const recipesOf = ({ sources }: Pick<Version, "sources">) =>
  sources.flatMap(({ recipe, conditions }) => {
    if (!recipe) return [];
    // The recipe itself says at which skill each strength comes out.
    const others = conditions.filter(({ kind }) => kind !== "skill");
    const learned = joined(others.map(({ text, items }) => piecesOf(text, items)));
    return [{ facts: recipe, learned }];
  });

/** How sure the best source of a way is, from 0 for one that is always there. A shop that always has it is one too. */
const rank = (sources: readonly Source[]) =>
  Math.min(...sources.map(({ chance }) => (chance.kind === "certain" ? 0 : 1 - chance.any)));

/** One of each place first, so that the open rows lead to different places. */
function spread(sources: readonly Source[]): Source[] {
  const seen = new Set<string>();
  const isNew = (source: Source) => {
    const key = placeKey(source) ?? giver(source);
    return !seen.has(key) && Boolean(seen.add(key));
  };
  const [first, others] = [[] as Source[], [] as Source[]];
  for (const source of sources) (isNew(source) ? first : others).push(source);
  return [...first, ...others];
}

/** Every source of a version but its recipes: the certain ways first, and what nobody has confirmed at the end. */
export function sourcesOf({ sources: all }: Pick<Version, "sources">, at: number): VersionSources {
  const sources = all.filter(({ recipe }) => !recipe);
  const sure = sources.filter((source) => !isUnconfirmed(source));
  const unsure = sources.filter(isUnconfirmed);
  const parts = (some: readonly Source[]) =>
    waysOf(some)
      .toSorted((a, b) => rank(a.rows) - rank(b.rows))
      .map(({ id, title, rows }) => {
        const own = spread(rows);
        return { id, title, rows: own, open: own.length - SOME <= FEW ? own.length : SOME };
      });
  let count = 0;
  const numbered = (source: Source) => rowOf(source, `source-${at + 1}-${++count}`);
  return {
    groups: parts(sure.length > 0 ? sure : unsure).map((part) => ({
      ...part,
      rows: part.rows.map(numbered),
    })),
    unsure: sure.length > 0 ? parts(unsure).flatMap(({ rows }) => rows.map(numbered)) : [],
  };
}
