<script lang="ts">
  import Medallion from "../components/Medallion.svelte";
  import type { Medal } from "./medal.ts";

  interface Props {
    medals: readonly Medal[];
    /** Without what to do, for a row at the end of another page. */
    isSmall?: boolean;
    /** The address of the one whose page this is. */
    current?: string | undefined;
  }
  /** Achievements with their icons. Each leads to where it is explained. */
  const { medals, isSmall = false, current }: Props = $props();
</script>

<ul class:small={isSmall}>
  {#each medals as { address, name, line, href, icon, tone } (address)}
    <li id={isSmall ? undefined : address}>
      <a {href} aria-current={address === current ? "page" : undefined}>
        <Medallion {icon} tone={tone ?? "step"} isPlain={!tone} />
        <strong class="name">{name}</strong>
        {#if !isSmall}<span class="line">{line}</span>{/if}
      </a>
    </li>
  {/each}
</ul>

<style>
  ul {
    --medallion: 8.25rem;
    display: grid;
    grid-template-columns: repeat(6, minmax(0, 1fr));
    gap: var(--space-4) var(--space-5);
  }
  a {
    display: flex;
    flex-direction: column;
    align-items: center;
    height: 100%;
    color: var(--ink);
    text-align: center;
    text-decoration: none;
  }
  .name {
    margin-top: var(--space-2);
    font: 700 var(--title-4) / 1.1 var(--display);
    text-wrap: balance;
    transition: color var(--quick);
  }
  a:hover .name {
    color: var(--beam);
  }
  .line {
    margin-top: 0.2rem;
    color: var(--ink-soft);
    font-size: var(--text-small);
    line-height: 1.3;
    text-wrap: balance;
  }
  .small {
    --medallion: 4.5rem;
    /* Twelve of them fill whole lines. */
    grid-template-columns: repeat(var(--in-line, 12), minmax(0, 1fr));
    gap: var(--space-3) var(--space-2);
  }
  .small .name {
    margin-top: var(--space-0);
    font-size: 1.1875rem;
  }
  a[aria-current] {
    color: var(--beam);
  }
  @media (max-width: 62rem) {
    ul:not(.small) {
      --medallion: 7rem;
      grid-template-columns: repeat(4, minmax(0, 1fr));
      gap: var(--space-4) var(--space-3);
    }
  }
  @media (max-width: 75rem) {
    .small {
      grid-template-columns: repeat(var(--in-line, 6), minmax(0, 1fr));
    }
  }
  /* On a phone the names stand beside the icons, where a long list is easier to scan. */
  @media (max-width: 40rem) {
    ul:not(.small) {
      --medallion: 4.25rem;
      grid-template-columns: minmax(0, 1fr);
      gap: var(--space-2);
    }
    ul:not(.small) a {
      display: grid;
      grid-template: "icon ." 1fr "icon name" auto "icon line" auto "icon ." 1fr / auto minmax(
          0,
          1fr
        );
      column-gap: var(--space-3);
      text-align: left;
    }
    ul:not(.small) a > :global(:first-child) {
      grid-area: icon;
    }
    ul:not(.small) .name {
      grid-area: name;
      margin: 0;
    }
    ul:not(.small) .line {
      grid-area: line;
      margin: 0;
    }
    .small {
      grid-template-columns: repeat(3, minmax(0, 1fr));
    }
  }
</style>
