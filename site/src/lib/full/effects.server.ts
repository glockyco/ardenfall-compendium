import { effectGroups, effectLinks } from "../guide/effects.ts";
import { creatures, items, spells, states } from "./documents.server.ts";
import { linked } from "./links.ts";
import { iconUrl } from "./pictures.ts";
import { sure } from "./rules.server.ts";

const NAMES = Object.entries(effectLinks).map(([name, href]) => ({ name, href }));
const pages = { items, creatures, spells };
/** The effects with their icons, in the groups of `effects.ts`. Stops the build when a text names what the Demo no longer has. */
export function shownEffects() {
  for (const { href } of NAMES) {
    const [, kind, address] = href.split("/");
    if (kind && address && kind in pages && !pages[kind as keyof typeof pages].has(address))
      throw new Error(`a text about effects leads to ${href}, which has no page`);
  }
  return effectGroups.map(({ id, title, effects }) => ({
    id,
    title,
    effects: effects.map(({ id: effect, name, text }) => ({
      id: effect,
      name,
      look: iconUrl(sure(states.get(name), `the effect ${name}`).icon),
      pieces: linked(text, NAMES),
    })),
  }));
}
export type ShownEffects = ReturnType<typeof shownEffects>;
