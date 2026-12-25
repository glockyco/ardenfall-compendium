import { items } from "#lib/full/documents.server.ts";
import { coversOf, kindOf, kindsWith, listUrl } from "#lib/full/kinds.ts";
import { photosOf } from "#lib/full/photos.server.ts";
import { iconUrl } from "#lib/full/pictures.ts";

const types = [...items.values()].map(({ type }) => type);
/** Each list with one thing of it: the first with a picture, or else the first with a drawing. */
export const load = () => ({
  kinds: kindsWith(types).map((kind) => {
    const own = [...items.values()].filter(({ type }) => kindOf(type) === kind);
    const [picture] = own.flatMap(({ address }) => photosOf("item", address).cutout ?? []);
    const [icon] = own.flatMap((item) => item.icon ?? []);
    const line = coversOf(kind, types);
    return {
      name: kind.title,
      href: listUrl(kind),
      ...(line.toLowerCase() === kind.title.toLowerCase() ? {} : { line }),
      kind: "finds",
      ...(picture ? { picture, isCutout: true } : {}),
      ...(icon ? { icon: iconUrl(icon) } : {}),
    };
  }),
});
