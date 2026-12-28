import type { Fields, Shape } from "./fields.ts";

interface Listener {
  /** Something in the document doesn't have the declared shape. */
  readonly misfit: (problem: string) => void;
  /** Called for each value that fits, before its members. */
  readonly visit?: (value: unknown, shape: Shape, path: string) => void;
}

/** Walks through a document by its declared fields. */
export function walk(value: object, fields: Fields, path: string, to: Listener): void {
  for (const [member, entry] of Object.entries(value)) {
    const shape = Object.hasOwn(fields, member) ? fields[member] : undefined;
    if (shape === undefined) to.misfit(`${path}.${member}: no field is declared for it`);
    else walkValue(entry, shape, `${path}.${member}`, to);
  }
  for (const member of Object.keys(fields))
    if (!Object.hasOwn(value, member)) to.misfit(`${path}.${member}: it is missing`);
}

export function walkValue(value: unknown, shape: Shape, path: string, to: Listener): void {
  if (value === null) return;
  const isFitting =
    "text" in shape
      ? typeof value === "string"
      : "value" in shape
        ? typeof value === "boolean" || (typeof value === "number" && Number.isFinite(value))
        : "list" in shape
          ? Array.isArray(value)
          : typeof value === "object" && !Array.isArray(value);
  if (!isFitting) {
    to.misfit(`${path}: ${JSON.stringify(value) ?? "nothing"} doesn't fit its field`);
    return;
  }
  to.visit?.(value, shape, path);
  if ("list" in shape) {
    for (const entry of value as readonly unknown[]) walkValue(entry, shape.list, path, to);
  } else if ("each" in shape) {
    for (const [member, entry] of Object.entries(value as object))
      walkValue(entry, shape.each, `${path}.${member}`, to);
  } else if ("kinds" in shape) {
    const members = value as { readonly kind?: unknown };
    const own = shape.kinds[String(members.kind)];
    if (own === undefined)
      to.misfit(`${path}: no fields are declared for its kind "${String(members.kind)}"`);
    else walk(members, own, path, to);
  } else if ("fields" in shape) {
    walk(value as object, shape.fields, path, to);
  }
}
