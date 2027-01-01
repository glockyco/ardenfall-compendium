<script lang="ts">
  import AwardsPage from "#lib/full/AwardsPage.svelte";

  const { data } = $props();
</script>

<AwardsPage {data} />
