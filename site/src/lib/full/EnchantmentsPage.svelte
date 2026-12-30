<script lang="ts">
  import { onMount } from "svelte";
  import Head from "../components/Head.svelte";
  import { game, isDemo, titled } from "../build.ts";
  import YourCharacter from "./character/YourCharacter.svelte";
  import { statsOf } from "./character/learned.svelte.ts";
  import Chips from "./Chips.svelte";
  import { whenText } from "./effecttext.ts";
  import EnchantmentRow from "./EnchantmentRow.svelte";
  import {
    type Enchanted,
    type Enchantment,
    enchantmentsPath,
    type Purpose,
  } from "./enchantments.ts";
  import Filters from "./Filters.svelte";
  import { kinds } from "./kinds.ts";
  import More from "./More.svelte";
  import Opening from "./Opening.svelte";
  import Page from "./Page.svelte";
  import Part from "./Part.svelte";
  import Rows from "./Rows.svelte";
  import { ruleUrl } from "./statlinks.ts";
  import Title from "./Title.svelte";
  import { toRow } from "./torow.ts";

  interface Props {
    enchantments: readonly Enchantment[];
    purposes: readonly Purpose[];
    /** The part of its strength, in percent, that an enchantment has without the skill for its item. */
    below: number;
  }
  /** All enchantments by what they do for a player. A reader narrows them down by that and by the item for them. */
  const { enchantments, purposes, below }: Props = $props();

  /** So many of a purpose stand open before a reader asks for one, a line of them on a wide page. */
  const FIRST = 3;
  /** An enchantment can have the name of a purpose. */
  const partOf = (id: string) => `for-${id}`;
  let typed = $state("");
  let type = $state("");
  let purpose = $state("");
  let isReady = $state(false);
  /** The types that some item has, below the lists that hold them. */
  const types = $derived(
    kinds
      .map((kind) => ({
        title: kind.title,
        types: kind.types.filter((one) => enchantments.some((own) => own.types.includes(one))),
      })) // prettier-ignore
      .filter((kind) => kind.types.length > 0),
  );
  onMount(() => {
    const address = new URLSearchParams(location.search);
    typed = address.get("q") ?? "";
    const [asked, wanted] = [address.get("type") ?? "", address.get("for") ?? ""];
    if (types.some((kind) => kind.types.includes(asked))) type = asked;
    if (purposes.some(({ id }) => id === wanted)) purpose = wanted;
    isReady = true;
    void toRow(location.hash.slice(1));
  });
  /** Keeps the address up to date, so that a reader can share it or come back to it. */
  $effect(() => {
    if (!isReady) return;
    const query = new URLSearchParams(Object.entries({ for: purpose, type, q: typed }).filter(([, value]) => value)); // prettier-ignore
    const search = query.size > 0 ? `?${query}` : "";
    if (search !== location.search)
      history.replaceState(history.state, "", location.pathname + search + location.hash);
  });

  interface Shown {
    one: Enchantment;
    things: readonly Enchanted[];
  }
  const wordsOf = ({ name, called, when, types: own, things }: Enchantment) =>
    [name, called, when, when && whenText(when), ...own, ...things[0]!.texts.map(({ text }) => text)].join(" ").toLowerCase(); // prettier-ignore
  const found = $derived(
    enchantments
      .filter((one) => purpose === "" || one.purpose === purpose)
      .map((one): Shown => ({ one, things: one.things.filter((thing) => type === "" || thing.type === type) })) // prettier-ignore
      .filter(({ one, things }) => things.length > 0 && typed.toLowerCase().split(/\s+/).every((word) => wordsOf(one).includes(word))), // prettier-ignore
  );
  const isSure = ({ things }: Shown) => things.some(({ way }) => way !== null);
  const sure = $derived(found.filter(isSure));
  const unsure = $derived(found.filter((each) => !isSure(each)));
  const isNarrowed = $derived(purpose !== "" || type !== "" || typed !== "");
  const stats = $derived(
    statsOf(found.flatMap(({ things }) => things.flatMap(({ texts }) => texts.flatMap(({ grows }) => grows?.scale ?? [])))), // prettier-ignore
  );
  /** The purposes in view, with their enchantments. */
  const groups = $derived(
    purposes
      .map((each) => ({
        ...each,
        id: partOf(each.id),
        own: sure.filter(({ one }) => one.purpose === each.id),
      })) // prettier-ignore
      .filter(({ own }) => own.length > 0),
  );
  function clear() {
    [typed, type, purpose] = ["", "", ""];
  }
