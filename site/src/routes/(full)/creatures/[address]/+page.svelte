<script lang="ts">
  import CreaturePage from "#lib/full/CreaturePage.svelte";

  const { data } = $props();
</script>

<CreaturePage {data} />
