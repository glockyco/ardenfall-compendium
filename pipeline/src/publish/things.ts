import type { Position } from "../../../contract/generated/snapshot.ts";
import type { SceneKind } from "../reach/keys.ts";
import { allOf, byClass, type Reach } from "../reach/reach.ts";
import { Contents } from "../rules/contents.ts";
import { containerName } from "./conditions.ts";
import type { Spot } from "./document.ts";
import { marksFor } from "./gate.ts";
import type { PublishedItems } from "./items.ts";
import type { PublishedPlaces } from "./places.ts";
import { shownText } from "./text.ts";

/**
 * Something in the world that a player can take, open, use or walk into, and what the documents say of it. People and
 * creatures have the count of the places, and what no reader of the mod knows isn't here.
 */
export interface Thing {
  readonly kind: string;
  /** For the person who reads the list. Not every name is one that a player reads. */
  readonly name: string;
  readonly spot: Spot;
  /**
   * `shown`: a document has it. `leftOut`: no page needs it, for the reason in `why`. `open`: the documents don't tell
   * of it, so the site has to, or somebody decides why not. `compare.ts` of the site stops at any other. When it stands
   * there and only the way to it is unconfirmed, `why` has the doubt.
   */
  readonly is: "shown" | "leftOut" | "open";
  readonly why: string | null;
}

const EMPTY = "It holds nothing.";
const FREE = "A door that anyone can open.";
const SEAT = "A seat or a bed. People use it in their routines, and it gives a player nothing.";
/** The zones that no player looks for, by their class. Any other is open until the site tells of it. */
const ZONES: Readonly<Record<string, string>> = {
  WaterVolume: "Water, which the map draws.",
  SavePoint: "It only saves the game.",
};

type Verdict = Pick<Thing, "is" | "why">;
const SHOWN: Verdict = { is: "shown", why: null };
const OPEN: Verdict = { is: "open", why: null };
const leftOut = (why: string): Verdict => ({ is: "leftOut", why });

