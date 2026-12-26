import { hasQuestPages } from "#lib/build.ts";

/** Without pages of the quests, the written guide tells of the only one. */
export const prerender = hasQuestPages;
