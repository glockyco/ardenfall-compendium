<script lang="ts">
  import SiteShell from "#lib/components/SiteShell.svelte";

  const { children } = $props();
</script>

<SiteShell>{@render children()}</SiteShell>
