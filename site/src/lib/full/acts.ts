// What people do through the day, each with a drawing for its mark on the map, in the line of hours and in the list.
import type { Act } from "../../../../pipeline/src/publish/document.ts";
import { kinds, type Kind } from "./marks.ts";

const drawings: Readonly<Record<Act, string>> = {
  sleep:
    "M1.500 3.500h1.800v5h4V6h4.700a2.500 2.500 0 0 1 2.500 2.500V13h-1.800v-1.800H3.300V13H1.500zM5.300 5.100a1.400 1.400 0 1 1 0 2.800 1.400 1.400 0 0 1 0-2.800z",
  rest: "M4 1.500h1.900v6.200H12v6.800h-1.900v-4.400H5.900v4.400H4z",
  fire: "M8.400 1c.3 2.400 3.700 3.800 3.700 7a4.100 4.100 0 0 1-8.200 0c0-1.700.9-2.700 1.700-3.500.1 1 .5 1.600 1.100 1.900C6.600 4.600 7 2.500 8.400 1zM2.500 13h11v1.700h-11z",
  walk: "M5.200 1.800c1.200 0 2 1.300 2 3 0 1.500-.5 2.500-.8 3.400H4c-.3-.9-1-1.900-1-3.400 0-1.700 1-3 2.200-3zM4.100 9.300h2.300c0 1.300-.3 2.100-1.200 2.100s-1.100-.8-1.100-2.100zM10.800 4.600c1.200 0 2.200 1.300 2.200 3 0 1.500-.7 2.500-1 3.400H9.600c-.3-.9-.8-1.900-.8-3.400 0-1.700.8-3 2-3zM9.600 12.100h2.300c0 1.300-.2 2.100-1.100 2.100s-1.200-.8-1.200-2.100z",
  stand: kinds.find(({ id }) => id === "people")!.drawing,
  shop: kinds.find(({ id }) => id === "shops")!.drawing,
  work: "M3 3.400 5.800 1.500h5.500l1.700 1.900v2.500H9.400v8.600H6.600V5.900H3z",
  music:
    "M6 3l7.200-1.500v9.300a2.200 2 0 1 1-1.700-1.900V4.700L7.700 5.500v7a2.200 2 0 1 1-1.700-1.900z",
  guard:
    "M8 1.300l5.500 2v4.200c0 3.500-2.300 5.900-5.500 7.200-3.200-1.300-5.500-3.700-5.500-7.200V3.300z",
  fish: "M10.200 4C7.900 4 6 5.400 4.700 6.900L1.500 4.600v6.800l3.200-2.300C6 10.600 7.900 12 10.200 12c2.300 0 3.800-1.800 4.400-4-.6-2.200-2.100-4-4.400-4zM11.300 6.200a.95.95 0 1 1 0 1.900.95.95 0 0 1 0-1.900z",
};
export const actId = (act: Act) => `act-${act}`;
const acts: readonly Kind[] = (Object.keys(drawings) as Act[]).map((act) => ({
  id: actId(act),
  title: act,
  one: act,
  tone: "--tone-person",
  drawing: drawings[act],
}));

/** The spot of a picture of the gallery. The large map shows none. */
const pictures: Kind = {
  id: "pictures",
  title: "Pictures",
  one: "Picture",
  tone: "--ink",
  drawing:
    "M6 2.500h4l1 1.800h2.200A1.300 1.300 0 0 1 14.500 5.600v6.400a1.300 1.300 0 0 1-1.300 1.300H2.800A1.300 1.300 0 0 1 1.500 12V5.600a1.300 1.300 0 0 1 1.300-1.300H5zM8 5.700a3 3 0 1 0 0 6 3 3 0 0 0 0-6zM8 7.200a1.500 1.500 0 1 1 0 3 1.500 1.500 0 0 1 0-3z",
};
/** Every mark that a map beside a page can show. What someone does comes last, so it lies below the kinds. */
export const looks: readonly Kind[] = [...kinds, pictures, ...acts];
