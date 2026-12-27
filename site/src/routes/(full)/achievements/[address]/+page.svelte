<script lang="ts">
  import AchievementPage from "#lib/full/AchievementPage.svelte";

  const { data } = $props();
</script>

{#key data.address}<AchievementPage {data} />{/key}
