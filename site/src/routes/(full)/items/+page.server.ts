import { items } from "#lib/full/documents.server.ts";
import { kindOf, kindsWith, listUrl } from "#lib/full/kinds.ts";
import { iconUrl } from "#lib/full/pictures.ts";
import { kindPicture } from "#lib/full/samples.server.ts";

const types = [...items.values()].map(({ type }) => type);
/** Each list by its short name with one thing of it, or else with a drawing. */
export const load = () => ({
  kinds: kindsWith(types).map((kind) => {
    const own = [...items.values()].filter(({ type }) => kindOf(type) === kind);
    const picture = kindPicture(kind);
    const [icon] = own.flatMap((item) => item.icon ?? []);
    return {
      name: kind.short,
      href: listUrl(kind),
      kind: "finds",
      ...(picture ? { picture, isCutout: true } : {}),
      ...(icon ? { icon: iconUrl(icon) } : {}),
    };
  }),
});
