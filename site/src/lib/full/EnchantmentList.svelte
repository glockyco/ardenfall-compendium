<script lang="ts">
  import { onMount, tick } from "svelte";
  import YourCharacter from "./character/YourCharacter.svelte";
  import { statsOf } from "./character/learned.svelte.ts";
  import Chips from "./Chips.svelte";
  import { whenText } from "./effecttext.ts";
  import EnchantmentRow from "./EnchantmentRow.svelte";
  import type { Enchanted, Enchantment, Purpose } from "./enchantments.ts";
  import Filters from "./Filters.svelte";
  import { kinds } from "./kinds.ts";
  import More from "./More.svelte";
  import Part from "./Part.svelte";
  import Rows from "./Rows.svelte";
  import { toRow } from "./torow.ts";

  interface Props {
    enchantments: readonly Enchantment[];
    purposes: readonly Purpose[];
  }
  /** All enchantments by what they do for a player. A reader narrows them down by that and by the item for them. */
  const { enchantments, purposes }: Props = $props();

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
  let status = $state<HTMLElement>();
  /** Picking the same one again shows all of them. A phone goes on to what the reader picked, which lies below the filters. */
  async function pick(href: string) {
    const { id } = purposes.find((one) => href === `#${partOf(one.id)}`)!;
    purpose = purpose === id ? "" : id;
    await tick();
    const part = document.getElementById(partOf(purpose));
    if (part && part.getBoundingClientRect().top > innerHeight * 0.8) status?.scrollIntoView();
  }
  function clear() {
    [typed, type, purpose] = ["", "", ""];
  }
</script>

{#if purposes.length > 0}
  <Chips
    label="Effect"
    isWhole
    chips={purposes.map(({ id, title, look }) => ({
      href: `#${partOf(id)}`,
      title,
      look,
      isCurrent: id === purpose,
    }))}
    onPick={isReady ? (href) => void pick(href) : undefined}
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

<p class="count" role="status" bind:this={status}>
  {found.length === 0
    ? "No matches"
    : `${sure.length} ${sure.length === 1 ? "enchantment" : "enchantments"}`}
  {#if isNarrowed}<button type="button" class="link" onclick={clear}>Clear filters</button>{/if}
</p>
{#if stats.length > 0}<YourCharacter {stats} />{/if}

{#snippet list(some: readonly Shown[])}
  <Rows>
    {#each some as { one, things } (one.id)}<EnchantmentRow {one} {things} />{/each}
  </Rows>
{/snippet}

{#if purposes.length === 0}{@render list(sure)}{/if}
{#each purposes as { id, title } (id)}
  {@const own = sure.filter(({ one }) => one.purpose === id)}
  {@const first = isNarrowed || own.length <= FIRST + 1 ? own.length : FIRST}
  {#if own.length > 0}
    <Part id={partOf(id)} {title}>
      {@render list(own.slice(0, first))}
      {#if own.length > first}
        <More title="{own.length - first} more">{@render list(own.slice(first))}</More>
      {/if}
    </Part>
  {/if}
{/each}
{#if unsure.length > 0}
  <div class="unsure">
    <More count={unsure.length} title="{unsure.length} unconfirmed" isUnconfirmed>
      {@render list(unsure)}
    </More>
  </div>
{/if}

<style>
  .count {
    margin-top: var(--space-3);
    color: var(--ink-soft);
  }
  .count .link {
    margin-left: var(--space-2);
  }
  .unsure {
    margin-top: var(--space-4);
  }
</style>
