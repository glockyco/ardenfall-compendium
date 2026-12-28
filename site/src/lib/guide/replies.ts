// The replies at the opening of the Strange Cavern that need something. The documents leave the conversation out,
// because no walkable ground leads there. sources.md in this folder names the evidence.
import type { Reward } from "../../../../pipeline/src/publish/document.ts";
import { cavernPath } from "./islands.ts";

const cavern = "Strange Cavern";
const replyWith = (reply: string): Reward => ({
  kind: "reply",
  text: "8 XP",
  item: null,
  from: cavern,
  reply,
  experience: 8,
  page: null,
  places: [{ kind: "place", name: cavern, address: cavernPath.replace("/places/", "") }],
  quest: null,
  spot: null,
  also: [],
  instead: [],
});
export const cavernReplies = {
  trait: {
    name: "Survivalist",
    reward: replyWith(
      "(Survivalist) Hold your breath and conserve air as you calmly feel your way through the small tunnel.",
    ),
  },
  stat: { id: "athletics", points: 5, reward: replyWith("[Attempt to swim through]") },
};
