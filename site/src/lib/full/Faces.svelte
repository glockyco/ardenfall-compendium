<script lang="ts">
  import type { Face } from "./factions.server.ts";
  import KindIcon from "./KindIcon.svelte";

  /** Several people who do the same, each with a small face before the name. */
  const { faces }: { faces: readonly Face[] } = $props();
</script>

<ul>
  {#each faces as { name, href, picture } (href)}
    <li>
      <span class="face">
        {#if picture}
          <img src={picture.src} srcset={picture.srcset} sizes="3.25rem" alt="" loading="lazy" />
        {:else}<KindIcon id="people" />{/if}
      </span>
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
  .face {
    flex: none;
    display: grid;
    place-items: center;
    width: 3.25rem;
    height: 3.25rem;
    overflow: hidden;
    border-radius: 50%;
    background: var(--sun-person);
  }
  img {
    width: 100%;
    height: 100%;
    object-fit: contain;
    object-position: 50% 100%;
    /* So small, only the head tells who it is. */
    scale: 1.45;
    transform-origin: 50% 8%;
  }
  @media (max-width: 40rem) {
    ul {
      grid-template-columns: repeat(2, minmax(0, 1fr));
      column-gap: var(--space-2);
    }
    li {
      gap: 0.5rem;
    }
    .face {
      width: 2.75rem;
      height: 2.75rem;
    }
  }
</style>
