// What players of the Demo 0.0.10.91 know about its places and no document says: what a place is for, how a spot looks
// and in which order a cave is walked through. sources.md names the evidence. Every number comes from the documents,
// and `placeviews.server.ts` stops the build when a spot here holds nothing.

/** The spot of a chest, a body or a loose thing, as `x, z` in whole metres. */
export type SpotKey = `${number},${number}`;

/** A house or a stall whose things belong to someone. Its box is west, east, south and north. */
export interface House {
  id: string;
  name: string;
  box: [west: number, east: number, south: number, north: number];
  /** Whose key opens it. */
  owner: string | null;
  lines: string[];
}
export interface Titled<Row> {
  title: string;
  rows: Row[];
}
export interface PlaceText {
  /** What it is and why to go there. */
  intro: string[];
  /** What stands above the loot, when a player finds it on the way through. */
  loot?: string;
  /** Where something lies, in words, in the order in which a player gets to it. */
  spots?: Record<SpotKey, string>;
  /** The first step of each quest that starts here, in the order in which to do them. `{hours}` stands for the hours. */
  quests?: Record<string, string>;
  /** What lies in front of it, on the ground of another place. */
  before?: {
    title: string;
    from: string;
    /** The name of the spot in the documents. */
    where: string;
    people: [address: string, line: string][];
    spots: Record<SpotKey, string>;
  };
  /** What a quest needs from here, by the address of the item. */
  things?: Record<string, string>;
  /** What helps a player there and is no item. */
  helps?: Titled<{
    id: string;
    name: string;
    line: string;
    at: [x: number, y: number, z: number][];
  }>;
  /** Where people are, by their address and the hour from which. */
  hours?: Record<string, Record<number, string>>;
  houses?: House[];
  /** What a thief has to know here. */
  theft?: string;
  /** The way in, for a place whose map would show nothing but its door. */
  door?: { title: string; name: string; line: string; picture: string; alt: string };
  /** The places around it, by address. */
  near?: string[];
}

/** The order in which a player comes to them. */
export const order = [
  "katsowa-coastal-cavern",
  "bisawa",
  "sinang-hollow",
  "bubbledew-cavern",
  "underground-preservium",
  "floating-islands",
];

