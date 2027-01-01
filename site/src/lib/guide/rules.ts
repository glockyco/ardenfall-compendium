// The page "Game Mechanics". rules-sources.md beside this file names the evidence. Every number and
// every name of a person or an item comes in through `RuleFacts`, so new documents change the page without a change here.
import type { RulesDocument } from "../../../../pipeline/src/publish/document.ts";
import { GONGS, WHIRLPOOLS } from "../../../../pipeline/src/rules/unexported.ts";
import { and, atPlace } from "../full/words.ts";
import type { TopicText } from "./topics.ts";

/** What the documents of single things say, beside the numbers of the rules. Lists of names are in words already. */
export interface RuleFacts extends RulesDocument {
  /** The name of an attribute or a skill, by its id. */
  stat: (id: string) => string;
  /** The points of a new character and those of each level. */
  points: {
    attributes: number;
    /** All of them, up to the last level. */
    allAttributes: number;
    /** What the levels bring, in the words of the page about the character. */
    rises: string;
  };
  /** Who buys stolen things, in words. */
  fences: string;
  /** Who trains which skill, such as `Old Ada trains Marksman for up to 50 Diyuul per point`. */
  trainers: readonly string[];
  /** How many times the value merchants ask for, and the share of it that they pay, before any skill. */
  trade: { asks: number; pays: number; opinion: { perCharisma: number; neutral: number } };
  /** Whoever always has them and asks the least. */
  lockpicks: { seller: string; price: number };
  /** By how many percentage points the chance at a lock is higher than the one that the game shows. */
  lockHides: number;
  /** The worst step of a reputation. */
  refusedAt: string;
  /** Where a torch lies for sure, and how many. */
  torches: { name: string; count: number; place: string };
  /** What lets a player see in the dark, and the place whose chest has it. */
  eyes: { name: string; place: string };
  /** How many times the damage an unnoticed attack does. */
  hidden: { melee: string; bow: string };
}

/** The ids of the topics. Other pages, the search and links from outside lead to them, as to those of the notes. */
export type RuleId =
  | "saving"
  | "healing"
  | "resting"
  | "levels"
  | "fighting"
  | "weapons"
  | "armor"
  | "durability"
  | "enchantments"
  | "spells"
  | "effects"
  | "moving"
  | "sneaking"
  | "lockpicking"
  | "bounty"
  | "money"
  | "brewing"
  | "potions"
  | "reputation"
  | "travel"
  | "controls";

/** The keys that the game starts with, for keyboard and mouse and for an Xbox controller. */
export const ruleKeys: {
  title: string;
  rows: [does: string, keyboard: string, controller: string | null][];
}[] = [
  {
    title: "Movement",
    rows: [
      ["Run", "Shift", "Press the left stick"],
      ["Jump", "Space", "X"],
      ["Crouch", "C or Ctrl", "Press the right stick"],
      ["Dodge", "Alt", "RB"],
      ["Walk slowly", "X", null],
      ["First or third person", "V", "D-pad up"],
    ],
  },
  {
    title: "Fighting and magic",
    rows: [
      ["Attack", "Left mouse button", "RT"],
      ["Heavy attack", "Hold the left mouse button", "Hold RT"],
      ["Block", "Hold the right mouse button", "Hold LT"],
      ["Draw or put away a weapon", "R", "B"],
      ["Use a quickslot", "1 to 9 and 0", null],
      ["Quickslot wheel", "Hold G", "Hold Y"],
      ["Favorites", "F", "Hold A with nothing to use nearby"],
    ],
  },
  {
    title: "Everything else",
    rows: [
      ["Talk, take or open", "E", "A"],
      ["Carry something loose", "Hold Z", null],
      ["Inventory", "Tab or I", "View"],
      ["Character", "K", null],
      ["Journal", "J or Q", "D-pad left"],
      ["Map", "M", "D-pad right"],
      ["Rest", "T", "D-pad down"],
      ["Quicksave", "F5", null],
      ["Load the newest save", "F9", null],
      ["Menu", "Escape", "Menu"],
      ["Photo mode", "F6", null],
      ["Screenshot", "P", null],
      ["Report a bug to the developers", "F8", "Press both sticks"],
    ],
  },
];

