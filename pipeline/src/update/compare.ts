import { Voices } from "../publish/voices.ts";
import { Evidence } from "../reach/evidence.ts";
import { byClass } from "../reach/reach.ts";
import { fitPlays, type PlayRecord } from "../reach/plays.ts";
import type { Finding } from "../snapshot/findings.ts";
import type { LoadedSnapshot } from "../snapshot/load.ts";
import { nameOf } from "../snapshot/names.ts";
import { changedAreas } from "./areas.ts";
import { changedClasses, type Judged } from "./classes.ts";
import { openedGround } from "./ground.ts";
import { newKinds } from "./kinds.ts";
import { whereIs } from "./where.ts";

/** What a person has to decide before the pages follow the game from one export to the next. */
export function compareExports(
  before: LoadedSnapshot,
  after: LoadedSnapshot,
  records: readonly PlayRecord[],
): Finding[] {
  const judge = (loaded: LoadedSnapshot) => {
    const plays = fitPlays(loaded, records);
    return { loaded, plays, evidence: new Evidence(loaded, plays) };
  };
  const [old, now] = [judge(before), judge(after)];
  return [
    ...newKinds(before.snapshot, after.snapshot),
    ...changedAreas(before, after),
    ...openedGround(old, now),
    ...changedClasses(old, now),
    ...now.plays.expired.map(({ record, reason }): Finding => {
      const { kind, id, did, on } = record;
      const row = after.rows[kind].get(id);
      const what = row === undefined ? `${kind} ${id}` : `${kind} ${nameOf(row) ?? id} ${whereIs(after, row.position)}`; // prettier-ignore
      return {
        rule: "update play expired",
        subject: JSON.stringify(record),
        message: `The record of ${on} for the ${what} no longer counts. ${reason} It said: ${did} Does someone try it again, or does the record go?`,
      };
    }),
    ...contradictions(after, now.plays.fitting),
    ...newQuotes(old, now),
  ];
}

/** The quotes at the top of a page that the last export didn't have there. */
function newQuotes(old: Judged, now: Judged): Finding[] {
  const known = new Set(quotesOf(old).map(({ text }) => text));
  return quotesOf(now)
    .filter(({ text }) => !known.has(text))
    .map(({ name, text }) => ({
      rule: "update quote chosen",
      subject: `${name}\n${text}`,
      message: `The page of ${name} now opens with "${text}" Does that tell a player who they are?`,
    }));
}

function quotesOf({
  loaded,
  evidence,
}: Judged): { readonly name: string; readonly text: string }[] {
  const voices = new Voices(loaded.snapshot.dialogues);
  return loaded.snapshot.people.flatMap((person) => {
    if (person.facts.randomName || evidence.of("person", person.id).kind === "unavailable")
      return [];
    const text = voices.of(person);
    return text === null ? [] : [{ name: nameOf(person) ?? person.id, text }];
  });
}

/** Records of something that the calculation rules out. One of the two is wrong. */
function contradictions(
  loaded: LoadedSnapshot,
  fitting: ReturnType<typeof fitPlays>["fitting"],
): Finding[] {
  if (fitting.length === 0) return [];
  const calculated = new Evidence(loaded, { fitting: [] });
  return fitting.flatMap(({ kind, id, on, row }) =>
    byClass<Finding[]>(calculated.of(kind, id), {
      reachable: () => [],
      unconfirmed: () => [],
      unavailable: ({ reason }) => [
        {
          rule: "update play contradicted",
          subject: `${kind} ${id}\n${reason}`,
          message: `Someone got to the ${kind} ${nameOf(row) ?? id} ${whereIs(loaded, row.position)} on ${on}, but the calculation says: ${reason} Which one is wrong?`,
        },
      ],
    }),
  );
}
