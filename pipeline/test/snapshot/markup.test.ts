// The words that the game picks for a player. A page that leaves them out has sentences with holes.
import { expect, test } from "bun:test";
import { plainText } from "../../src/snapshot/markup.ts";

test.each([
  ['Thank ye, <player_gender = male ? "lad" : "lass">.', "Thank ye, lad/lass."],
  ['Fine it is <player_gender = male ? "sir!" : "miss!">', "Fine it is sir/miss!"],
  // Everyone but one people hears the other words.
  ['Then <player_race = wood elf ? "your people" : "the Oaks"> came.', "Then the Oaks came."],
  ['Sorry<player_race != Wood Elf ? ", as we say" : "">.', "Sorry, as we say."],
  [
    'No love for them<player_race = wood elf ? ", though they are yours" : "">.',
    "No love for them.",
  ],
  [
    '<player_race = wood elf ? "I\'m a Wood Elf" : "I\'m a Hill Elf">.',
    "I'm a Wood Elf / I'm a Hill Elf.",
  ],
  // The writers forgot a quotation mark or a space.
  ['Never, <player_age = old ? "old man : "kid"> ...', "Never, old man / kid ..."],
  [
    'A moment for<player_shortrace = elf ? "an elf" : "a dwarf"> like you',
    "A moment for an elf / a dwarf like you",
  ],
  // Neither version may lose what the other one says.
  [
    '<player_gender = male ? "Sir, have you seen a goat" : "Miss, is there a goat here">?',
    "Sir, have you seen a goat / Miss, is there a goat here?",
  ],
  [
    'Nobody was born there. <player_age = old ? "Not in <b>your</b> years." : "Not lately.">',
    "Nobody was born there. Not in your years. / Not lately.",
  ],
  ['Hot<weather = rain ? ", but the rain helps" : "">!', "Hot!"],
  ["A <b>big</b> <color=#fff>cup</color>", "A big cup"],
])("%s", (text, shown) => {
  expect(plainText(text)).toBe(shown);
});
