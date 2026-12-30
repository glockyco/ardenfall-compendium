import type { Build, Snapshot } from "../../../contract/generated/snapshot.ts";

/**
 * Members that the contract got after the last accepted exports, by the record that holds them. The next export of
 * a game has them. When every accepted export does, delete this file and its two uses in `load.ts`, and put the new
 * members to use where `rules/unexported.ts` still holds their values.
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
  Map: ["hearingShare", "hearingShareUnseen"],
} as const;

/** The mods that wrote the accepted exports of the Demo and of the full game. Any other export has to be complete. */
const OLDER_MODS: ReadonlySet<string> = new Set([
  "48d7e71c03b5622a17202bb0b75f21e8045dcd7b4508a996c39ba091e5ddc779",
  "670d61ef30a5ae034fb36b9c6f43cbaf9feef2a5a49fe7274269892137bf476d",
]);

/** Whether the export was accepted before the contract had the awaited members. */
export function isOlder(build: unknown): boolean {
  const { modSha256 } = (build ?? {}) as Partial<Build>;
  return modSha256 !== undefined && OLDER_MODS.has(modSha256);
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

/** The older export, in which reading an awaited member throws. It would be `undefined` where the type says a number. */
export function refuseAwaited(snapshot: Snapshot): Snapshot {
  const refusing = { ...snapshot };
  // The gaps of the Demo throw as well, and the copy has left them out.
  for (const [name, property] of Object.entries(Object.getOwnPropertyDescriptors(snapshot)))
    if (!property.enumerable) Object.defineProperty(refusing, name, property);
  refuse(refusing, AWAITED.Snapshot);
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