/** Every thing of the export. The list compares the documents with the export, so it knows nothing about how they came about. */
export function thingsOf(
  {
    context,
    documents,
    evidence,
    pageOf,
  }: Pick<PublishedItems, "context" | "documents" | "evidence" | "pageOf">,
  places: Pick<PublishedPlaces, "documents">,
): Thing[] {
  const { world, loaded } = context;
  const { snapshot, rows } = loaded;
  const things: Thing[] = [];
  const add = (kind: string, name: string | null, position: Position, verdict: Verdict): void => {
    things.push({ kind, name: shownText(name) ?? "", spot: world.ground(position), ...verdict });
  };
  const keyOf = ({ map, x, y, z }: Spot): string => `${map} ${x} ${y} ${z}`;
  const spotsOf = (all: readonly { readonly spots: readonly Spot[] }[]) =>
    new Set(all.flatMap(({ spots }) => spots.map(keyOf)));

  const versions = documents.flatMap((document) => document.versions);
  const holding = spotsOf(versions.flatMap(({ sources }) => sources));
  /** Whether the page of an item names this spot. */
  const liesAt = (itemId: string | undefined, position: Position): boolean =>
    spotsOf(pageOf.get(itemId ?? "")?.version.sources ?? []).has(keyOf(world.ground(position)));
  const contents = new Contents(rows, (itemId) => itemId);

  /** Why no page may show something, or null when one may. */
  const missingIn = (reach: Reach): string | null =>
    marksFor(reach, world.audience) === null ? reasonOf(reach) : null;
  /** Something that stands there although no known way leads to it can still be in reach, so a person decides. */
  const judge = (
    reach: Reach,
    isThere: boolean,
    isShown: boolean,
    needless?: string | false,
  ): Verdict => {
    if (isShown) return SHOWN;
    if (needless) return leftOut(needless);
    const why = missingIn(reach);
    if (why === null) return OPEN;
    return isThere && reach.kind === "unconfirmed" ? { is: "open", why } : leftOut(why);
  };
  for (const { id, item, position, presentAtStart } of snapshot.placedItems) {
    const verdict = judge(evidence.of("placedItem", id), presentAtStart, liesAt(item.id, position));
    add("item", rows.item.get(item.id)?.name ?? null, position, verdict);
  }
  for (const { id, item, position, presentAtStart } of snapshot.plants) {
    const reach = evidence.of("plant", id);
    const verdict = judge(
      reach,
      presentAtStart,
      liesAt(item?.id, position),
      item === null && EMPTY,
    );
    add("plant", rows.item.get(item?.id ?? "")?.name ?? null, position, verdict);
  }
  for (const container of snapshot.containers) {
    const { id, position, presentAtStart } = container;
    const opens = evidence.reachOf(world.chain.container(container));
    const isEmpty = contents.ofContainer(container).size === 0;
    const verdict = judge(
      allOf(evidence.of("container", id), opens),
      presentAtStart,
      holding.has(keyOf(world.ground(position))),
      isEmpty && EMPTY,
    );
    add("container", containerName(rows, container), position, verdict);
  }
  const passed = new Set(world.crossings.flatMap(({ doors }) => doors.map(({ id }) => id)));
  const listed = places.documents.flatMap(({ doors }) => doors);
  const [closed, free] = [true, false].map((is) =>
    spotsOf(listed.filter(({ conditions }) => conditions.length > 0 === is)),
  );
  for (const { id, name, position, presentAtStart } of snapshot.doors) {
    const at = keyOf(world.ground(position));
    const isShown = passed.has(id) || closed!.has(at);
    add(
      "door",
      name,
      position,
      judge(evidence.of("door", id), presentAtStart, isShown, free!.has(at) && FREE),
    );
  }

  // The calculation doesn't follow these. What stands in the open sea or hangs in a passage has no ground to walk on, so
  // only something that cuts it off is a reason.
  const judgeSpot = (
    kind: SceneKind,
    row: { id: string; presentAtStart: boolean; position: Position },
  ): Verdict => {
    const presence = missingIn(evidence.reachOf(evidence.presenceOf(kind, row).need));
    if (presence !== null) return leftOut(presence);
    const reach = evidence.at(row.position);
    return reach.kind === "unavailable" ? leftOut(reasonOf(reach)) : OPEN;
  };
  for (const vines of snapshot.vines)
    add("vines", "Vines", vines.position, judgeSpot("vines", vines));
  for (const lift of snapshot.bubbleLifts)
    add("lift", "Bubble lift", lift.position, judgeSpot("bubbleLift", lift));
  for (const station of snapshot.craftingStations)
    add("station", station.name, station.position, judgeSpot("craftingStation", station));
  const speakers = snapshot.dialogues.flatMap((dialogue) => dialogue.speakers);
  for (const one of new Map(speakers.map((speaker) => [speaker.objectId, speaker])).values())
    add(
      "speaker",
      one.objectName,
      one.position,
      judgeSpot("speaker", { ...one, id: one.objectId }),
    );
  for (const area of snapshot.entryAreas) {
    if (area.graph !== null) continue;
    const reason = ZONES[area.gameClass];
    const verdict = reason === undefined ? judgeSpot("entryArea", area) : leftOut(reason);
    const effect = rows.effect.get(area.effects.flatMap(({ subjects }) => subjects)[0]?.id ?? "");
    add("zone", effect?.name ?? area.gameClass, area.position, verdict);
  }
  for (const { position, prompt } of snapshot.usableObjects)
    add("seat", prompt, position, leftOut(SEAT));

  const { compare } = new Intl.Collator("en");
  return things.sort(
    (a, b) =>
      compare(a.kind, b.kind) ||
      compare(a.spot.map, b.spot.map) ||
      a.spot.x - b.spot.x ||
      a.spot.z - b.spot.z ||
      a.spot.y - b.spot.y ||
      compare(a.name, b.name),
  );
}

const reasonOf = (reach: Reach): string =>
  byClass(reach, {
    reachable: (proof) => proof,
    unavailable: ({ reason }) => reason,
    unconfirmed: ({ text }) => text,
  });
