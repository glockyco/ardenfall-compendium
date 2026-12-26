import { items } from "#lib/full/documents.server.ts";
import { kindOf, kindsWith, listUrl } from "#lib/full/kinds.ts";
import { iconUrl } from "#lib/full/pictures.ts";
import { photosOf } from "#lib/full/photos.server.ts";
import { sampleOf } from "#lib/full/samples.server.ts";

const types = [...items.values()].map(({ type }) => type);
/** Each list with one thing of it, or else with a drawing. */
export const load = () => ({
  kinds: kindsWith(types).map((kind) => {
    const own = [...items.values()].filter(({ type }) => kindOf(type) === kind);
    // Keys and slates look the same all over the game, so their picture belongs to the kind and not to one of them.
    const picture = photosOf("kind", kind.id).cutout ?? sampleOf(kind)?.picture;
    const [icon] = own.flatMap((item) => item.icon ?? []);
    return {
      name: kind.title,
      href: listUrl(kind),
      kind: "finds",
      ...(picture ? { picture, isCutout: true } : {}),
      ...(icon ? { icon: iconUrl(icon) } : {}),
    };
  }),
});
