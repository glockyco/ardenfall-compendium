// What the people of the Demo do in each part of their day, where someone has seen it. The documents only hold
// the kind of work. Hiamo and Zoa come to the campfire too. When they stop on the deck, the player stands in their
// way (sources.md).

/** By the address of a person and the hour at which the part begins. */
export const days: Record<string, Record<number, string>> = {
  "iago-the-old": {
    0: "In bed in his house",
    6: "Kneels in front of his house",
    12: "Walks through the village",
    18: "Sits at the campfire",
  },
  chasa: {
    0: "In bed in her house",
    6: "On the beach by the campfire",
    18: "Plays music on the beach, east of the campfire",
  },
  hiamo: { 0: "In bed in her house", 6: "At her stall on the deck", 18: "Sits at the campfire" },
  zoa: {
    0: "In bed in his house",
    6: "At the corner of Hiamo's house",
    18: "Plays music at the campfire",
  },
  "delver-nisa": {
    0: "In bed in Iago's house",
    6: "Walks through the village",
    12: "In front of Iago's house",
    18: "Sits at the campfire",
  },
  mirk: { 0: "In bed in his house", 6: "Walks around on the deck", 18: "Sits at the campfire" },
  "hermit-yogek": { 0: "At his camp on the west side" },
  gekki: { 0: "At his camp just east of the pond" },
};

/**
 * The same for people who share a name and so have no day in the documents. `at` is the spot where a player finds each
 * by day, as `x, z` in whole metres.
 */
export const daysOfMany: Record<
  string,
  { name: string; at: `${number},${number}`; parts: [hours: string, does: string][] }[]
> = {
  "bisawa-villager": [
    {
      name: "The man",
      at: "-159,-1101",
      parts: [
        ["6:00 to 18:00", "Works on the beach, east of the campfire"],
        ["18:00 to midnight", "At the campfire"],
        ["Midnight to 6:00", "In bed in Hiamo's house"],
      ],
    },
    {
      name: "The woman",
      at: "-198,-1140",
      parts: [
        ["6:00 to 18:00", "Fishes on the pier, south of Hiamo's house"],
        ["18:00 to midnight", "At the campfire"],
        ["Midnight to 6:00", "In bed in Zoa's house"],
      ],
    },
  ],
};
