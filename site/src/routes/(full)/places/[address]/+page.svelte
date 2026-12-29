<script lang="ts">
  import Ground from "#lib/full/place/Ground.svelte";
  import Islands from "#lib/full/place/Islands.svelte";
  import Village from "#lib/full/place/Village.svelte";
  import PlacePage from "#lib/full/PlacePage.svelte";
  import RegionPage from "#lib/full/RegionPage.svelte";

  const { data } = $props();
</script>

{#if !data.written && data.around}<RegionPage
    data={{ ...data.listed, region: null, around: data.around }}
  />
{:else if !data.written}<PlacePage data={data.listed} />
{:else if data.written.kind === "village"}<Village data={data.written} />
{:else if data.written.kind === "islands"}<Islands data={data.written} />
{:else}<Ground data={data.written} />{/if}
