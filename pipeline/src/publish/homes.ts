import type { AreaShape, Person } from "../../../contract/generated/snapshot.ts";

/** Where someone goes to bed in a home of their own. Null for whoever has none. */
export const homeOf = ({ routines }: Person): AreaShape | null =>
  routines.find(({ uses, place }) => uses.includes("aio_bed") && place?.anchor === "home")?.place
    ?.shape ?? null;
