<script lang="ts">
  import CharacterPage from "#lib/full/character/CharacterPage.svelte";

  const { data } = $props();
</script>

<CharacterPage {data} />
