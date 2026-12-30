import { type EffectGroup, effectGroups, effectLinks } from "../guide/effects.ts";
import {
  creatures,
  itemAt,
  items,
  people,
  placeDocuments,
  spells,
  states,
} from "./documents.server.ts";
import { linked } from "./links.ts";
import { iconUrl } from "./pictures.ts";
import { sure } from "./rules.server.ts";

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
    effects: effects.map(({ id: effect, name, text, iconOf }) => ({
      id: effect,
      name,
      look: iconUrl(
        sure(iconOf ? itemAt(iconOf).icon : states.get(name)?.icon, `the icon of ${name}`),
      ),
      pieces: linked(text, names),
    })),
  }));
}
/** Those of the Demo. */
export const shownEffects = () => withIcons(effectGroups, effectLinks);
export type ShownEffects = ReturnType<typeof withIcons>;
