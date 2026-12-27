<script lang="ts">
  import Ground from "#lib/full/place/Ground.svelte";
  import Islands from "#lib/full/place/Islands.svelte";
  import Village from "#lib/full/place/Village.svelte";
  import PlacePage from "#lib/full/PlacePage.svelte";

  const { data } = $props();
</script>

<!-- Another place gets a new page, which must not keep the row picked here. -->
{#key data.address}
  {#if !data.written}<PlacePage data={data.listed} />
  {:else if data.written.kind === "village"}<Village data={data.written} />
  {:else if data.written.kind === "islands"}<Islands data={data.written} />
  {:else}<Ground data={data.written} />{/if}
{/key}
