<script lang="ts">
  import LorePage from "#lib/full/LorePage.svelte";
  import LoreSubject from "#lib/full/LoreSubject.svelte";

  const { data } = $props();
</script>

{#if data.subject}<LoreSubject data={data.subject} />{:else}<LorePage data={data.question} />{/if}
