import { items } from "#lib/full/documents.server.ts";
import { iconUrl } from "#lib/full/pictures.ts";

export function load() {
  const kinds = new Map<string, { address: string; name: string; icon?: string }[]>();
  for (const { address, name, addition, type, icon } of items.values()) {
    const list = kinds.get(type) ?? [];
    kinds.set(type, list);
    list.push({
      address,
      name: addition ? `${name} (${addition})` : name,
      ...(icon && { icon: iconUrl(icon) }),
    });
  }
  return {
    count: items.size,
    kinds: [...kinds]
      .map(([type, list]) => ({ type, list: list.sort((a, b) => a.name.localeCompare(b.name)) }))
      .sort((a, b) => a.type.localeCompare(b.type)),
  };
}
