<script lang="ts">
  import type { Link } from "../../../../pipeline/src/publish/document.ts";
  import Icon from "./Icon.svelte";

  const { to, icons }: { to: Link; icons: Record<string, string> } = $props();
</script>

{#if to.address}
  <a href="/items/{to.address}"><Icon src={icons[to.address]} size={24} />{to.name}</a>
{:else}{to.name}{/if}

<style>
  a {
    display: inline-flex;
    vertical-align: middle;
    align-items: center;
    gap: 0.4rem;
    min-height: 1.75rem;
  }
</style>
