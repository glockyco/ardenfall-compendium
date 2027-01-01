import type { CharacterDocument } from "../../../pipeline/src/publish/document.ts";
import { siteName } from "./site.ts";

// vite.config.ts replaces these with what the documents of the build say.
declare const __INDEXED__: boolean;
declare const __DESCRIBED__: { version: string; exported: string };
declare const __CHARACTER__: CharacterDocument;

/** Whether search engines may show the pages. Documents that aren't public stand behind a password. */
export const isIndexed = __INDEXED__;

/** The version of the game behind the documents, and the day on which its data was read. */
export const gameVersion = __DESCRIBED__.version;
const [year = "", month = "", day = ""] = __DESCRIBED__.exported.split("-");
const MONTHS = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"]; // prettier-ignore
/** Such as `25 January 2027`. */
export const dataDay = `${Number(day)}\u00a0${MONTHS[Number(month) - 1]} ${year}`;

/** What the pages need to calculate for the reader's character, by the rules of this game. */
export const character = __CHARACTER__;

/** The game that the pages describe. */
export const game = "Ardenfall";
/** The title of a page, such as `Bisawa - Ardenfall Compendium`. */
export const titled = (name: string) => `${name} - ${siteName}`;