export function ruleTopics(n: RuleFacts): TopicText<RuleId>[] {
  const { moving, blocking, stagger, resting, saving, growth, points, crime, bounties } = n;
  const [easy] = n.difficulties;
  if (!easy) throw new Error("the documents name no difficulty");
  const count = (value: number) => value.toLocaleString("en-US");
  const many = (value: number, one: string) => `${count(value)} ${one}${value === 1 ? "" : "s"}`;
  const fallOf = (meters: number) =>
    moving.fall.least + (meters - moving.fall.free) * moving.fall.eachMeter;
  const [strength, agility, endurance, intelligence, charisma, perception] = ["strength", "agility", "endurance", "intelligence", "charisma", "perception"].map(n.stat) as [string, string, string, string, string, string]; // prettier-ignore
  const [stealth, thievery, speech, alchemy, athletics] = ["stealth", "thievery", "speech", "alchemy", "athletics"].map(n.stat) as [string, string, string, string, string]; // prettier-ignore
  const [dagger, katana, greatsword] = ["Dagger", "Katana", "Greatsword"].map((kind) => {
    const weapon = n.weapons.find(({ name }) => name === kind);
    if (!weapon) throw new Error(`the documents have no kind of weapon called ${kind}`);
    return weapon.stamina.block;
  }) as [number, number, number];
  const greataxe = n.weapons.find(({ name }) => name === "Greataxe")!.stamina.block;
  if (dagger !== katana || greatsword !== greataxe)
    throw new Error("the page gives these kinds one cost of a block, and they differ");
  const { heavyAttacks, sight, hearing, night } = n;
  const shot = and(n.shots.map(({ name, stamina }, at) => `${stamina}${at === 0 ? " Stamina" : ""} with a ${name}`)); // prettier-ignore
  const gongs = and(
    GONGS.at.map(([place, number], at) => `${["one", "two", "three", "four"][number - 1]}${at > 0 ? "" : " gongs"} ${atPlace(place)}`),
  ); // prettier-ignore
  const known = n.brewing.known.map(({ item }) => item.name);
  return [
    {
      id: "saving",
      title: "Saving and dying",
      short: "Saving",
      advice:
        "Press F5 to save the game and F9 to load your newest save. With a controller, save and load in the menu.",
      lead: `The game also saves by itself every ${saving.minutes} minutes. When you die, you load a save and only lose what you did after that save.`,
      notes: [
        {
          id: "cannot-save",
          title: "No saving near enemies",
          text: `While an enemy is within ${saving.enemies} m of you, you can't save with F5, and the game doesn't save by itself. You can still save in the menu, unless you are in a conversation or resting.`,
        },
        {
          id: "dying",
          title: "Dying",
          text: "When you die, you can load your newest save or any older one. You don't lose XP, items or Diyuul.",
        },
        {
          id: "difficulty",
          title: "Difficulty",
          text: `You choose between ${n.difficulties.map(({ name }) => name).join(" and ")} when you create a character, and you can switch in the options at any time. On ${easy.name}, you deal ${easy.dealt - 100}% more damage and take ${100 - easy.taken}% less. You get the same XP on both.`,
        },
        {
          id: "saves",
          title: "Demo saves",
          text: "You can't load a save from the Demo in the full game, so you start with a new character.",
        },
      ],
    },
    {
      id: "healing",
      title: "Healing",
      advice: "Your health doesn't come back over time. Your inventory calls it Vitality.",
      lead: `Drink a potion, eat something, cast a healing spell or let someone heal you. ${resting.supplies.name} heal you completely while you rest.`,
      notes: [
        {
          id: "two-potions",
          title: "Two at once",
          text: "If you drink a second potion of the same strength while the first one still works, you get the full effect of both. Eating the same food twice only restarts it, but two different foods work at the same time.",
        },
      ],
    },
    {
      id: "resting",
      title: "Resting and time",
      short: "Resting",
      advice: "Press T or, on a controller, D-pad down to rest, and choose for how long.",
      lead: `If you choose "Wait", only the time passes. "Wait & Heal" uses up one ${resting.supplies.name} and restores all of your Health, Mana and Stamina, no matter how many hours you choose.`,
      notes: [
        {
          id: "cannot-rest",
          title: "No resting near enemies",
          text: `You can't rest while an enemy is within ${saving.enemies} m of you, while you swim or in the air. You only see "Wait & Heal" after you have lost health. Potions, food and poison go on working while you rest.`,
        },
        {
          id: "well-rested",
          title: "A night in a bed",
          text: `A night in a rented bed restores all of your health. You are then Well Rested and get ${resting.rested.xp}% more XP for ${resting.rested.minutes} minutes. The game rounds up, so you always get at least 1 XP more.`,
        },
        {
          id: "day",
          title: "Length of a day",
          text: `A day takes about ${resting.day} minutes, and time stands still during a conversation.`,
        },
        {
          id: "night",
          title: "Light at night",
          text: `It is dark outside from about ${night.from}:00 to ${night.to}:00. To hold a torch, put it on a quickslot and then use that quickslot. It lights the area within ${night.torch.metres} m of you and never burns out, but you can't hold a weapon at the same time. You can find ${n.torches.count} torches ${atPlace(n.torches.place)}.`,
        },
        {
          id: "night-eye",
          title: n.eyes.name,
          text: `Wear the ${n.eyes.name} to see better in the dark without having to hold a torch. It is in a chest under water ${atPlace(n.eyes.place)}.`,
        },
        {
          id: "moon",
          title: "Moon Kissed doors and chests",
          text: "You can only see and open them from 20:00 to 4:00.",
        },
        {
          id: "respawning",
          title: "Respawning",
          text: "Many groups of enemies come back a day after you killed them, once you have been away from the place. A chest or barrel doesn't refill after you take something from it. If you take nothing, you can find different things in it when you load the game. The page of each plant says when it grows back.",
        },
      ],
    },
    {
      id: "levels",
      title: "Levels",
      advice:
        "You get XP for killing enemies, for quests and for replies that need a certain trait, skill or attribute.",
      lead: `The highest level is ${growth.lastLevel}. ${points.rises} At level 2 and every second level after it, each major skill rises by ${growth.majorSkill} by itself.`,
      notes: [
        {
          id: "respec",
          title: "Permanent choices",
          text: `You can't reset your points, and you keep your race, traits and major skills for the whole game. You start with ${points.attributes} attribute points and have ${points.allAttributes} at level ${growth.lastLevel}.`,
        },
        {
          id: "attributes",
          title: "Highest attributes",
          text: `An attribute can have up to ${growth.attribute.start} points at the start and up to ${growth.attribute.most} later. Above 10, it no longer increases your damage or the strength of your spells, but you still get more Health, Mana, Stamina and carry weight.`,
        },
        {
          id: "skills",
          title: "Items above your skill",
          text: `You can use weapons and armor even if your skill is too low for them, but they only have ${n.belowSkill.item}% of their damage or armor and ${n.belowSkill.enchantments}% of the strength of their enchantments. You can't cast a slate if your skill is too low for it.`,
          sign: {
            kind: "symbol",
            symbol: "unmet-skill",
            alt: "SK with a red arrow that points down",
            text: "Your inventory marks such an item with this symbol.",
          },
        },
        ...(n.trainers.length > 0
          ? [
              {
                id: "training",
                title: "Training",
                text: `${n.trainers.join(". ")}. There are no other trainers.`,
              },
            ]
          : []),
        {
          id: "enemy-levels",
          title: "Levels of enemies",
          text: "Creatures and people don't get stronger when you gain a level. Their level depends on the place, so the same kind can be stronger somewhere else.",
        },
        {
          id: "replies",
          title: "Checks in conversations",
          text: "A reply that begins with a symbol and brackets is a check. What stands in the brackets decides whether it works. You get XP the first time you pass a check. If you fail one, the person likes you less, so save first.",
          sign: {
            kind: "replies",
            replies: [
              {
                of: "speech",
                check: speech,
                says: "These people are at my beck and call, easily swayed by my tongue of silver.",
              },
              {
                of: "reputation-neutral",
                check: "Akaga Reputation",
                says: "Not well enough to matter.",
              },
            ],
          },
        },
      ],
    },
    {
      id: "fighting",
      title: "Fighting",
      advice:
        "Hold the attack button for a heavy attack, which deals more damage than a normal one.",
      lead: "Your skills change how much damage you deal, but not whether you hit. You can't fight while you swim.",
      notes: [
        {
          id: "blocking",
          title: "Blocking and parrying",
          text: `With a melee weapon, hold the right mouse button or, on a controller, LT to block ${100 - blocking.damage}% of the damage of a hit. If you start to block less than ${blocking.parrySeconds} seconds before the hit, you parry it. You then take no damage and stun the attacker for ${blocking.parryStuns} seconds. If the attacker is ${blocking.above} or more levels above you, only ${blocking.chance}% of your parries work. A hit that you block costs ${dagger} Stamina with a dagger or katana, ${blocking.club} with a club and ${greatsword} with a greatsword or greataxe. A parry costs none. You can't block with a bow, a stave or your bare hands.`,
        },
        {
          id: "dodging",
          title: "Dodging",
          text: `You can't block every attack. The page of a creature says which ones you have to dodge. Every dodge costs ${moving.dodgeStamina} Stamina.`,
        },
        {
          id: "damage-kinds",
          title: "Kinds of damage",
          text: "The page of a creature says to which damage it is weak or resistant. Only the damage of spells counts as Magic. A hit with an enchanted weapon doesn't. An element such as Fire counts no matter whether a spell or an enchantment deals it.",
        },
        {
          id: "stagger",
          title: "Staggering",
          text: `Once your hits have taken ${stagger.health}% of an enemy's full health, your next heavy attack or arrow stuns it for ${stagger.seconds} seconds. After that, the count starts again.`,
        },
        {
          id: "gongs",
          title: "Gongs",
          text: `There are ${gongs}. An enemy can ring a gong to call allies within ${GONGS.metres} m of it to the fight. If you ring one, people near it attack your enemies. You can break a gong with a few hits, and then nobody can ring it anymore.`,
        },
        {
          id: "journal-creatures",
          title: "Creatures in the journal",
          text: `Kill creatures yourself to learn more about them in your journal. ${n.journal.map(({ kills, names }) => `For ${and(names)}, you get a new entry after every ${kills} kills of the same kind.`).join(" ")} Some entries name a weakness or a resistance. The page of each creature on this site lists them too.`,
        },
        {
          id: "inventory-numbers",
          title: "Damage and armor in the inventory",
          text: "Your inventory shows the same damage and armor of an item to every character. What a hit really deals and how much armor you really have depend on your skills. That is why the numbers on this site can differ from those in the game. The page of each weapon and armor shows both.",
        },
        {
          id: "stamina",
          title: "Stamina",
          text: `You can't attack with a melee weapon when you have no Stamina left, but you can still shoot. Your Stamina starts to refill ${many(n.running.pause, "second")} after you last used it, or ${n.running.emptyPause} seconds after you ran out of it. ${agility} makes it refill faster.`,
        },
      ],
    },
    {
      id: "weapons",
      title: "Weapon kinds",
      short: "Weapons",
      advice: "While you hold the button for a heavy attack, most weapons slow you down.",
      lead: `Daggers and katanas follow ${agility}, greatswords, greataxes and clubs follow ${strength}, and everything that you shoot or throw follows ${perception}. Melee weapons only cause bleeding or a stun with a heavy attack.`,
      notes: [
        {
          id: "heavy-attacks",
          title: "Heavy attacks",
          text: `You dash about ${heavyAttacks.dash.dagger} m forward when you make a heavy attack with a dagger, and about ${heavyAttacks.dash.katana} m with a katana. The dash ends in front of the first person or creature in your way. A heavy attack with a greataxe also hits everyone within ${heavyAttacks.slam.metres} m of where the axe comes down. If the blade itself misses them, they take ${heavyAttacks.slam.share === 50 ? "half" : `${heavyAttacks.slam.share}% of`} the damage.`,
        },
        {
          id: "attack-speed",
          title: "Attack speed",
          text: "Compare attack speed only between weapons of the same kind. At the same attack speed, an attack still takes longer with some kinds than with others. To compare weapons of different kinds, use the damage per second in the list of weapons. The times of the attacks are for a game that runs at 60 frames per second, and they differ a little at other frame rates.",
        },
        {
          id: "clubs-miss",
          title: "Clubs",
          text: "",
        },
        {
          id: "daggers-stun",
          title: "Daggers",
          text: `Most daggers deal extra damage to a stunned enemy, from about ${n.onStunned.from} points for a new character to about ${n.onStunned.to} with the highest ${n.stat("light_weapon")} and ${agility}. To stun an enemy, you can parry its attack.`,
        },
        {
          id: "bows",
          title: "Bows",
          text: `You need arrows, and their damage is added to that of the bow. Shooting an arrow takes as long with a shortbow as with a longbow. An arrow in the head deals ${n.headshot} times the damage. Most bows do nothing beyond their range, which their pages show. A shot costs ${shot}.`,
        },
        {
          id: "throwing",
          title: "Throwing weapons",
          text: "Put them on a quickslot and press its number to throw one, even while you hold another weapon. In the head, they deal as much more damage as an arrow.",
        },
      ],
    },
    {
      id: "armor",
      title: "Armor",
      advice:
        "Armor takes a part of the damage off every hit, and more off weak hits than off strong ones.",
      lead: `The armor of everything you wear is added up. You always take at least ${n.armor.least}% of the damage.`,
      notes: [
        {
          id: "threshold",
          title: "Physical and magic armor",
          text: "Physical armor works against weapons, claws and teeth, and magic armor against spells. The game calls them Physical Damage Threshold and Magic Damage Threshold.",
        },
        {
          id: "armor-kinds",
          title: "Light, heavy and mage armor",
          text: `Each kind has a skill of its own that makes it stronger. Heavy armor makes you ${100 - moving.heavyArmorSpeed}% slower, no matter how many pieces you wear. While you run with a drawn weapon, light armor costs ${n.running.light} Stamina per second and heavy armor ${n.running.heavy}.`,
        },
      ],
    },
    {
      id: "durability",
      title: "Durability and repair",
      short: "Repair",
      advice: "Weapons, armor, slates and staves wear out while you use them.",
      lead: `Their pages say how many hits, shots or casts they last. After that, you can still use them, but they only have ${n.broken.item}% of their damage, armor or effect and ${n.broken.enchantments}% of the strength of their enchantments.`,
      notes: [],
    },
    {
      id: "enchantments",
      title: "Enchantments",
      advice: "You can't enchant items yourself.",
      lead: "You buy or find weapons, armor and jewelry that are already enchanted, such as a dagger that also poisons. The page of an item lists all of its enchanted versions, and the list of enchantments says what each one does. An enchantment gets stronger with the skill and the attribute of its item.",
      notes: [],
    },
    {
      id: "spells",
      title: "Spells",
      advice:
        "You don't learn spells. You cast them with staves, scrolls and slates, and all of them cost Mana.",
      lead: `You start without one, so a mage has to find or buy the first spell. Your ${intelligence} and the skill of the spell make it stronger.`,
      notes: [
        {
          id: "mana",
          title: "Mana",
          text: `Your Mana refills by itself, except right after you cast a spell and while you attack. ${intelligence} gives you more Mana and makes it refill faster.`,
        },
      ],
    },
    {
      id: "effects",
      title: "Status effects",
      advice:
        "Open your inventory and hover over the icon of an effect to see its name and how long it lasts.",
      lead: "Most of them hurt you as much as they hurt your enemies.",
      notes: [],
    },
    {
      id: "moving",
      title: "Moving",
      advice:
        "If you wear light or heavy armor, running with a drawn weapon costs Stamina, so put your weapon away first.",
      lead: `In all other cases, running and jumping cost no Stamina, but it doesn't refill while you run. ${athletics} makes you run faster and jump higher.`,
      notes: [
        {
          id: "falling",
          title: "Falling",
          text: `You can fall ${moving.fall.free} m without getting hurt. A deeper fall costs ${moving.fall.least} health and ${moving.fall.eachMeter} more for each further meter, for example ${fallOf(moving.fall.free + 20)} for ${moving.fall.free + 20} m. You don't get hurt when you land in water or when you fall down after flying with Levitation.`,
        },
        {
          id: "breath",
          title: "Breath",
          text: `You can stay under water for ${many(moving.breath.seconds, "second")}, and ${many(moving.breath.eachEndurance, "second")} longer for each point in ${endurance}. After that, you lose ${moving.breath.damage} health per second. Your breath is full again as soon as you come up.`,
        },
        {
          id: "whirlpools",
          title: "Whirlpools",
          text: `There are ${WHIRLPOOLS.at.length} whirlpools in the sea around Bisawa. A whirlpool takes ${WHIRLPOOLS.damage} health with each hit and throws you back. They only appear when you are within ${WHIRLPOOLS.within} m, so look at the map of the whirlpools before you swim.`,
        },
        {
          id: "weight",
          title: "Carry weight",
          text: `${strength} and your level decide how much you can carry. With more than that, you are Overburdened and move at ${n.overburdened}% of your speed.`,
        },
        {
          id: "storage",
          title: "Storage",
          text: "What you put into a chest stays in it. Bisawa, Akaga and Ishgana each have a Public Storage Chest that belongs to nobody. You find in it only what you put into that one.",
        },
      ],
    },
    {
      id: "sneaking",
      title: "Sneaking",
      advice: "Crouch and approach enemies from behind, where they can't see you.",
      lead: `They can still hear your steps, but more ${stealth} makes those quieter.`,
      notes: [
        {
          id: "unnoticed",
          title: "Attacks from hiding",
          text: `If you attack while crouched and the enemy hasn't noticed you, you deal ${n.hidden.melee} times the damage, or ${n.hidden.bow} times the damage with an arrow.`,
        },
        {
          id: "noise",
          title: "Noise",
          text: `You make no sound while you stand still. The distances in the table are ${100 - hearing.inside}% shorter inside caves and houses. If there is a wall or rock between you and an enemy, it hears you from at most ${hearing.hidden === 50 ? "half the distance" : `${hearing.hidden}% of the distance`}. From ${stealth} ${hearing.silentFrom} on, nobody hears you while you crouch.`,
        },
        {
          id: "sight",
          title: "How far enemies see",
          text: `Most enemies can see you from about ${sight.day} m away by day and about ${sight.night} m at night. They see ${sight.angle} degrees to each side, and ${sight.near.angle} degrees when you are within ${sight.near.metres} m. Crouching and ${stealth} shorten these distances by less than 1 m.`,
        },
      ],
    },
    {
      id: "lockpicking",
      title: "Lockpicking",
      advice:
        "You need a lockpick in your inventory to try a locked door or chest. Every failed attempt breaks one.",
      lead: `${n.lockpicks.seller} sells them for ${count(n.lockpicks.price)} Diyuul each. ${thievery} and ${perception} improve your chance. The game shows it ${n.lockHides} percentage points too low.`,
      notes: [
        {
          id: "owned-locks",
          title: "Locks that belong to someone",
          text: `Picking them is a crime, and so is opening them with a stolen key. Your bounty goes up by ${bounties.lock} for every attempt that someone sees.`,
        },
      ],
    },
    {
      id: "bounty",
      title: "Crime and bounty",
      short: "Crime",
      advice:
        'An action is a crime if its text is red, such as "Pick Hard Lock". If someone sees you commit a crime, you get a bounty.',
      crime: "Pick Hard Lock",
      lead: "Without a witness, you don't get one, and it disappears if everyone who saw the crime dies. Each region has a bounty of its own.",
      notes: [
        {
          id: "stolen",
          title: "Stolen items",
          text: `${n.fences} buy stolen or illegal items, even if nobody saw you take them. When you pay your bounty or go to jail, the guards take your stolen items, but you keep all others.${crime.keeps.length > 0 ? ` In ${crime.keeps.map(({ name }) => name).join(" and ")}, you can steal them back from the Confiscation Lockbox near the jail.` : ""}`,
        },
        {
          id: "pickpocketing",
          title: "Pickpocketing",
          text: `Crouch behind someone who hasn't noticed you to pickpocket them. ${thievery} and ${perception} improve your chance. It is lower for heavy or valuable items and for people of a high level. You can't take what someone wears.`,
        },
        {
          id: "crime-reputation",
          title: "Reputation",
          text: "A crime doesn't change your reputation with a faction, but the people who see it like you less.",
        },
      ],
    },
    {
      id: "money",
      title: "Trading",
      advice: `Merchants charge about ${n.trade.asks} times the value of an item, and they pay you about ${Math.round(n.trade.pays * 100)}% of it.`,
      lead: `You get better prices with more ${speech} and ${charisma}. You also pay less if the merchant likes you.`,
      notes: [
        {
          id: "selling",
          title: "Selling",
          text: `Merchants can't pay you more Diyuul than they have. They have new money after ${many(n.merchants.money, "day")}.`,
        },
        {
          id: "part-of-stack",
          title: "Part of a stack",
          text: 'To trade part of a stack, click it, choose the number with the slider and click "Transfer". You can also do this at a chest or when you drop items.',
        },
        {
          id: "stock",
          title: "New goods",
          text: `Merchants have new goods after ${many(n.merchants.goods, "day")}. What you sold them is gone then.`,
        },
        {
          id: "discounts",
          title: "Prices after quests",
          text: "Some merchants change their prices after a quest. Their pages say when.",
        },
      ],
    },
    {
      id: "brewing",
      title: "Brewing and cooking",
      short: "Brewing",
      advice:
        "You brew potions at an Alchemy Bench and make food and drinks at a Cooking Pot. You can only make what you know the recipe for.",
      lead: `You learn a recipe by clicking it in your inventory, which uses it up. ${known.length > 0 ? `You know ${known.join(" and ")} from the start.` : ""}`,
      notes: [
        {
          id: "ingredients",
          title: "Ingredients",
          text: "Most recipes ask for a kind of ingredient, such as Healing or Meat, and you can use any ingredient of that kind. Brewing never fails.",
        },
        {
          id: "recipe-skill",
          title: `${alchemy} for recipes`,
          text: `Some recipes need ${alchemy}, even for food and drinks. Others give you a stronger potion if you have more of it.`,
        },
        ...(n.brewing.carried.length > 0
          ? [
              {
                id: "anywhere",
                title: "Brewing anywhere",
                text: `${n.brewing.carried.map(({ craft, item }) => `With the ${item.name}, you can ${craft === "cooking" ? "cook" : "brew"} anywhere.`).join(" ")}`,
              },
            ]
          : []),
      ],
    },
    {
      id: "potions",
      title: "Potions and food",
      short: "Potions",
      advice: `The higher your ${alchemy}, the stronger your potions. Below ${alchemy} ${n.fullAlchemy}, they do less than their description says.`,
      lead: "Food always has its full effect. How long something lasts never changes.",
      notes: [
        {
          id: "stacking",
          title: "Using something twice",
          text: "Health, Mana, Stamina and resistance potions add their time. Speed potions and most food only restart their timer. Two different potions or foods work side by side, also a lesser and a greater potion.",
        },
        {
          id: "throwing-potions",
          title: "Throwing potions",
          text: "A throwing potion hits everyone near the spot where it lands, including you.",
        },
      ],
    },
    {
      id: "reputation",
      title: "Reputation",
      advice: `Merchants charge less if they like you. At ${n.refusedAt}, people won't talk or trade with you, except for quests.`,
      lead: "Quests and some replies change your reputation with a faction. You can't join one.",
      notes: [
        {
          id: "first-impression",
          title: "First impressions",
          text: `People like you ${n.trade.opinion.perCharisma} points more for each point of ${charisma} above ${n.trade.opinion.neutral}, and ${n.trade.opinion.perCharisma} points less for each point below. Some clothes also change how much they like you. In a conversation, the face beside the name shows how much someone likes you.`,
        },
        {
          id: "bad-opinion",
          title: "Crimes and failed checks",
          text: `A failed check costs you ${n.offences.failedCheck} points with that person, a hit ${n.offences.hit} and a theft up to ${n.offences.theft.most}. Everyone who sees you kill someone likes you ${n.offences.kill} points less. People forgive most of a crime after you pay your bounty.`,
        },
      ],
    },
    {
      id: "travel",
      title: "Travel",
      advice: "You can't travel by clicking on the map, but some people take you along for Diyuul.",
      lead: "You arrive at once, and no time passes.",
      notes: [
        {
          id: "mark-recall",
          title: "Mark and Recall",
          text: "Cast Mark where you want to come back to. When you cast Recall later, you return there. This uses up the mark, so you have to cast Mark again before the next Recall.",
        },
      ],
    },
    {
      id: "controls",
      title: "Controls and settings",
      short: "Controls",
      advice: "These are the keys at the start.",
      lead: "You can change them in the options.",
      notes: [
        {
          id: "third-person",
          title: "Third person",
          text: "Press V or, on a controller, D-pad up to switch between first and third person. Once you draw a weapon, you always play in first person.",
        },
        {
          id: "map-markers",
          title: "Map markers",
          text: "Click on the map to set a marker of your own and give it a name. Click the marker to delete it.",
        },
        {
          id: "field-of-view",
          title: "Field of view and brightness",
          text: "You can change both on the Game page of the options. The brightness is called Gamma there.",
        },
        {
          id: "quickslots",
          title: "Quickslots",
          text: "Hover over an item in your inventory and press a number to put it on that quickslot. With a controller, select the item and hold Y.",
        },
        {
          id: "mods",
          title: "Mods",
          text: 'Put the mod into the "Mods" folder inside the folder of the game. Then open "Mods" in the main menu, activate the mod and apply the change. Mods from the Steam Workshop appear in the same menu after you subscribe to them. The developers have also announced that the mod manager of Nexus Mods will support Ardenfall.',
        },
        {
          id: "steam-deck",
          title: "Steam Deck",
          text: "The game runs on the Steam Deck, but it isn't officially verified yet. Some of the text is small. Spellcast Studios plans to improve that and the frame rate during Early Access.",
        },
      ],
    },
  ];
}
