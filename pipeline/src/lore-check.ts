// Compares every quotation and every fact of the lore with the export, for the samples.
//
//   bun pipeline/src/lore-check.ts <documents> <snapshot>
import { existsSync, readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { holds, plain } from "./guides/facts.ts";
import { parseLore } from "./guides/lore.ts";
import type { PersonDocument } from "./publish/document.ts";
import { linesOf } from "./publish/talks.ts";

const [documents = "", snapshot = ""] = Bun.argv.slice(2);
const json = (path: string) => JSON.parse(readFileSync(path, "utf8")) as unknown;
interface Told {
  id: string;
  graph?: { nodes: { id: number; lines: string[] }[] };
  spellings: string[];
  definition: string | null;
}
const listOf = (name: string): Told[] => {
  const read = json(join(snapshot, `${name}.json`));
  return Array.isArray(read) ? read : (Object.values(read as object).find(Array.isArray) as Told[]);
};
const dialogues = listOf("dialogues");
const people = readdirSync(join(documents, "people")).map((file) => json(join(documents, "people", file)) as PersonDocument); // prettier-ignore

interface Row {
  id: string;
  character: { id: string } | null;
  facts: { name: string };
}
const rows = listOf("people") as unknown as Row[];
const questText = (listOf("quests") as unknown as { objects: unknown[] }[]).flatMap(({ objects }) => objects.map((one) => JSON.stringify(one))); // prettier-ignore
/** Whether the conversation is given to someone with the name, by themselves or by a quest. */
function isTheirs(where: string, name: string): boolean {
  const [, first = "", second = ""] = /^talk (\w+)(?:\.(\d+))?/.exec(where) ?? [];
  const ids = dialogues.map(({ id }) => id).filter((id) => id.startsWith(first) && id.split(".")[1]!.replace("-", "").startsWith(second)); // prettier-ignore
  const own = rows.filter(({ facts }) => facts.name === name);
  const holds = (text: string) => ids.some((id) => text.includes(id));
  return own.some((one) => holds(JSON.stringify(one)) || questText.some((text) => holds(text) && (text.includes(one.id) || (one.character !== null && text.includes(one.character.id))))); // prettier-ignore
}

const textsIn = (value: unknown): string[] =>
  typeof value === "string" ? [value] : typeof value === "object" && value !== null ? Object.values(value).flatMap(textsIn) : []; // prettier-ignore
const pageOf = (page: string) => json(join(documents, `${page}.json`));

/** The whole text of the spot, whose paragraphs belong together. */
function at(where: string): string {
  const [kind = "", rest = ""] = where.split(/ (.*)/);
  if (kind === "page") return textsIn(pageOf(rest)).join(" ");
  if (kind === "word") return textsIn((json(join(documents, "words.json")) as { name: string }[]).filter(({ name }) => name === rest)).join(" "); // prettier-ignore
  const [, first = "", second = "", number = ""] = /^(\w+)(?:\.(\d+))? #(\d+)$/.exec(rest) ?? [];
  const found = dialogues.filter(({ id }) => id.startsWith(first) && id.split(".")[1]!.replace("-", "").startsWith(second)); // prettier-ignore
  const nodes = found.flatMap(({ graph }) => graph?.nodes.filter(({ id }) => String(id) === number) ?? []); // prettier-ignore
  if (second && found.length !== 1) throw new Error(`${found.length} conversations begin with ${first}.${second}`); // prettier-ignore
  if (nodes.length === 0) throw new Error(`there is no node ${rest}`);
  return nodes.map(({ lines }) => lines.join(" ")).join(" | ");
}

/** Each part of a shortened quotation, in its order. */
function isSaid(text: string, quote: string): boolean {
  let from = 0;
  for (const part of quote.split("[...]").map(plain).filter(Boolean)) {
    const found = text.indexOf(part, from);
    if (found < 0 || !holds(text.slice(found), part)) return false;
    from = found + part.length;
  }
  return true;
}

const problems: string[] = [];
const folder = join(import.meta.dirname, "../guides-full/lore");
const files = readdirSync(folder);
let checked = 0;
const check = (file: string, line: number, test: () => string | null) => {
  checked++;
  try {
    const problem = test();
    if (problem) problems.push(`${file}, line ${line}: ${problem}`);
  } catch (error) {
    problems.push(`${file}, line ${line}: ${error instanceof Error ? error.message : String(error)}`); // prettier-ignore
  }
};
const saysIn = (person: PersonDocument) => (person.talk ? linesOf(person.talk) : []);
for (const file of files) {
  const question = parseLore(file, readFileSync(join(folder, file), "utf8"));
  for (const { line, where, value } of question.facts)
    check(file, line, () => (isSaid(plain(at(where)), value) ? null : `${where} doesn't say "${value}"`)); // prettier-ignore
  for (const { voices } of question.sections)
    for (const { line, where, quote, name, href, during } of voices) {
      check(file, line, () => (isSaid(plain(at(where)), quote) ? null : `${name} doesn't say this in ${where}`)); // prettier-ignore
      check(file, line, () => (existsSync(join(documents, `${href.slice(1)}.json`)) ? null : `there is no page ${href}`)); // prettier-ignore
      const person = people.find(({ address }) => href === `/people/${address}`);
      // The words belong to the person, and not to somebody else in the same conversation.
      // A conversation that nobody holds still lies in the files, so the words alone say nothing about who speaks.
      if (where.startsWith("talk")) check(file, line, () => (isTheirs(where, name) ? null : `nobody gives ${where} to ${name}`)); // prettier-ignore
      if (during) check(file, line, () => (existsSync(join(documents, `${during}.json`)) ? null : `there is no page ${during}`)); // prettier-ignore
      else if (person?.talk) check(file, line, () => (saysAll(person, quote) ? null : `the page of ${name} doesn't hold these words`)); // prettier-ignore
    }
  for (const { line, page, except, words } of question.silences)
    check(file, line, () => {
      const about = new RegExp(`\\b(?:${words})\\b`, "i");
      const there = people.filter(({ places }) => places.some(({ place }) => `places/${place.address}` === page)); // prettier-ignore
      if (there.every(({ talk }) => talk === null)) return `nobody in ${page} says anything`;
      const who = there
        .filter(({ address }) => !except.includes(address))
        .filter((one) => saysIn(one).some((said) => about.test(JSON.stringify(said))));
      return who.length > 0 ? `${who.map(({ name }) => name).join(", ")} speak of it` : null;
    });
}
// The cards of the entry page quote one line each.
const list = "lore.md";
for (const [index, text] of readFileSync(join(folder, "..", list), "utf8")
  .split("\n")
  .entries()) {
  const [, , , quote, , where] = text.split(" | ");
  if (quote && where) check(list, index + 1, () => (isSaid(plain(at(where)), quote) ? null : `${where} doesn't say "${quote}"`)); // prettier-ignore
}
function saysAll(person: PersonDocument, quote: string): boolean {
  const text = plain(JSON.stringify(person.talk).replace(/\\n/g, " ").replace(/\\"/g, '"'));
  return quote.split("[...]").flatMap((part) => part.split(/(?<=[.!?]) |\*[^*]*\*/)).map(plain).filter(Boolean).every((part) => text.includes(part)); // prettier-ignore
}
console.log(`${checked} checks, ${problems.length} problems`);
if (problems.length > 0) {
  console.error(problems.join("\n"));
  process.exit(1);
}
