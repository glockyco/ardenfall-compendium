import type { Build, Snapshot } from "../../../contract/generated/snapshot.ts";

/**
 * Members that the contract got after the accepted export of the Demo, by the record that holds them. The next export
 * of the Demo has them. Then delete this file and its two uses in `load.ts`.
 */
const AWAITED = {
  Snapshot: ["things", "worldNumbers"],
  Weapon: [
    "quickAttackStaminaMultiplier",
    "heavyAttackStaminaMultiplier",
    "aimingSpeedMultiplier",
    "parrySeconds",
  ],
  Race: ["staggerSeconds"],
  Spawner: ["drawsItems"],
  PlacedItem: ["isOwned"],
  Container: ["isOwned"],
  Door: ["isOwned"],
  Map: ["hearingShare", "hearingShareUnseen"],
} as const;

/** The mod that wrote the accepted export of the Demo. Any other export has to be complete. */
export const OLDER_MOD = "48d7e71c03b5622a17202bb0b75f21e8045dcd7b4508a996c39ba091e5ddc779";

/** Whether the export was accepted before the contract had the awaited members. */
export function isOlder(build: unknown): boolean {
  const { modSha256 } = (build ?? {}) as Partial<Build>;
  return modSha256 === OLDER_MOD;
}

interface Schema {
  readonly $defs: { readonly [Record in keyof typeof AWAITED]: { required: string[] } };
}

/** The schema that an older export keeps to. */
export function withoutAwaited<S extends Schema>(schema: S): S {
  const older = structuredClone(schema);
  for (const record of Object.keys(AWAITED) as (keyof typeof AWAITED)[]) {
    const awaited: readonly string[] = AWAITED[record];
    const definition = older.$defs[record];
    definition.required = definition.required.filter((name) => !awaited.includes(name));
  }
  return older;
}

/**
 * The older export with the members that the code of the Demo settles. No spawner there draws a seed, and a thing is
 * somebody's only through an owner with a name. Reading any other awaited member throws, because it would be
 * `undefined` where the type says a number.
 */
export function withKnown(snapshot: Snapshot): Snapshot {
  const refusing = { ...snapshot };
  // The gaps of the Demo throw as well, and the copy has left them out.
  for (const [name, property] of Object.entries(Object.getOwnPropertyDescriptors(snapshot)))
    if (!property.enumerable) Object.defineProperty(refusing, name, property);
  refuse(refusing, AWAITED.Snapshot);
  for (const spawner of snapshot.spawners) Object.assign(spawner, { drawsItems: false });
  for (const thing of [...snapshot.placedItems, ...snapshot.containers, ...snapshot.doors])
    Object.assign(thing, { isOwned: thing.owners.length > 0 });
  for (const { weapon } of snapshot.items) if (weapon !== null) refuse(weapon, AWAITED.Weapon);
  for (const race of snapshot.races) refuse(race, AWAITED.Race);
  for (const map of snapshot.maps) refuse(map, AWAITED.Map);
  return refusing;
}

function refuse(row: object, members: readonly string[]): void {
  for (const member of members) {
    if (Object.hasOwn(row, member)) continue;
    Object.defineProperty(row, member, {
      enumerable: false,
      get: () => {
        throw new Error(`This export is older than the member ${member}. Export the game again.`);
      },
    });
  }
}
