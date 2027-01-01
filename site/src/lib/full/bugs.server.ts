// The known bugs of the game. A note about one on the page of an item or a place or in a rule comes from here, so that it goes away
// with the bug.
import { readFileSync } from "node:fs";
import { join } from "node:path";
import type { BugDocument } from "../../../../pipeline/src/publish/document.ts";
import { gameVersion } from "#lib/build.ts";
import { bugsPath } from "#lib/site.ts";
import { lookOf } from "./cast.server.ts";
import { documentsFolder, sure } from "./documents.server.ts";
import { piecesOf } from "./guidetext.server.ts";
import { behind, inOne, type Piece } from "./links.ts";
import { photosOf } from "./photos.server.ts";
import { figureOf, type Look, viewOf } from "./photos.ts";

export interface Bug {
  id: string;
  title: string;
  text: Piece[];
  /** Empty when nothing helps. */
  help: Piece[];
  how: Piece[];
  cause: Piece[];
  look: Look;
  search: string;
  /** The last version in which somebody saw it. Null when it is the one that the site shows. */
  lastSeen: string | null;
}
/** What the page of something says about a bug. */
export interface BugNote {
  href: string;
  text: string;
  lastSeen: string | null;
}

const all = JSON.parse(readFileSync(join(documentsFolder, "bugs.json"), "utf8")) as readonly BugDocument[]; // prettier-ignore

function lookAt(picture: string): Look {
  const [folder, address = ""] = picture.split("/");
  const kind = folder === "people" ? "person" : "creature";
  const look =
    folder === "items"
      ? lookOf(address)
      : folder === "places"
        ? viewOf(photosOf("place", address).scene)
        : figureOf(kind, photosOf(kind, address).cutout);
  return sure(look, `what ${picture} looks like, for a known bug`);
}
const lastSeenOf = ({ seen }: BugDocument) => (seen === gameVersion ? null : seen);
const toldIn = (texts: BugDocument["text"]) => inOne(texts.map(piecesOf));

const isOpen = ({ fixed }: BugDocument) => fixed === null;
export const bugs: Bug[] = all.filter(isOpen).map((bug) => ({
  id: bug.id,
  title: bug.title,
  text: [
    ...toldIn(bug.text),
    ...(bug.secret ? [{ text: " " }, behind(bug.secret.title, toldIn(bug.secret.texts))] : []),
  ],
  help: toldIn(bug.help),
  how: toldIn(bug.how),
  cause: toldIn(bug.cause),
  look: lookAt(bug.picture),
  search: bug.search,
  lastSeen: lastSeenOf(bug),
}));
export const fixedBugs = all.flatMap(({ id, title, picture, fixed }) => (fixed === null ? [] : [{ id, title, look: lookAt(picture), fixed }])); // prettier-ignore

/** The notes for a page such as `items/broken-oar`, or for a part such as `game-mechanics#oars`. */
export const bugNotesOn = (page: string): BugNote[] =>
  all.filter(isOpen).flatMap((bug) =>
    bug.notes
      .filter((note) => note.page === page)
      .map(({ text }) => ({
        href: `${bugsPath}#${bug.id}`,
        text,
        lastSeen: lastSeenOf(bug),
      })),
  );
/** The parts of a page that a note names. */
export const partsWithBugs = (page: string): string[] =>
  all.flatMap(({ notes }) => notes.flatMap((note) => (note.page.startsWith(`${page}#`) ? [note.page.slice(page.length + 1)] : []))); // prettier-ignore
