<script lang="ts">
  import type { MenuEntry } from "../../menu.ts";
  import MedalCase from "../MedalCase.svelte";

  interface Props {
    entries: readonly MenuEntry[];
    here?: string | undefined;
    /** On a phone the names stand below one picture with the name of the group. */
    title?: string;
  }
  /** Plain names beside one large picture, which follows the pointer and the focus. */
  const { entries, here, title }: Props = $props();
  const first = $derived(entries.find(({ href }) => href === here) ?? entries[0]!);
  let pointed = $state<string>();
  const shown = $derived(entries.find(({ href }) => href === pointed) ?? first);
</script>

<div class="stage" class:small={title}>
  {#if !title}<div class="frame" aria-hidden="true">
      {#each entries as { href, art } (href)}
        <span class:on={href === shown.href}>
          {#if art.scene}<img
              src={art.scene.src}
              srcset={art.scene.srcset}
              sizes="70vw"
              alt=""
              loading="lazy"
              decoding="async"
            />
          {:else if art.cutout}<i></i><img
              class="figure"
              src={art.cutout.src}
              srcset={art.cutout.srcset}
              sizes="40rem"
              alt=""
              loading="lazy"
              decoding="async"
            />
          {:else if art.medals}<em><MedalCase icons={art.medals} /></em>{/if}
        </span>
      {/each}
    </div>{/if}
  {#if title}<h2>{title}</h2>{/if}
  <ul>
    {#each entries as { name, href, art } (href)}
      <li>
        <a
          {href}
          class:on={href === pointed || href === here}
          aria-current={href === here ? "page" : undefined}
          onpointermove={() => (pointed = href)}
          onfocus={() => (pointed = href)}
        >
          {#if title}{@const face = art.scene ?? art.cutout}<span class="thumb">
              {#if face}<img
                  src={face.src}
                  srcset={face.srcset}
                  sizes="6rem"
                  alt=""
                  loading="lazy"
                  decoding="async"
                />{:else if art.medals}<em><MedalCase icons={art.medals.slice(0, 1)} /></em>{/if}
            </span>{/if}{name}
        </a>
      </li>
    {/each}
  </ul>
</div>

<style>
  .stage {
    position: relative;
    display: grid;
    align-items: center;
    min-height: clamp(20rem, 30vw, 27rem);
    margin: calc(-1 * var(--space-4)) calc(-1 * var(--sides)) calc(-1 * var(--space-5));
    width: 100vw;
    padding: var(--space-4) var(--sides);
  }
  .frame {
    position: absolute;
    inset: 0 0 0 34%;
    overflow: hidden;
    mask: linear-gradient(90deg, transparent, var(--ground) 22%);
  }
  .frame span {
    position: absolute;
    inset: 0;
    opacity: 0;
    background: linear-gradient(160deg, var(--paint-violet), var(--paint-violet-deep));
    transition: opacity var(--calm);
  }
  .frame .on {
    opacity: 1;
  }
  img {
    position: absolute;
    inset: 0;
    width: 100%;
    height: 100%;
    object-fit: cover;
  }
  .frame i {
    position: absolute;
    left: 55%;
    bottom: -22%;
    height: 105%;
    aspect-ratio: 1;
    border-radius: 50%;
    background: linear-gradient(var(--paint-dusk), var(--paint-dusk-deep) 85%);
    translate: -50% 0;
  }
  .figure {
    inset: auto auto 0 55%;
    width: auto;
    height: 82%;
    max-width: none;
    translate: -50% 0;
  }
  em {
    position: absolute;
    inset: 0;
  }
  ul {
    position: relative;
    display: grid;
    justify-items: start;
    gap: var(--space-0);
  }
  a {
    display: block;
    padding: var(--space-2) var(--space-3) var(--space-2) 0;
    color: var(--ink-soft);
    font: var(--font-part);
    text-decoration: none;
  }
  a.on {
    color: var(--ink);
  }
  a:hover {
    color: var(--beam);
  }
  @media (prefers-reduced-motion: no-preference) {
    a {
      transition: translate var(--calm) var(--ease);
    }
    a.on {
      translate: var(--space-3) 0;
    }
  }
  /* On a phone each name has its own small picture, because nothing points at it. */
  .small {
    display: block;
    width: auto;
    min-height: 0;
    margin: var(--space-3) 0 0;
    padding: 0;
  }
  .small h2 {
    margin-bottom: var(--space-1);
    color: var(--paint-dawn);
    font: var(--font-tile);
  }
  .small ul {
    grid-template-columns: 1fr 1fr;
    justify-items: stretch;
    gap: var(--space-1) var(--space-2);
  }
  .small a {
    display: flex;
    align-items: center;
    gap: var(--space-2);
    min-height: 3.5rem;
    padding: 0;
    color: var(--ink);
    font: var(--font-tile);
  }
  .thumb {
    position: relative;
    flex: none;
    width: 3.25rem;
    height: 3.25rem;
    overflow: hidden;
    border-radius: 50%;
    background: linear-gradient(var(--paint-dusk), var(--paint-dusk-deep) 85%);
  }
</style>
