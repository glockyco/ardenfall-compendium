<script lang="ts">
  import type { Snippet } from "svelte";

  interface Props {
    name: string;
    /** What sets it apart from its namesakes. */
    addition?: string | null;
    /** What it is, in a few words. */
    kind?: Snippet | undefined;
  }
  const { name, addition = null, kind }: Props = $props();
</script>

<!-- The title stands at the same spot of every page, so nothing comes before it. -->
<h1>
  {name}{#if addition}&nbsp;<small>{addition}</small>{/if}
</h1>
{#if kind}<p class="kind">{@render kind()}</p>{/if}

<style>
  h1 {
    font-size: var(--title-page);
    overflow-wrap: break-word;
  }
  small {
    display: block;
    margin-top: 0.3rem;
    font-size: var(--title-3);
  }
  .kind {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    gap: 0.375rem 0.75rem;
    margin-top: var(--space-1);
    color: var(--ink-soft);
  }
</style>
