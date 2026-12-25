<script lang="ts">
  import FactionPage from "#lib/full/FactionPage.svelte";

  const { data } = $props();
</script>

<FactionPage {data} />
