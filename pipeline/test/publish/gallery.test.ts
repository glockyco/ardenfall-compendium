import { expect, test } from "bun:test";
import { type ChosenPicture, publishGallery } from "../../src/publish/gallery.ts";

test("a picture of something without a page stops the publication, because its link would lead nowhere", () => {
  const picture: ChosenPicture = {
    address: "ann-at-the-mill",
    title: "Ann at the mill",
    region: "fenland",
    kind: "people",
    shows: ["people/ann", "places/mill"],
    hour: 10,
    isOpening: true,
  };
  const pages = new Set(["places/fenland", "people/ann", "places/mill"]);
  expect(publishGallery([picture], pages).problems).toEqual([]);
  pages.delete("people/ann");
  expect(publishGallery([picture], pages).problems.join()).toContain("people/ann");
});
