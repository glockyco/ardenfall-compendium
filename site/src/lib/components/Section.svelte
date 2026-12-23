<script lang="ts">
  import type { Snippet } from "svelte";

  interface Props {
    id: string;
    title: string;
    /** The pin on the map that belongs to the section. */
    pin?: string | undefined;
    /** The number, letter or icon beside the title. */
    mark?: Snippet;
    children: Snippet;
  }
  const { id, title, pin, mark, children }: Props = $props();
</script>

<section {id} data-pin={pin} aria-labelledby="{id}-title">
  <div class="head">
    {@render mark?.()}
    <h3 id="{id}-title">{title}</h3>
  </div>
  <div class="body">{@render children()}</div>
</section>

<style>
  section {
    padding: 1.5rem 0 1.75rem;
    border-top: 1px solid var(--line);
  }
  .head {
    display: flex;
    align-items: center;
    gap: 0.75rem;
  }
  .body {
    display: grid;
    gap: 0.65rem;
    margin-top: 0.6rem;
  }
</style>
