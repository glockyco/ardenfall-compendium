<script lang="ts">
  import Face from "./Face.svelte";
  import type { LoreLink } from "./lore.ts";

  /** The way from an answer to the others who answer the same question. */
  const { title, href, faces, more }: LoreLink = $props();
  const names = $derived([
    ...faces.map(({ name }) => name),
    ...(more > 0 ? [more === 1 ? "another person" : `${more} others`] : []),
  ]);
  const who = $derived(names.length > 1 ? `${names.slice(0, -1).join(", ")} and ${names.at(-1)}` : names[0]); // prettier-ignore
</script>

<div class="note">
  <span class="faces">
    {#each faces as { name, face } (name)}<Face picture={face} />{/each}
  </span>
  <p>
    <a {href}>{title}</a>
    {#if who}<small>What {who} {names.length > 1 ? "say" : "says"}</small>{/if}
  </p>
</div>

<style>
  .note {
    position: relative;
    display: flex;
    align-items: center;
    gap: var(--space-3);
    margin-block: var(--space-2);
    padding: var(--space-2) var(--space-3);
    background: var(--panel);
  }
  .note:hover {
    background: var(--panel-raised);
  }
  .faces {
    flex: none;
    display: flex;
  }
  .faces > :global(* + *) {
    margin-left: -0.75rem;
  }
  p {
    margin: 0;
    line-height: 1.3;
  }
  a {
    font-weight: 800;
  }
  /* The whole note is the link. */
  a::after {
    content: "";
    position: absolute;
    inset: 0;
  }
  small {
    display: block;
    color: var(--ink-soft);
    font-size: var(--text-small);
  }
</style>
