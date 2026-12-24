import { items } from "#lib/full/documents.server.ts";
import { kindOf, kinds, listUrl } from "#lib/full/kinds.ts";
import { iconUrl } from "#lib/full/pictures.ts";

export const load = () => ({
  count: items.size,
  kinds: kinds.map((kind) => {
    const own = [...items.values()].filter(({ type }) => kindOf(type) === kind);
    const icons = new Set(own.flatMap(({ icon }) => (icon ? [iconUrl(icon)] : [])));
    return {
      url: listUrl(kind),
      title: kind.title,
      covers: kind.covers,
      count: own.length,
      icons: [...icons].slice(0, 3),
    };
  }),
});
