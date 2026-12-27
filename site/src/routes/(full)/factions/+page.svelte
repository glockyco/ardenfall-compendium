<script lang="ts">
  import FactionsPage from "#lib/full/FactionsPage.svelte";
  import FactionOnly from "#lib/full/place/FactionOnly.svelte";

  const { data } = $props();
</script>

{#if data.only}<FactionOnly data={data.only} />{:else}<FactionsPage data={data.all} />{/if}
