<script lang="ts">
  import More from "./More.svelte";
  import RowList from "./RowList.svelte";
  import type { Row } from "./rows.ts";

  interface Props {
    homes: readonly Row[];
    /** How many stand open. */
    most: number;
  }
  const { homes, most }: Props = $props();
  /** A list that would hide only a few is shown whole. */
  const limit = $derived(homes.length - most <= 3 ? homes.length : most);
</script>

<RowList rows={homes.slice(0, limit)} />
{#if homes.length > limit}
  <More title="{homes.length - limit} more">
    <RowList rows={homes.slice(limit)} />
  </More>
{/if}
