import type { RulesDocument } from "../../../../pipeline/src/publish/document.ts";
import { basics, interiorMaps } from "./documents.server.ts";

type Station = RulesDocument["brewing"]["stations"][number];
interface Bench extends Station {
  /** What tells its mark apart from the others. */
  readonly id: string;
}
const stations = "brewing" in basics ? basics.brewing.stations : [];
/** Where a player can brew and cook, each with a mark of its own. The Demo has none. */
export const benches: readonly Bench[] = [
  ...Map.groupBy(stations, ({ place }) => place.address),
].flatMap(([address, own]) => own.map((one, at) => ({ ...one, id: `${address}-${at + 1}` })));
/** The map with the mark of a bench. */
export const benchUrl = ({ id, spot, place: { address } }: Bench): string =>
  spot.map === "world"
    ? `/map?find=benches/${id}`
    : interiorMaps.has(address)
      ? `/map?inside=${address}&find=benches/${id}`
      : `/map?mark=interiors/${address}`;
