// The website's pages use this too, so it must not load the checks of a snapshot.

/** The text without the game's markup, and with words where the game picks some for the player. */
export function plainText(text: string): string {
  // A choice can hold a tag, such as one that makes a word bold.
  return text
    .replace(/<\/?\w+(?:=[^<>]*)?\/?>/g, "")
    .replace(CHOICE, picked)
    .replace(/<[^<>]*>/g, "");
}

/**
 * Words that depend on the player, the speaker or the weather, such as `<player_gender = male ? "lad" : "lass">`. The
 * writers left out some of the quotation marks.
 */
const CHOICE =
  /<(\w+) *(!?=)=? *([^<>?"]*?) *\? *(?:"([^"<>]*)" *: *"([^"<>]*)"|"([^"<>]*?) *: *"([^"<>]*)") *>/g;

/** The version that someone says, where the game picks one by their own age or gender. The rest stays as it is. */
export function spokenBy(
  text: string,
  { age, gender }: { readonly age: string | null; readonly gender: string | null },
): string {
  const own: Record<string, string | null> = { npc_age: age, npc_gender: gender };
  return text.replace(CHOICE, (whole: string, ...found: (string | undefined)[]) => {
    const [name, sign, value, one, other, loose, last] = found;
    const fact = own[name!];
    if (!fact) return whole;
    const isIt = (fact.toLowerCase() === value!.toLowerCase()) === (sign === "=");
    return (isIt ? (one ?? loose) : (other ?? last)) ?? "";
  });
}

/** So many words are a form of address or a name, and more are a sentence. */
const FEW = 3;

/**
 * Both versions as `lad/lass` where every reader is one of the two, because a page doesn't know who reads it. Of a
 * people, everyone else is more, so their words stand there. Of anything else, such as the weather, only what holds
 * without a condition does.
 */
function picked(...found: (string | number | undefined)[]): string {
  const [, name, sign, value, one, other, loose, last] = found as (string | undefined)[];
  const [at, text] = found.slice(-2) as [number, string];
  const versions = [one ?? loose ?? "", other ?? last ?? ""] as const;
  const [when, otherwise] = sign === "=" ? versions : [versions[1], versions[0]];
  const words = worded(name!, value!, when, otherwise);
  const isAfterWord = /[\p{L}\d]/u.test(text[at - 1] ?? "");
  if (/^[\p{L}\d]/u.test(words)) return isAfterWord ? ` ${words}` : words;
  if (words.trim() !== "") return words;
  // A space for words that are left out would stand before a comma.
  const isBeforeWord = /[\p{L}\d]/u.test(text[at + String(found[0]).length] ?? "");
  return isAfterWord && isBeforeWord ? " " : "";
}

function worded(name: string, value: string, when: string, otherwise: string): string {
  const isOfReader = /^(?:player_(?:gender|shortrace|age)|npc_(?:gender|age))$/.test(name);
  const namesIt = name === "player_race" && when.toLowerCase().includes(value.toLowerCase());
  if (!isOfReader && !namesIt) return otherwise;
  const [, first = "", firstEnd = ""] = /^\s*(.*?)([.,!?]*)\s*$/s.exec(when) ?? [];
  const [, second = "", secondEnd = ""] = /^\s*(.*?)([.,!?]*)\s*$/s.exec(otherwise) ?? [];
  if (/^\W*$/.test(first)) return when;
  // `; or in your case ...` and `, miss.` go on with a sentence that is whole without them.
  if (/^\W*$/.test(second)) return otherwise;
  // A star opens or closes what someone does, so two of them would mix that with what they say.
  if (when.includes("*")) return value === "old" ? otherwise : when;
  const isShort = [first, second].every((words) => words.split(" ").length <= FEW);
  if (!isShort) return `${when.trim()} / ${otherwise.trim()}`;
  // Without the spaces, `an old/a young woman` would join the wrong words.
  const between = /\s/.test(first + second) ? " / " : "/";
  return `${first}${between}${second}${firstEnd || secondEnd}`;
}
