import { type LoreFact, type LorePostText, type LoreSentence, postOf } from "./lore-text.ts";
import { BY_HAND, GuideError } from "./parse.ts";

// `lore/overview.md` is what the page of the lore tells before its questions. `##` begins one of its three parts, in
// which `###` names a power or a line of events and `####` an event. A list holds the pages that tell more.

/** A power, a line of events or an event, with what stands below its heading. */
interface Entry {
  readonly line: number;
  readonly name: string;
  readonly href: string | null;
  readonly settings: Map<string, string>;
  readonly text: LoreSentence[];
  post: LorePostText | null;
}
export interface LoreOverviewText {
  readonly head: Entry;
  readonly powers: Entry & { readonly all: Entry[] };
  readonly history: Entry & { readonly lines: (Entry & { readonly events: Entry[] })[] };
  readonly subjects: Entry & { readonly all: { readonly line: number; readonly name: string; readonly href: string; readonly about: string }[] }; // prettier-ignore
  readonly facts: LoreFact[];
  readonly byHand: LoreSentence[];
}

const SETTINGS = ["picture", "when", "part", "rules"];
const LINK = /^\[([^\]]+)\]\((\/\S+)\)$/;

export function parseLoreOverview(file: string, text: string): LoreOverviewText {
  const facts: LoreFact[] = [];
  const byHand: LoreSentence[] = [];
  const entry = (line: number, heading: string): Entry => {
    const [, name = heading, href = null] = LINK.exec(heading) ?? [];
    return { line, name, href, settings: new Map(), text: [], post: null };
  };
  const head = entry(1, "");
  const parts: Entry[] = [];
  const powers: Entry[] = [];
  const lines: (Entry & { readonly events: Entry[] })[] = [];
  const subjects: LoreOverviewText["subjects"]["all"] = [];
  let own = head;
  for (const [index, raw] of text.split("\n").entries()) {
    const line = index + 1;
    const fail = (problem: string): never => {
      throw new GuideError(file, line, problem);
    };
    const said = raw.replace(/<!-- .+? -->/g, "").trim();
    for (const [, comment = ""] of raw.matchAll(/<!-- (.+?) -->/g)) {
      const [, kind = "", rest = ""] = /^(\w+): (.+)$/.exec(comment) ?? [];
      const [, where, value] = /^((?:talk|page|word) .+?): (.+)$/.exec(comment) ?? [];
      if (said === "" && SETTINGS.includes(kind)) own.settings.set(kind, rest);
      else if (said.startsWith("> ") && kind === "post")
        own.post = postOf(file, line, said.slice(2), rest); // prettier-ignore
      else if (where !== undefined && value !== undefined) facts.push({ line, where, value });
      else if (BY_HAND.test(comment)) byHand.push({ line, text: comment });
      else fail(`nobody knows what "${comment}" is for here`);
    }
    const [, marks = "", heading = ""] = /^(#+) (.+)$/.exec(said) ?? [];
    const part = parts.at(-1)?.settings.get("part");
    if (marks === "##") parts.push((own = entry(line, heading)));
    else if (marks === "###" && part === "powers") powers.push((own = entry(line, heading)));
    else if (marks === "###" && part === "history") {
      const begun = { ...entry(line, heading), events: [] };
      lines.push(begun);
      own = begun;
    } else if (marks === "####" && lines.length > 0)
      lines.at(-1)!.events.push((own = entry(line, heading))); // prettier-ignore
    else if (said.startsWith("- ") && part === "subjects") {
      const [link = "", about] = said.slice(2).split(" | ");
      const [, name, href] = LINK.exec(link) ?? [];
      if (name === undefined || href === undefined || about === undefined) return fail("a subject is a link and a few words about it"); // prettier-ignore
      subjects.push({ line, name, href, about });
    } else if (marks === "#" || said === "" || said.startsWith("> ")) continue;
    else if (marks === "") own.text.push({ line, text: said });
    else fail("this heading belongs to nothing");
  }
  const partOf = (kind: string): Entry => parts.find(({ settings }) => settings.get("part") === kind) ?? missing(`it has no part ${kind}`); // prettier-ignore
  const missing = (problem: string, line = 1): never => {
    throw new GuideError(file, line, problem);
  };
  if (!head.settings.has("picture")) missing("it needs a picture");
  for (const one of lines.flatMap(({ events }) => events))
    if (!one.settings.has("picture") || !one.settings.has("when") || one.text.length === 0)
      missing(`"${one.name}" needs a picture, a time and a text`, one.line);
  for (const one of powers) if (one.text.length === 0) missing(`"${one.name}" needs a text`, one.line); // prettier-ignore
  return {
    head,
    powers: { ...partOf("powers"), all: powers },
    history: { ...partOf("history"), lines },
    subjects: { ...partOf("subjects"), all: subjects },
    facts,
    byHand,
  };
}
