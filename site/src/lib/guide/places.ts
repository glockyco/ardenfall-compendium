// What players of the Demo 0.0.10.91 know about its places and no document says: what a place is for, how a spot looks
// and in which order a cave is walked through. sources.md names the evidence. Every number comes from the documents,
// and `placeviews.server.ts` stops the build when a spot here holds nothing.

/** The spot of a chest, a body or a loose thing, as `x, z` in whole metres. */
type SpotKey = `${number},${number}`;

/** A house or a stall whose things belong to someone. Its box is west, east, south and north. */
export interface House {
  id: string;
  name: string;
  box: [west: number, east: number, south: number, north: number];
  /** Whose key opens it. */
  owner: string | null;
  /** Whose hours by day stand for `{hours}` in its lines. */
  works?: string;
  lines: string[];
}
interface Titled<Row> {
  title: string;
  rows: Row[];
}
export interface PlaceText {
  /** What it is and why to go there. Empty where the rows below say it. */
  intro: string[];
  /** What search engines show in place of an empty introduction. */
  about?: string;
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
    /** What players call the thing at one of these spots, and more words for it, both for the search. */
    called?: Record<SpotKey, [name: string, words: string]>;
  };
  /** What a quest needs from here, by the address of the item. */
  things?: Record<string, string>;
  /** What players come to a merchant for although it fills no shelf: an item for each of them, by address. */
  goods?: Record<string, string>;
  /** What helps a player there and is no item. */
  helps?: Titled<{
    id: string;
    name: string;
    line: string;
    at: [x: number, y: number, z: number][];
    /** Glowing sparks, which the large map shows too. */
    isSpark?: true;
  }>;
  /** What closes a way until a player breaks it. Only the large map shows it. */
  vines?: { name: string; line: string; at: [x: number, y: number, z: number][] }[];
  houses?: House[];
  /** What a thief has to know here. */
  theft?: string;
  /** The way in, for a place whose door is easy to miss. */
  door?: { title: string; name: string; line: string; picture: string; alt: string };
  /**
   * A narrow gap in the cave and what is behind it. `{points}` in its line stands for the attribute that its reply needs,
   * `{fit}` for the XP of that reply and `{trained}` for the XP of the reply that a trait opens.
   */
  gap?: { id: string; title: string; name: string; line: string; at: [x: number, y: number, z: number]; picture: string; alt: string }; // prettier-ignore
  /** A room behind a door inside the cave, with the one thing worth going there for. */
  room?: { id: string; title: string; spot: SpotKey; line: string; picture: string; alt: string };
  /** The places around it, by address. */
  near?: string[];
}

/** The order in which a player comes to them. */
export const order = [
  "katsowa-coastal-cavern",
  "strange-cavern",
  "bisawa",
  "sinang-hollow",
  "bubbledew-cavern",
  "underground-preservium",
  "floating-islands",
];

