<script lang="ts">
  /** The first thing on the page of something that nobody can get, in the colour of what a character lacks. */
  const { text }: { text: string } = $props();
</script>

<p>{text}</p>

<style>
  p {
    color: var(--accent);
  }
</style>
