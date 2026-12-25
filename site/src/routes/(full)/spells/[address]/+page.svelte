<script lang="ts">
  import SpellPage from "#lib/full/SpellPage.svelte";

  const { data } = $props();
</script>

{#key data.address}<SpellPage {data} />{/key}
