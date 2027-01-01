<script lang="ts">
  import PlacePage from "#lib/full/PlacePage.svelte";
  import RegionPage from "#lib/full/RegionPage.svelte";

  const { data } = $props();
</script>

{#if data.around}<RegionPage data={{ ...data.listed, region: null, around: data.around }} />
{:else}<PlacePage data={data.listed} />{/if}
