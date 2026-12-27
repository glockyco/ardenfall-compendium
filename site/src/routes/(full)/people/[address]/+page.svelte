<script lang="ts">
  import PersonPage from "#lib/full/PersonPage.svelte";

  const { data } = $props();
</script>

<PersonPage {data} />
