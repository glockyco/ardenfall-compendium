import type { GalleryDocument, PlaceDocument } from "../../../../pipeline/src/publish/document.ts";
import { galleryPath } from "#lib/site.ts";
import type { Fact } from "./facts.ts";
import type { GalleryCard, GalleryRegion } from "./gallery.ts";
import {
  creatures,
  gallery as documents,
  names,
  people,
  quests,
  titleOf,
} from "./documents.server.ts";
import type { Piece } from "./links.ts";
import { photosOf, wallpapersOf } from "./photos.server.ts";
import { placeAt, placeUrl } from "./places.server.ts";
import { regionsInOrder } from "./regionorder.server.ts";

export const galleryUrl = (address: string) => `${galleryPath}/${address}`;
/** From the start of the game outward, as on the other pages. */
const pictures = regionsInOrder().flatMap(({ address }) =>
  documents.filter(({ region }) => region === address),
);
export const galleryAddresses = pictures.map(({ address }) => address);

const DIRECTIONS = ["North", "Northeast", "East", "Southeast", "South", "Southwest", "West", "Northwest"]; // prettier-ignore
/** How far the map shows what the camera saw, in metres, and how wide, in degrees to each side. */
const [FAR, WIDE] = [70, 42];

function nameOf(page: string): string {
  const [kind, address] = page.split("/") as [string, string];
  if (kind === "places") return titleOf(placeAt(address));
  const one = { people, creatures, quests }[kind]?.get(address);
  if (!one) throw new Error(`a picture shows ${page}, which has no page`);
  return one.name;
}
const placeIn = ({ shows }: GalleryDocument): PlaceDocument | undefined =>
  shows.flatMap((page) => (page.startsWith("places/") ? [placeAt(page.slice("places/".length))] : []))[0]; // prettier-ignore
/** Where the map shows it: where the camera stood, or else the way into the cave. */
function spotOf(one: GalleryDocument): { x: number; z: number } | undefined {
  if (one.camera) return { x: one.camera.x, z: one.camera.y };
  return placeIn(one)?.ways.flatMap(({ here, there }) => [here, there]).find(({ map }) => map === "world"); // prettier-ignore
}
const sceneOf = (address: string) => {
  const { scene } = photosOf("gallery", address);
  if (!scene) throw new Error(`the photos hold no picture gallery/${address}`);
  return scene;
};
function cardOf(one: GalleryDocument): GalleryCard {
  const { address, title, kind, camera } = one;
  const spot = spotOf(one);
  return {
    id: address,
    name: title,
    href: galleryUrl(address),
    kind,
    picture: sceneOf(address),
    spots: spot ? [{ x: spot.x, y: 0, z: spot.z }] : [],
    round: camera
      ? [
          { x: camera.x, z: camera.y },
          ...[-1, -0.5, 0, 0.5, 1].map((side) => {
            const angle = ((camera.heading + side * WIDE) * Math.PI) / 180;
            return {
              x: camera.x + Math.sin(angle) * FAR,
              z: camera.y + Math.cos(angle) * FAR,
            };
          }),
        ]
      : [],
  };
}

export function galleryPage() {
  const regions = regionsInOrder().flatMap(({ address, name }): GalleryRegion[] => {
    const own = pictures.filter(({ region }) => region === address).map(cardOf);
    return own.length > 0
      ? [{ id: address, title: name, href: placeUrl(address), pictures: own }]
      : [];
  });
  return {
    regions,
    names,
    scene: sceneOf(pictures.find(({ isOpening }) => isOpening)!.address),
  };
}

/** What a reader wants to know of a picture. */
function factsOf({ shows, region, hour, camera }: GalleryDocument): Fact[] {
  const linkTo = (page: string): Piece => ({ text: nameOf(page), href: `/${page}` });
  const clock = `${Math.floor(hour)}:${String(Math.round((hour % 1) * 60)).padStart(2, "0")}`;
  const where = `places/${region}`;
  const others = shows.filter((page) => page !== where);
  return [
    ...(others.length > 0
      ? [
          {
            label: "In the picture",
            value: others.flatMap((page, at) => [
              ...(at > 0 ? [{ text: ", " }] : []),
              linkTo(page),
            ]),
            isList: true,
          },
        ]
      : []),
    { label: "Region", value: [linkTo(where)] },
    ...(camera
      ? [
          { label: "Looking", value: DIRECTIONS[Math.round(camera.heading / 45) % 8]! },
          { label: "Time in the game", value: clock },
        ]
      : []),
  ];
}

/** One picture as it stands on other pages. */
export function cardOfGallery(address: string) {
  const one = pictures.find((each) => each.address === address);
  if (!one) throw new Error(`the gallery has no picture ${address}`);
  const { name, href, kind, picture } = cardOf(one);
  return { name, href, kind, picture };
}
const CLOSE = 4;
export function pictureAt(address: string) {
  const one = pictures.find((each) => each.address === address);
  if (!one) throw new Error(`the gallery has no picture ${address}`);
  const spot = spotOf(one);
  const place = one.camera ? undefined : placeIn(one);
  const close = pictures
    .flatMap((each) => {
      const at = spotOf(each);
      return each !== one && spot && at
        ? [{ each, away: Math.hypot(at.x - spot.x, at.z - spot.z) }]
        : [];
    })
    .toSorted((a, b) => a.away - b.away)
    .slice(0, CLOSE);
  const card = cardOf(one);
  return {
    address,
    title: one.title,
    facts: factsOf(one),
    picture: card.picture,
    /** Whether the map can show where the camera looked. */
    isOutside: one.camera !== null,
    wallpapers: wallpapersOf(address),
    row: card.spots.length > 0 ? { ...card, label: place ? `Entrance of ${titleOf(place)}` : one.title } : null, // prettier-ignore
    names,
    close: close.map(({ each }) => {
      const { id: _, spots: __, round: ___, ...rest } = cardOf(each);
      return rest;
    }),
    /** All of them in their order, for the way to the next one. */
    order: pictures.map(({ address: each, kind }) => [each, kind] as const),
  };
}
export type PicturePageData = ReturnType<typeof pictureAt>;
export type GalleryPageData = ReturnType<typeof galleryPage>;
export const pictureOfGallery = (address: string) =>
  documents.find((each) => each.address === address);
