import { pointsView, riseOf } from "#lib/full/character/creation.server.ts";
import { views } from "#lib/full/character/views.server.ts";

export const load = () => ({
  points: pointsView(),
  rises: { attributes: riseOf({ isAttribute: true }), skills: riseOf({ isAttribute: false }) },
  views: views(),
  credit: "Icons are from the game.",
});
