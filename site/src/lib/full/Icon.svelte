<script lang="ts">
  /** The game's drawing of an item. The name always stands beside it, so it has no text. */
  const { src, size }: { src: string | undefined; size: number } = $props();
</script>

{#if src}<img {src} alt="" width={size} height={size} loading="lazy" />{/if}

<style>
  img {
    flex: none;
    object-fit: contain;
  }
</style>