</script>

<Head
  title={titled("Enchantments")}
  description="All {enchantments.length} enchantments in {game}: what they do, how strong they are and which items have them."
  path={enchantmentsPath}
/>

{#snippet list(some: readonly Shown[])}
  <Rows>
    {#each some as { one, things } (one.id)}<EnchantmentRow {one} {things} />{/each}
  </Rows>
{/snippet}

<Page
  parts={groups.map(({ id, title, look }) => ({
    id,
    title,
    ...(look ? { art: { symbol: look, sun: "thing" } } : {}),
  }))}
  isHeld
  hasJumps={false}
>
  <Title name="Enchantments" />
  <Opening
    pieces={[
      { text: "Some weapons, armor and jewelry are enchanted. You can't " },
      { text: "enchant items", ...(isDemo ? {} : { href: ruleUrl("enchantments") }) },
      { text: " yourself." },
    ]}
  />
  {#if purposes.length > 0}
    <Chips
      label="Effect"
      chips={purposes.map(({ id, title, look }) => ({
        href: `#${partOf(id)}`,
        title,
        look,
        isCurrent: id === purpose,
      }))}
      onPick={isReady
        ? (href) =>
            (purpose = href === `#${partOf(purpose)}` ? "" : href.slice(partOf("").length + 1))
        : undefined}
    />
  {/if}
  <Filters label="Filter enchantments" {isReady}>
    <label class="typed">
      <span>Name or effect</span>
      <input type="search" bind:value={typed} autocomplete="off" spellcheck="false" />
    </label>
    <label>
      <span>Kind of item</span>
      <select bind:value={type}>
        <option value="">Any</option>
        {#each types as { title, types: own } (title)}
          <optgroup label={title}>
            {#each own as option (option)}<option>{option}</option>{/each}
          </optgroup>
        {/each}
      </select>
    </label>
  </Filters>

  <p class="count" role="status">
    {found.length === 0
      ? "No matches"
      : `${sure.length} ${sure.length === 1 ? "enchantment" : "enchantments"}`}
    {#if isNarrowed}<button type="button" class="link" onclick={clear}>Clear filters</button>{/if}
  </p>
  {#if stats.length > 0}<YourCharacter {stats} />{/if}

  {#if purposes.length === 0}{@render list(sure)}{/if}
  {#each groups as { id, title, own } (id)}
    {@const first = isNarrowed || own.length <= FIRST + 1 ? own.length : FIRST}
    <Part {id} {title}>
      {@render list(own.slice(0, first))}
      {#if own.length > first}
        <More title="{own.length - first} more">{@render list(own.slice(first))}</More>
      {/if}
    </Part>
  {/each}
  {#if unsure.length > 0}
    <div class="unsure">
      <More count={unsure.length} title="{unsure.length} unconfirmed" isUnconfirmed>
        {@render list(unsure)}
      </More>
    </div>
  {/if}
  <p class="below">
    If your skill is too low for an item, its enchantments only have {below}% of their strength.
  </p>
</Page>

<style>
  .count {
    margin-top: var(--space-3);
    color: var(--ink-soft);
    font: var(--font-small);
  }
  .count .link {
    margin-left: var(--space-2);
  }
  .below {
    max-width: var(--reading);
    margin-top: var(--space-3);
  }
  .unsure {
    margin-top: var(--space-4);
  }
</style>
