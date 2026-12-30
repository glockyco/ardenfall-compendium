<script lang="ts">
  import { onMount } from "svelte";
  import { textAt } from "../../../../pipeline/src/rules/scaling.ts";
  import { lackOf, shareFor, statAt, statsOf } from "./character/learned.svelte.ts";
  import YourCharacter from "./character/YourCharacter.svelte";
  import { merged, said } from "./effects.ts";
  import type { Enchanted, Enchantment } from "./enchantments.ts";
  import Filters from "./Filters.svelte";
  import { typeUrl } from "./kinds.ts";
  import type { Piece } from "./links.ts";
  import ListRow from "./ListRow.svelte";
  import More from "./More.svelte";
  import Rows from "./Rows.svelte";

  const { enchantments }: { enchantments: readonly Enchantment[] } = $props();

  let typed = $state("");
  let kind = $state("");
  let isReady = $state(false);
  onMount(() => {
    typed = new URLSearchParams(location.search).get("q") ?? "";
    isReady = true;
  });
  const kinds = $derived([...new Set(enchantments.flatMap((one) => one.kinds))]);
  const wordsOf = (one: Enchantment) =>
    [one.name, one.when, ...one.types, ...(one.things[0]?.texts.map(({ text }) => text) ?? [])]
      .join(" ")
      .toLowerCase();
  const found = $derived(
    enchantments.filter(
      (one) =>
        (kind === "" || one.kinds.includes(kind)) &&
        typed
          .toLowerCase()
          .split(/\s+/)
          .every((word) => wordsOf(one).includes(word)),
    ),
  );
  const isSure = ({ things }: Enchantment) => things.some((thing) => !thing.isUnconfirmed);
  const sure = $derived(found.filter(isSure));
  const unsure = $derived(found.filter((one) => !isSure(one)));
  const scales = $derived(
    found.flatMap(({ things }) =>
      things.flatMap(({ texts }) => texts.flatMap(({ grows }) => grows?.scale ?? [])),
    ),
  );
  const stats = $derived(statsOf(scales));

  const sentencesOf = (text: string) => said(text).split(/(?<=\.)\s+/);
  const doneOn = ({ texts }: Enchanted, by = shareFor) =>
    texts.flatMap((text) => sentencesOf(textAt(text, by)));
  /** What stands above all of the items already, because it is the same on each. */
  function sharedBy({ things }: Enchantment): ReadonlySet<string> {
    const [first, ...others] = things.map((thing) => doneOn(thing));
    return new Set(first!.filter((sentence) => others.every((own) => own.includes(sentence))));
  }
  const foundOn = ({ types }: Enchantment): Piece[] => [
    { text: "Found on: " },
    ...types.flatMap((type, at) => [
      ...(at > 0 ? [{ text: ", " }] : []),
      { text: type, href: typeUrl(type) },
    ]),
  ];
  const own = (sentences: readonly string[], shared: ReadonlySet<string>): Piece[][] => {
    const text = sentences.filter((sentence) => !shared.has(sentence)).join(" ");
    return text === "" ? [] : [[{ text }]];
  };
  /** What it does on all of its items, from the weakest to the strongest. */
  function effectOf({ when, things }: Enchantment): Piece[] {
    const own = things.some((thing) => !thing.isUnconfirmed)
      ? things.filter((thing) => !thing.isUnconfirmed)
      : things;
    const lines = own[0]!.texts.map((_, at) =>
      merged(own.flatMap(({ texts }) => (texts[at] ? [textAt(texts[at], shareFor)] : []))),
    );
    return [{ text: `${when ? `${when}: ` : ""}${lines.join(" ")}` }];
  }
  /** What a reader whose skill is too low would get with enough of it. */
  function laterOf(thing: Enchanted, shared: ReadonlySet<string>): Piece[][] {
    const scale = thing.texts.flatMap(({ grows }) => grows && lackOf(grows.scale) ? grows.scale : [])[0]; // prettier-ignore
    if (!scale?.skill) return [];
    const [then] = own(
      doneOn(thing, (one) => shareFor(one, scale.minimum)),
      shared,
    );
    return then ? [[{ text: `With ${statAt(scale.skill).name} ${scale.minimum}: ` }, ...then]] : [];
  }
</script>

<Filters label="Filter enchantments" {isReady}>
  <label class="typed">
    <span>Name or effect</span>
    <input type="search" bind:value={typed} autocomplete="off" spellcheck="false" />
  </label>
  <label>
    <span>Items</span>
    <select bind:value={kind}>
      <option value="">Any</option>
      {#each kinds as option (option)}<option>{option}</option>{/each}
    </select>
  </label>
</Filters>

<p class="count" role="status">
  {found.length === 0
    ? "No matches"
    : `${sure.length} ${sure.length === 1 ? "enchantment" : "enchantments"}`}
</p>
{#if stats.length > 0}<YourCharacter {stats} />{/if}

{#snippet list(some: readonly Enchantment[])}
  <Rows>
    {#each some as one (one.id)}
      {@const shared = sharedBy(one)}
      <ListRow id={one.id} name={one.name} lines={[effectOf(one), foundOn(one)]}>
        <More title={`${one.things.length} ${one.things.length === 1 ? "item" : "items"}`} isLine>
          <div class="things">
            <Rows>
              {#each one.things as thing (thing.href)}
                <ListRow
                  name={thing.name}
                  href={thing.href}
                  lines={[
                    ...own(doneOn(thing), shared),
                    ...laterOf(thing, shared),
                    ...(thing.isUnconfirmed ? [[{ text: "Unconfirmed." }]] : []),
                  ]}
                />
              {/each}
            </Rows>
          </div>
        </More>
      </ListRow>
    {/each}
  </Rows>
{/snippet}

{@render list(sure)}
{#if unsure.length > 0}
  <More count={unsure.length} title="{unsure.length} unconfirmed" isUnconfirmed>
    {@render list(unsure)}
  </More>
{/if}

<style>
  /* The column of one enchantment is too narrow for several of its items beside each other. */
  .things {
    --columns: 1;
  }
  .count {
    margin-top: var(--space-3);
    color: var(--ink-soft);
  }
</style>