const quest = "quests/between-a-rock-and-a-hard-place";
export const places: Record<string, PlaceText> = {
  bisawa: {
    intro: ["A Giant Creature is stuck in the pass to Akaga and blocks the road."],
    quests: {
      "Between a rock and a hard place":
        "Talk to Iago the Old in front of his house from {hours}. He sends you to Sinang Hollow.",
      "A Lantern for the Sea":
        "Talk to Chasa on the beach by the campfire from {hours}. Afterwards you sleep at her place for free.",
    },
    // Hiamo and Zoa come to the campfire too. When they stop on the deck, the player stands in their way (sources.md).
    hours: {
      "iago-the-old": {
        6: "Kneels in front of his house",
        12: "Walks through the village",
        18: "Sits at the campfire",
        0: "In bed in his house",
      },
      chasa: {
        6: "On the beach by the campfire",
        18: "Plays music on the beach, east of the campfire",
        0: "In bed in her house",
      },
      hiamo: {
        6: "At her stall on the deck",
        18: "Sits at the campfire",
        0: "In bed in her house",
      },
      zoa: {
        6: "At the corner of Hiamo's house",
        18: "Plays music at the campfire",
        0: "In bed in his house",
      },
      "delver-nisa": {
        6: "Walks through the village",
        12: "In front of Iago's house",
        18: "Sits at the campfire",
        0: "In bed in Iago's house",
      },
      mirk: { 6: "Walks around on the deck", 18: "Sits at the campfire", 0: "In bed in his house" },
    },
    houses: [
      {
        id: "stall",
        name: "Hiamo's stall",
        box: [-222, -213, -1127, -1116],
        owner: null,
        lines: ["Hiamo stands beside it until 18:00."],
      },
      {
        id: "hiamos-house",
        name: "Hiamo's house",
        box: [-206, -195, -1121, -1108],
        owner: "hiamo",
        lines: [],
      },
      {
        id: "iagos-house",
        name: "Iago's house",
        box: [-229, -216, -1088, -1078],
        owner: "iago-the-old",
        lines: [],
      },
    ],
    theft: "Below Thievery 10 you can't pick a lock that is marked Easy.",
    near: ["sinang-hollow", "floating-islands", "underground-preservium", "katsowa-coastal-cavern"],
  },
  "sinang-hollow": {
    intro: [
      "The coral forest north of Bisawa.",
      'Iago sends you to Hermit Yogek here in "Between a rock and a hard place".',
      'At the western edge is Bubbledew Cavern, where you get the jellyfish for "A Lantern for the Sea".',
    ],
    near: ["bisawa", "bubbledew-cavern"],
    hours: {
      "hermit-yogek": { 0: "At his camp on the west side" },
      gekki: { 0: "At his camp just east of the pond" },
    },
    things: {
      "mysterious-flower":
        "For A Mysterious End. Under water, at the back of the flooded cave below the pond.",
      "vine-of-chaos":
        "For A Chaotic End. In the red grass at the north end, guarded by a Kimashi.",
    },
    spots: {
      "-243,-1029": "In a chest at Yogek's camp",
      "-212,-973": "In a chest in the flooded cave below the pond",
      "-248,-940": "In a chest beside the Kimashi, at the north end",
      "-279,-978": "In a chest near the Bubbledew Cavern",
      "-247,-1022": "In two crates at Yogek's camp",
      "-245,-1027": "At Yogek's camp",
      "-265,-1022": "West of Yogek's camp",
    },
  },
  "bubbledew-cavern": {
    intro: [
      "You come here for the jellyfish in A Lantern for the Sea. The creatures are much stronger than in the first cave.",
    ],
    things: {
      "glowing-cave-jellyfish": "In the pool at the bottom, on the west side.",
    },
    helps: {
      title: "A shorter way in",
      rows: [
        {
          id: "gap",
          name: "Small Gap",
          line: "At the north end of Sinang Hollow, beside the Vine of Chaos and its Kimashi. You need Agility 5 or the Survivalist trait. It leads to a spot about 40 m from the jellyfish.",
          at: [],
        },
      ],
    },
    spots: {
      "-3234,3755": "Beside the pool with the jellyfish",
      "-3094,3846": "In a chest at the east end, high up",
      "-3098,3835": "In a chest at the east end, high up",
      "-3201,3732": "In a chest near the Alpha Lyken",
    },
  },
  "katsowa-coastal-cavern": {
    intro: ["You come through this cave on the way from the beach where you start to Bisawa."],
    before: {
      title: "On the beach in front of it",
      from: "bisawa",
      where: "On the beach where you start",
      people: [
        [
          "gekki",
          "Talk to him before you leave. Then he moves to Sinang Hollow, sells lockpicks there and buys stolen things.",
        ],
      ],
      spots: {
        "-400,-1105": "In Gekki's Cache, north of the fire",
        "-372,-1099": "In front of the cave. One hit with it cuts the vines at the entrance",
      },
    },
    helps: {
      title: "Healing",
      rows: [
        {
          id: "mist",
          name: "Glowing red mist",
          line: "Heals you by about 50 health each time you step into it.",
          at: [
            [2601.9, 33.9, -782],
            [2606.3, 35.6, -884.1],
          ],
        },
      ],
    },
    loot: "On the way to Bisawa",
    spots: {
      "2607,-717": "Behind the entrance",
      "2615,-728": "On a flat rock between burning torches",
      "2631,-733": "East of the torches",
      "2593,-778": "Shortly before the Wounded Looter",
      "2611,-793": "On the Wounded Looter, who attacks you",
      "2612,-821": "Beside a locked chest",
      "2582,-846": "Beside a dead Javak",
      "2578,-884": "On the wall beside the blue vines that only ice breaks",
      "2646,-878": "On a dead looter",
      "2672,-893":
        'In the Treasured Ogobi, which looks like a chest on the way to the exit. The poison opens the vent in "Between a rock and a hard place"',
      "2706,-893": "At the exit to Bisawa",
    },
  },
  "underground-preservium": {
    intro: [
      'The food store of Bisawa lies right under the Giant Creature. You only need it for A Crushing End in "Between a rock and a hard place".',
    ],
    door: {
      title: "The way in",
      name: "Trapdoor",
      line: "Under a wooden roof, right beside the Giant Creature.",
      picture: `${quest}/stop-trapdoor-and-creature`,
      alt: "The trapdoor lies on a slab of stone under a wooden roof, with the Giant Creature behind it",
    },
    helps: {
      title: "A Crushing End",
      rows: [
        {
          id: "beam",
          name: "Support beam",
          line: 'It leans beside the shell lantern. Choose "Lean Against Support Beam", then "Break the Beam".',
          at: [],
        },
      ],
    },
  },
};

/** The islands above Bisawa, by the direction in the name of each. */
export interface Island {
  id: string;
  /** The end of its name in the documents, such as `northeast of Bisawa`. */
  match: string;
  name: string;
  picture: string;
  alt: string;
  /** How high its top lies, for the order of the flight. */
  up: string;
}
export const aboutIslands = {
  name: "Floating islands",
  /** What each one is called on the large map, where a long name would cover the others. */
  mark: "Floating island",
  intro:
    "A bubble carries you up to the first of the four islands around Bisawa. You need potions to fly to the others.",
};
export const islands: Island[] = [
  {
    id: "northeast",
    match: "northeast of Bisawa",
    name: "Northeast, the first island",
    picture: "places/floating-islands/northeast",
    alt: "A Coratiba stands among ruins on the first island, with a bubble beside its edge",
    up: "A bubble from the vent in Bisawa carries you up.",
  },
  {
    id: "southwest",
    match: "southwest of Bisawa",
    name: "Southwest",
    picture: "places/floating-islands/southwest",
    alt: "A small floating island with red grass and black coral",
    up: "Fly here from the first island.",
  },
  {
    id: "south",
    match: "island south of Bisawa",
    name: "South, the highest island",
    picture: "places/floating-islands/south",
    alt: "A floating island with a fallen wooden bridge and pink coral",
    up: "Fly here from the southwest island.",
  },
  {
    id: "southeast",
    match: "southeast of Bisawa",
    name: "Southeast",
    picture: "places/floating-islands/southeast",
    alt: "A floating island with a chest and a wooden walkway at its edge",
    up: "Fly down here from the south island.",
  },
];

/** The endings of the quest that changes the reputation with Bisawa, by a part of what a player does for each. */
export const endings: [deed: string, name: string, id: string][] = [
  ["Blossom of Serenity", "A Serene End", "serene-end"],
  ["Mysterious Flower", "A Mysterious End", "mysterious-end"],
  ["Vine of Chaos", "A Chaotic End", "chaotic-end"],
  ["Break the Beam", "A Crushing End", "crushing-end"],
  ["Attack Giant Creature", "A Violent End", "violent-end"],
];
