<script lang="ts">
  import { textAt } from "../../../../pipeline/src/rules/scaling.ts";
  import { lackOf, shareFor, statAt } from "./character/learned.svelte.ts";
  import { merged } from "./effects.ts";
  import { shortText, whenText } from "./effecttext.ts";
  import type { Enchanted, Enchantment } from "./enchantments.ts";
  import type { Piece } from "./links.ts";
  import ListRow from "./ListRow.svelte";
  import More from "./More.svelte";
  import type { Look } from "./photos.ts";
  import Rows from "./Rows.svelte";
  import { and } from "./words.ts";

  /** What an enchantment does at a glance, with the items that have it. `things` are those that the reader asks for. */
  const { one, things }: { one: Enchantment; things: readonly Enchanted[] } = $props();

  /** So many things show their pictures before a reader opens their list. */
  const SEEN = 3;
  const sentencesOf = (text: string) => shortText(text).split(/(?<=\.)\s+/);
  const doneOn = ({ texts }: Enchanted, by = shareFor) =>
    sentencesOf(texts.map((text) => textAt(text, by)).join(" "));
  /** What it does on all of them, from the weakest to the strongest. */
  const does = $derived.by(() => {
    const known = things.filter(({ way }) => way !== null);
    const own = known.length > 0 ? known : things;
    const lines = own[0]!.texts.map((_, at) =>
      merged(own.flatMap(({ texts }) => (texts[at] ? [textAt(texts[at], shareFor)] : []))),
    );
    return shortText(lines.join(" "));
  });
  /** The numbers stand out, because they are what a reader compares. */
  const parts = $derived(does.split(/([+-]?\d+(?:\.\d+)?%?(?: to \d+(?:\.\d+)?%?)?(?: s\b)?)/));
  /** What stands above all of the things already, because it is the same on each. */
  const shared = $derived(
    new Set(doneOn(things[0]!).filter((line) => things.every((thing) => doneOn(thing).includes(line)))), // prettier-ignore
  );
  const own = (sentences: readonly string[]) => sentences.filter((sentence) => !shared.has(sentence)).join(" "); // prettier-ignore
  const NUMBERS = /[+-]?\d+(?:\.\d+)?%?/g;
  /** What it does on one thing where the others differ, and what it would do for a reader whose skill is too low. */
  function strengthOf(thing: Enchanted): Piece[][] {
    const now = own(doneOn(thing));
    const scale = thing.texts.flatMap(({ grows }) => grows && lackOf(grows.scale) ? grows.scale : [])[0]; // prettier-ignore
    const then = scale?.skill ? own(doneOn(thing, (each) => shareFor(each, scale.minimum))) : "";
    if (now === "" && then === "") return [];
    if (then === "" || then === now) return [[{ text: now }]];
    const skill = `${statAt(scale!.skill!).name} ${scale!.minimum}`;
    const [before, after] = [now.match(NUMBERS) ?? [], then.match(NUMBERS) ?? []];
    // The words are the same, so only the numbers follow.
    return now.replace(NUMBERS, "#") === then.replace(NUMBERS, "#")
      ? [[{ text: `${now.replace(/\.$/, "")}, ${and(after.filter((number, at) => number !== before[at]))} with ${skill}.` }]] // prettier-ignore
      : [[{ text: `${now} With ${skill}: ${then}`.trim() }]];
  }
  const looks = $derived([...new Set(things.map(({ look }) => look))].filter((look): look is Look => look !== undefined).slice(0, SEEN)); // prettier-ignore
  const about = $derived([one.apart && `Found ${one.apart}.`, one.called && `Look for "${one.called}" in item names.`].filter(Boolean).join(" ")); // prettier-ignore
</script>

<ListRow
  id={one.id}
  name={one.name}
  heading={one.purpose === null ? undefined : "h3"}
  look={one.look ?? ""}
>
  <div class="does">
    {#if one.when}{whenText(one.when)}:{/if}
    {#each parts as part, at (at)}{#if at % 2 === 1}<b>{part}</b>{:else}{part}{/if}{/each}
  </div>
  {#if about}<p>{about}</p>{/if}
  <More title="{things.length} items" count={things.length === 1 ? 1 : undefined} isLine {looks}>
    <div class="things">
      <Rows>
        {#each things as thing (thing.href)}
          <ListRow
            name={thing.name}
            href={thing.href}
            look={thing.look ?? ""}
            lines={[...strengthOf(thing), thing.way ?? [{ text: "Unconfirmed." }]]}
          />
        {/each}
      </Rows>
    </div>
  </More>
</ListRow>

<style>
  .does {
    line-height: 1.35;
  }
  .does + p {
    margin-top: var(--space-0);
  }
  b {
    color: var(--tone-blossom);
    font-weight: 800;
    white-space: nowrap;
  }
  /* The column of one enchantment is too narrow for several of its items beside each other. */
  .things {
    --columns: 1;
  }
</style>
