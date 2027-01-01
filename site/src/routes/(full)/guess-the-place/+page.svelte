<script lang="ts">
  import GuessPage from "#lib/full/GuessPage.svelte";

  const { data } = $props();
</script>

<GuessPage {data} />
