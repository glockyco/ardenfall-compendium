import type { EffectGroup } from "../guide/effects.ts";
import {
  creatures,
  items,
  people,
  placeDocuments,
  spells,
  states,
  sure,
} from "./documents.server.ts";
import { linked } from "./links.ts";
import { iconUrl } from "./pictures.ts";

const pages = { items, creatures, spells, people, places: placeDocuments };
/** Effects with their icons, in groups. Stops the build when a text names what the game no longer has. */
export function withIcons(groups: readonly EffectGroup[], links: Readonly<Record<string, string>>) {
  const names = Object.entries(links).map(([name, href]) => ({ name, href }));
  for (const { href } of names) {
    const [, kind, address] = href.split("/");
    if (kind && address && kind in pages && !pages[kind as keyof typeof pages].has(address))
      throw new Error(`a text about effects leads to ${href}, which has no page`);
  }
  return groups.map(({ id, title, effects }) => ({
    id,
    title,
    effects: effects.map(({ id: effect, name, text }) => ({
      id: effect,
      name,
      look: iconUrl(sure(states.get(name)?.icon, `the icon of ${name}`)),
      pieces: linked(text, names),
    })),
  }));
}
export type ShownEffects = ReturnType<typeof withIcons>;
