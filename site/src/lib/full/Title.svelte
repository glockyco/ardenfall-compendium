<script lang="ts">
  import type { Snippet } from "svelte";

  interface Props {
    name: string;
    /** What sets it apart from its namesakes. */
    addition?: string | null;
    /** The emblem of a faction, behind its name. */
    emblem?: string | undefined;
    /** What it is, in a few words. */
    kind?: Snippet | undefined;
  }
  const { name, addition = null, emblem, kind }: Props = $props();
  /** The letters of its longest word, by which `app.css` fits the name into its room. */
  const longest = $derived(Math.max(...name.split(/[\s-]/).map(({ length }) => length)));
</script>

<!-- The title stands at the same spot of every page, so nothing comes before it. -->
<h1 style:--longest={longest}>
  {name}{#if addition}&nbsp;<small>{addition}</small>{/if}{#if emblem}<img
      src={emblem}
      alt=""
    />{/if}
</h1>
{#if kind}<p class="kind">{@render kind()}</p>{/if}

<style>
  h1 {
    overflow-wrap: break-word;
  }
  img {
    display: inline-block;
    width: 1.35em;
    height: 1.35em;
    margin: -0.3em 0 -0.25em 0.25em;
    object-fit: contain;
    vertical-align: middle;
  }
  small {
    display: block;
    margin-top: var(--space-0);
    font: var(--font-group);
  }
  .kind {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    gap: var(--space-1) var(--space-2);
    margin-top: var(--space-1);
    color: var(--ink-soft);
    font: var(--font-small);
  }
</style>
