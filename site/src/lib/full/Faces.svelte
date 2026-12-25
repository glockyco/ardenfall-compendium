<script lang="ts">
  import Face from "./Face.svelte";
  import type { Face as Someone } from "./factions.server.ts";

  /** Several people who do the same, each with a small face before the name. */
  const { faces }: { faces: readonly Someone[] } = $props();
</script>

<ul>
  {#each faces as { name, href, picture } (href)}
    <li>
      <Face {picture} />
      <a {href}>{name}</a>
    </li>
  {/each}
</ul>

<style>
  ul {
    display: grid;
    grid-template-columns: repeat(auto-fill, minmax(min(13rem, 100%), 1fr));
    gap: 0.5rem var(--space-3);
  }
  li {
    position: relative;
    display: flex;
    align-items: center;
    gap: 0.75rem;
    line-height: 1.2;
  }
  a::after {
    content: "";
    position: absolute;
    inset: 0;
  }
  @media (max-width: 40rem) {
    ul {
      grid-template-columns: repeat(2, minmax(0, 1fr));
      column-gap: var(--space-2);
    }
    li {
      gap: 0.5rem;
    }
  }
</style>
