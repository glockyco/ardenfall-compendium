<script lang="ts">
  import Doubt from "./Doubt.svelte";
  import More from "./More.svelte";
  import RowList from "./RowList.svelte";
  import type { Row } from "./rows.ts";
  import { UNCONFIRMED_HINT } from "./words.ts";

  interface Props {
    homes: readonly Row[];
    /** How many stand open. */
    most: number;
    chosen: string | undefined;
    onShow: ((id: string) => void) | undefined;
    /** Why nobody knows whether a player gets there, when the page says so already. */
    said: string | null;
  }
  const { homes, most, chosen, onShow, said }: Props = $props();
  const sure = $derived(homes.filter(({ unconfirmed }) => !unconfirmed));
  const unsure = $derived(homes.filter(({ unconfirmed }) => unconfirmed));
  /** A list that would hide only a few is shown whole. */
  const limit = $derived(sure.length - most <= 3 ? sure.length : most);
</script>

{#snippet unproven()}
  {#each Map.groupBy(unsure, ({ unconfirmed }) => unconfirmed!) as [reason, rows] (reason)}
    {#if reason !== said}<p><Doubt text={reason} /></p>{/if}
    <RowList {rows} {chosen} {onShow} />
  {/each}
{/snippet}

{#if sure.length > 0}<RowList rows={sure.slice(0, limit)} {chosen} {onShow} />{/if}
{#if sure.length > limit}
  <More title="{sure.length - limit} more">
    <RowList rows={sure.slice(limit)} {chosen} {onShow} />
  </More>
{/if}
{#if unsure.length > 0}
  {#if sure.length > 0}<More
      count={unsure.length}
      title="{unsure.length} unconfirmed"
      hint={UNCONFIRMED_HINT}
    >
      {@render unproven()}
    </More>
  {:else}{@render unproven()}{/if}
{/if}

<style>
  p {
    margin: var(--space-2) 0 var(--space-1);
  }
</style>
