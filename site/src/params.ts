import { defineParams } from "@sveltejs/kit/params";
import { hasGuide } from "#lib/build.ts";
import { guidePath } from "#lib/site.ts";

export const params = defineParams({
  /** The address of the written guide. Every other quest has the page of its documents. */
  guide: (address) => (hasGuide && `/quests/${address}` === guidePath ? address : undefined),
});
