import { expect, test } from "bun:test";
import type { ItemDocument, Source, Version } from "../../pipeline/src/publish/document.ts";
import { nearStart } from "../src/lib/full/nearstart.ts";

test("near the start stands only what a new player can pick up at once", () => {
  const source = (own: object): Source =>
    ({
      kind: "lying",
      place: { kind: "place", name: "Bisawa", address: "bisawa" },
      chance: { kind: "certain" },
      conditions: [],
      ...own,
    }) as unknown as Source;
  const entry = (name: string, ...sources: Source[]) => ({
    item: { address: name } as ItemDocument,
    version: { name, sources } as unknown as Version,
  });
  const entries = [
    entry("free", source({ kind: "shop" }), source({})),
    entry("bought", source({ kind: "shop" })),
    entry("carried", source({ kind: "person" })),
    entry("lucky", source({ chance: { kind: "chance", each: { from: 0.5, to: 0.5 }, any: 0.5 } })),
    entry("stolen", source({ conditions: [{ kind: "theft" }] })),
    entry("locked", source({ kind: "container", conditions: [{ kind: "locked" }] })),
    entry("aloft", source({ place: { kind: "place", name: "Floating island south of Bisawa", address: "bisawa" } })), // prettier-ignore
    entry("far", source({ place: { kind: "place", name: "Ishgana", address: "ishgana" } })),
  ];
  expect(nearStart(entries, () => true).map((one) => one.entry.version.name)).toEqual(["free"]);
});