const quest = "quests/between-a-rock-and-a-hard-place";
const cutVines = "They block the way. Cut them with a weapon for 20 XP.";
export const places: Record<string, PlaceText> = {
  bisawa: {
    intro: [
      "A village by the sea. A Giant Creature is stuck in the pass to the east and blocks the road to Akaga.",
    ],
    quests: {
      "Between a rock and a hard place":
        "Talk to Iago the Old from 6:00 to midnight. From {hours} he is in front of his house. He sends you to Hermit Yogek in Sinang Hollow.",
      "A Lantern for the Sea":
        "Talk to Chasa, who is on the beach until midnight. From {hours} she sits by the campfire.",
    },
    vines: [{ name: "Vines", line: cutVines, at: [[-372.4, 40.8, -1097.1]] }],
    houses: [
      {
        id: "stall",
        name: "Hiamo's stall",
        box: [-222, -213, -1127, -1116],
        owner: null,
        works: "hiamo",
        lines: ["Hiamo is at the stall from {hours}."],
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
      {
        id: "mirks-house",
        name: "Mirk's house",
        box: [-205, -190, -1080, -1064],
        owner: "mirk",
        lines: [],
      },
      {
        id: "chasas-house",
        name: "Chasa's house",
        box: [-153, -140, -1070, -1055],
        owner: "chasa",
        lines: [],
      },
    ],
    theft: "You need at least Thievery 10 to pick the locks that are marked Easy.",
    near: ["sinang-hollow", "floating-islands", "underground-preservium", "katsowa-coastal-cavern"],
  },
  "sinang-hollow": {
    intro: [
      "A coral forest north of Bisawa.",
      'Hermit Yogek has his camp here. You need him for three of the five endings of "Between a rock and a hard place".',
      'The entrance to the Bubbledew Cavern is at the western edge. You get the jellyfish for "A Lantern for the Sea" there.',
    ],
    near: ["bisawa", "bubbledew-cavern"],
    things: {
      "mysterious-flower":
        "Needed for A Mysterious End. It grows underwater, at the back of the flooded cave below the pond.",
      "vine-of-chaos":
        "Needed for A Chaotic End. It grows in the red grass at the north end, where a Kimashi guards it.",
    },
    goods: { gekki: "lockpick" },
    spots: {
      "-243,-1029": "In a chest at Yogek's camp",
      "-289,-1004":
        "In a chest on top of a ruin, about 35 m south of the entrance to the Bubbledew Cavern. Stand below it and drink a Potion of Standard Levitation to fly up",
      "-212,-973": "In a chest in the flooded cave below the pond",
      "-248,-940": "In a chest beside the Kimashi, at the north end",
      "-279,-978":
        "In a chest near the Bubbledew Cavern, behind a Heavy Board. You need Strength 5 to shove it away",
      "-241,-1000":
        "In the Sun Kissed Chest, on a floating rock high above the ground. Drink a Potion of Standard Levitation below the rock and fly up. The Treasured Ogobi drops four of them, and you need all four for Island Hopper unless you take the bubble to the first island",
      "-265,-924":
        "In a chest behind the Small Gap, next to the Vine of Chaos. You need Agility 5 or the Survivalist trait to squeeze through",
      "-166,-972":
        "In a chest beside the round tower, high above the pond. Fly up with two Potions of Standard Levitation",
      "-163,-1005":
        "In a chest high on the cliff in the east, about 45 m north of the vent in Bisawa. Stand below it and drink a Potion of Standard Levitation to fly up",
      "-156,-1024":
        "In a chest high on the cliff in the east, about 25 m north of the vent in Bisawa. Stand below it and drink a Potion of Standard Levitation to fly up",
      "-247,-1022": "In two crates at Yogek's camp",
      "-245,-1027": "At Yogek's camp",
      "-265,-1022": "West of Yogek's camp",
    },
  },
  "bubbledew-cavern": {
    intro: [],
    about: 'You get the jellyfish for "A Lantern for the Sea" here.',
    things: {
      "glowing-cave-jellyfish":
        'Needed for "A Lantern for the Sea". It is in the pool at the lowest point of the cave, on the west side.',
    },
    gap: {
      id: "small-gap",
      title: "Hidden room",
      name: "Small Gap",
      line: 'At the western end of the cave, north of the pool with the jellyfish. With Agility {points}, choose "[Slide through]" for {fit} XP. With the Survivalist trait, choose "Breath in deeply and squeeze through." for {trained} XP. Four Hollow Horns and a chest are in the room behind it. You can leave through the same gap.',
      at: [-3229.9, 25.9, 3789.9],
      picture: "places/bubbledew-cavern/small-gap",
      alt: "A chest in a large white shell in a dark cave, with four Hollow Horns around it",
    },
    room: {
      id: "moon-kissed-entryway",
      title: "Moon Kissed Entryway",
      spot: "-3150,3996",
      line: "In a Grave marker in the dark room behind the Moon Kissed Entryway, next to the Moon Kissed Chest at the east end. The entryway is only there from 20:00 to 4:00. The door in the room takes you back",
      picture: "places/bubbledew-cavern/moon-room",
      alt: "A stone with a pointed top and the trunk of a tree glow blue in complete darkness",
    },
    helps: {
      title: "Glowing sparks",
      rows: [
        {
          id: "jump-sparks",
          name: "Jump sparks",
          line: "Step into them to jump higher for 10 seconds.",
          isSpark: true,
          at: [
            [-3161.2, 19.1, 3793.9],
            [-3143, 39.8, 3827],
            [-3155.6, 45, 3809.8],
            [-3154.2, 54.8, 3802.9],
            [-3144.8, 40, 3814.2],
            [-3147.9, 51.3, 3806.6],
            [-3164.9, 33.2, 3816.7],
          ],
        },
      ],
    },
    vines: [{ name: "Vines", line: cutVines, at: [[-3211.1, 24.7, 3748.1]] }],
    spots: {
      "-3235,3747": "In a chest under water, right below the Glowing Cave Jellyfish",
      "-3234,3755": "Next to the pool with the jellyfish",
      "-3094,3846": "In a chest at the east end, high up",
      "-3098,3835": "In a chest at the east end, high up",
      "-3201,3732": "In a chest near the Alpha Lyken",
      "-3207,3732": "On the ground near the Alpha Lyken",
      "-3161,3791":
        "In a chest high above the glowing sparks. Stand below it and fly up with two Potions of Standard Levitation",
      "-3244,3789": "In the chest behind the Small Gap",
    },
  },
  "katsowa-coastal-cavern": {
    intro: ["This cave connects the beach where you start with Bisawa."],
    before: {
      title: "On the beach outside",
      from: "bisawa",
      where: "On the beach where you start",
      people: [
        [
          "gekki",
          "Talk to him before you leave the beach. He then moves to Sinang Hollow, where he sells lockpicks and buys stolen things.",
        ],
      ],
      spots: {
        "-400,-1105": "In Gekki's Cache, north of the fire",
        "-372,-1099": "In front of the cave. Use it to cut the vines that block the entrance",
        "-373,-1095":
          "In a chest on the ledge above the entrance. Stand below it and drink a Potion of Standard Levitation to fly up",
      },
      called: {
        "-373,-1095": ["Chest above the cave entrance", "first start starting area beach ledge"],
      },
    },
    vines: [
      {
        name: "Vines",
        line: cutVines,
        at: [
          [2613.3, 40.8, -762.6],
          [2580.6, 38.2, -860.4],
        ],
      },
      {
        name: "Blue vines",
        line: "They block the way. You can only break them with ice.",
        at: [[2580.5, 41, -885.6]],
      },
    ],
    helps: {
      title: "Glowing sparks",
      rows: [
        {
          id: "mist",
          name: "Glowing red sparks",
          line: "Restore about 50 health each time you step into them.",
          isSpark: true,
          at: [
            [2601.9, 33.9, -782],
            [2606.3, 35.6, -884.1],
          ],
        },
        {
          id: "speed-sparks",
          name: "Speed sparks",
          line: "Next to the Ogobi statue. Step into them to move faster for 12 seconds.",
          isSpark: true,
          at: [[2612.6, 32, -875.5]],
        },
      ],
    },
    loot: "On the way to Bisawa",
    spots: {
      "2607,-717": "Behind the entrance",
      "2615,-728": "On a flat rock between burning torches",
      "2631,-733": "East of the torches",
      "2625,-743":
        "In a chest high on the wall, south of the torches. Stand below it and drink a Potion of Standard Levitation to fly up",
      "2627,-753":
        "In another chest high on the same wall, 10 m further south. Stand below it and drink a Potion of Standard Levitation to fly up",
      "2593,-778": "Shortly before the Wounded Looter",
      "2611,-793": "On the Wounded Looter",
      "2612,-821": "Next to a locked chest",
      "2582,-846": "Next to a dead Javak",
      "2578,-884": "On the wall next to the blue vines, which can only be broken with ice",
      "2585,-923":
        "On a body on the ledge behind the blue vines. Break the vines with ice and jump up",
      "2618,-871":
        "In the Raider's Cache, under water beside the Ogobi statue with the glowing sparks",
      "2646,-878": "On the body of a looter",
      "2672,-893":
        'Dropped by the Treasured Ogobi, which looks like a chest on the way to the exit. Throw one of the poison potions at the vent in Bisawa to unblock it for "Between a rock and a hard place"',
      "2676,-909":
        "In and beside a chest high above the exit to Bisawa. Stand below it and drink a Potion of Standard Levitation to fly up",
      "2706,-893": "At the exit to Bisawa",
    },
  },
  "underground-preservium": {
    intro: [
      'The food store of Bisawa, right below the Giant Creature. You only have to go here for A Crushing End in "Between a rock and a hard place".',
    ],
    door: {
      title: "The way in",
      name: "Trapdoor",
      line: "Under a wooden roof, right next to the Giant Creature.",
      picture: `${quest}/stop-trapdoor-and-creature`,
      alt: "The trapdoor lies on a slab of stone under a wooden roof, with the Giant Creature behind it",
    },
    helps: {
      title: "A Crushing End",
      rows: [
        {
          id: "beam",
          name: "Support beam",
          line: 'The leaning beam next to the shell lantern. Choose "Lean Against Support Beam" and then "Break the Beam".',
          // The export places the beam at its upper end. This is its foot, where it blocks the ground.
          at: [[-3408.3, 40.5, -692.5]],
        },
      ],
    },
  },
};

/** The cave behind the western cliffs, by what a player does there. */
export const cavern = {
  name: "Strange Cavern",
  intro: "A small cave behind the cliffs at the western end of the beach where you start.",
  /** What the map says at the spot where a player dives. */
  dive: "Dive here and swim west under the flat rock, down to the bottom of the trench.",
  steps: [
    {
      id: "way-in",
      title: "The way in",
      name: "Flat rock",
      line: "Go to the western end of the beach and swim to the dark spot in front of the cliffs. Dive on its east side and swim west under the flat rock, down to the bottom of the trench.",
      at: [-511, 28, -1212],
      picture: {
        name: "trench",
        alt: "A dark blue flat rock covers a trench in the sea floor, with blue and purple plants below it",
      },
    },
    {
      id: "opening",
      title: "The opening",
      name: "Narrow opening",
      line: 'Look at it, press E and choose "[Squeeze through the tight space]". Every character can do that. With Athletics 5 or the Survivalist trait, you can choose another reply that gives you 8 XP, but the one for Athletics makes you bleed for 10 seconds.',
      at: [-526.8, 2, -1209.7],
      picture: { name: "opening", alt: "A dark hole in the sea floor between large blue stones" },
    },
  ],
  loot: {
    title: "Loot",
    from: "bisawa",
    where: "West of Bisawa",
    people: [],
    spots: {
      "-580,-1154":
        "In and around the Pirate's Chest, which isn't locked. It also contains a Dyamu Gemstone",
    },
  },
  out: {
    id: "way-out",
    title: "The way out",
    name: "Pool",
    line: "Jump back into the pool where you came in, look down at the opening and press E. You come out in the trench.",
  },
} as const;

/** The whirlpools of the sea that a player can swim to. Each stays out of sight until someone comes close. */
export const whirlpools = {
  name: "Whirlpool",
  where: "In the sea",
  line: "It appears when you swim close to it and takes 20 health about every 2 seconds until you get away.",
  at: [
    [-18.3, 30, -1166.9],
    [-62.9, 30, -1149.1],
    [-66.3, 30, -1186.8],
    [-18.4, 30, -1221.6],
    [-33.5, 30, -1200.6],
    [-74.7, 30, -1285.5],
    [-181.2, 30, -1266],
    [-298.7, 30, -1263.5],
    [-300.6, 30, -1321.2],
    [-301.8, 30, -1221.2],
    [-335.8, 30, -1279],
    [-353.3, 30, -1244.1],
    [-381.5, 30, -1217.5],
    [-410.5, 30, -1230],
  ],
} satisfies { name: string; where: string; line: string; at: [x: number, y: number, z: number][] };

/** The islands above Bisawa, by the direction in the name of each. */
interface Island {
  id: string;
  /** The end of its name in the documents, such as `northeast of Bisawa`. */
  match: string;
  /** What it is called on its page and on the map, as the guides say it. */
  name: string;
  picture: string;
  alt: string;
  /** How high its top lies, for the order of the flight. */
  up: string;
}
export const aboutIslands = {
  name: "Floating islands",
  intro: "Four islands float around Bisawa, and three of them have an amulet.",
};
export const islands: Island[] = [
  {
    id: "northeast",
    match: "northeast of Bisawa",
    name: "Northeast island",
    picture: "places/floating-islands/northeast",
    alt: "A Coratiba stands among ruins on the northeast island, with a bubble beside its edge",
    up: "Take a bubble from the vent in Bisawa after you unblock it, or fly up from the beach.",
  },
  {
    id: "southwest",
    match: "southwest of Bisawa",
    name: "Southwest island",
    picture: "places/floating-islands/southwest",
    alt: "A small floating island with red grass and black coral",
    up: "Fly here from the northeast island.",
  },
  {
    id: "south",
    match: "island south of Bisawa",
    name: "South island",
    picture: "places/floating-islands/south",
    alt: "A floating island with a fallen wooden bridge and pink coral",
    up: "Fly here from the southwest island. Hold the jump key longer, because this island is much higher.",
  },
  {
    id: "southeast",
    match: "southeast of Bisawa",
    name: "Southeast island",
    picture: "places/floating-islands/southeast",
    alt: "A floating island with a chest and a wooden walkway at its edge",
    up: "Fly down from the south island.",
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
