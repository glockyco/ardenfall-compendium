<script lang="ts">
  import { afterNavigate } from "$app/navigation";
  import { onMount, tick } from "svelte";
  import { SvelteSet } from "svelte/reactivity";
  import Head from "#lib/components/Head.svelte";
  import Medallion from "#lib/components/Medallion.svelte";
  import { game, titled } from "#lib/build.ts";
  import type { Awards } from "./achievements.server.ts";
  import AwardRow from "./AwardRow.svelte";
  import { inOne } from "./links.ts";
  import Page from "./Page.svelte";
  import Part from "./Part.svelte";
  import Pieces from "./Pieces.svelte";
  import Title from "./Title.svelte";

  /**
   * All achievements of the full game. Those for the endings of a quest stay closed until a reader asks for them.
   */
  const { data }: { data: Awards } = $props();
  const quests = $derived(data.groups.flatMap((group) => group.quests));

  /** The addresses of the quests whose achievements the reader wants to see. */
  const asked = new SvelteSet<string>();
  const isTold = (quest: string) => asked.has(quest);
  let ready = $state(false);
  onMount(() => (ready = true));

  /** Opens what an address leads to. */
  async function follow(id: string) {
    const quest = quests.find(({ awards }) => awards.some(({ address }) => address === id));
    if (!quest || isTold(quest.address)) return;
    asked.add(quest.address);
    await tick();
    document.getElementById(id)?.scrollIntoView();
  }
  afterNavigate(({ to }) => void follow(to?.url.hash.slice(1) ?? ""));
</script>

<svelte:window onhashchange={() => follow(location.hash.slice(1))} />
<Head
  title={titled("Achievements")}
  description="All {data.count} achievements in {game} and how to get them."
  path={data.listPath}
/>

{#snippet above()}<Title name="Achievements" />{/snippet}
<Page
  {above}
  parts={data.groups.map(({ id, heading }) => ({ id, title: heading }))}
  isHeld
  hasJumps={false}
>
  {#each data.groups as { id, heading, texts, awards, quests } (id)}
    <Part {id} title={heading}>
      {#if texts.length > 0}<p class="opening"><Pieces pieces={inOne(texts)} /></p>{/if}
      {#if awards.length > 0}
        <ul class={id === "levels" ? "levels" : "deeds"}>
          {#each awards as award (award.address)}<AwardRow
              {award}
              tone={id === "levels" ? "blossom" : undefined}
            />{/each}
        </ul>
      {/if}
      {#if quests.length > 0}
        <ul class="quests">
          {#each quests as { address, name: quest, href, scene, giver, awards } (address)}
            {@const isOpen = isTold(address)}
            <li id={address} class:wide={awards.length > 1} class:untold={!isOpen}>
              <header>
                <!-- The ground of the name. -->
                <span class="art">
                  {#if scene}
                    <img
                      src={scene.src}
                      srcset={scene.srcset}
                      sizes="(max-width: 62rem) 100vw, {awards.length > 1 ? 90 : 28}rem"
                      alt=""
                      loading="lazy"
                      decoding="async"
                      style:object-position="50% {50 + 60 * (scene.sky ?? 0)}%"
                    />
                  {/if}
                  {#if giver}
                    <img
                      class="giver"
                      src={giver.src}
                      srcset={giver.srcset}
                      sizes="12rem"
                      alt=""
                      loading="lazy"
                      decoding="async"
                    />
                  {/if}
                </span>
                <h3><a {href}>{quest}</a></h3>
              </header>
              {#if !isOpen}
                <div class="closed" class:for-scripts={!ready}>
                  <span class="rings">
                    {#each awards as { address: ring } (ring)}<Medallion
                        tone="step"
                        isPlain
                      />{/each}
                  </span>
                  <button
                    type="button"
                    class="button quiet opens"
                    aria-label="Show {awards.length === 1
                      ? 'the achievement'
                      : `${awards.length} achievements`} for {quest}"
                    onclick={() => asked.add(address)}
                  >
                    Show {awards.length === 1 ? "the achievement" : `${awards.length} achievements`}
                  </button>
                </div>
              {/if}
              <ul class="secret">
                {#each awards as award (award.address)}<AwardRow {award} level="h4" />{/each}
              </ul>
            </li>
          {/each}
        </ul>
      {/if}
    </Part>
  {/each}
</Page>

<style>
  .opening {
    max-width: var(--reading);
    margin-bottom: var(--space-4);
  }
  ul {
    --medallion: 5rem;
    display: grid;
    gap: var(--space-4) var(--space-5);
  }
  .deeds {
    grid-template-columns: repeat(2, minmax(0, 1fr));
  }

  /* One way from the first level to the last. */
  .levels {
    --medallion: 8rem;
    grid-template-columns: repeat(4, minmax(0, 1fr));
    gap: 0;
  }
  .levels > :global(li) {
    grid-template-columns: minmax(0, 1fr);
    justify-items: center;
    gap: var(--space-2);
    text-align: center;
  }
  .levels > :global(li + li)::after {
    content: "";
    position: absolute;
    top: calc(var(--medallion) / 2 - 2px);
    right: calc(50% + var(--medallion) / 2 + 0.25rem);
    width: calc(100% - var(--medallion) - 0.5rem);
    height: 4px;
    background: var(--tone-blossom);
    clip-path: polygon(0 40%, 30% 0, 100% 25%, 97% 80%, 60% 100%, 2% 75%);
  }

  .quests {
    display: grid;
    grid-template-columns: repeat(3, minmax(0, 1fr));
    gap: var(--space-5);
  }
  .wide {
    grid-column: 1 / -1;
  }
  .wide .secret {
    grid-template-columns: repeat(3, minmax(0, 1fr));
  }
  header {
    position: relative;
    display: flex;
    align-items: end;
    min-height: 9rem;
    margin-bottom: var(--space-3);
    padding: var(--space-3);
    overflow: hidden;
    clip-path: var(--chipped);
    background: var(--panel);
  }
  .wide > header {
    min-height: 12rem;
  }
  .art,
  .art img {
    position: absolute;
    inset: 0;
  }
  .art img {
    width: 100%;
    height: 100%;
    object-fit: cover;
  }
  .art .giver {
    inset: 0.75rem calc(-1 * var(--space-2)) auto auto;
    width: auto;
    height: 12rem;
    object-fit: contain;
    filter: drop-shadow(0 0.4rem 0.7rem color-mix(in srgb, var(--ground-deep) 55%, transparent));
  }
  /* The picture has its tower at the edge, which stays free. */
  .wide .art .giver {
    right: 30%;
    height: 16rem;
  }
  header::before {
    content: "";
    position: absolute;
    inset: 35% 0 0;
    z-index: 1;
    background: linear-gradient(
      to top,
      color-mix(in srgb, var(--ground-deep) 90%, transparent) 15%,
      transparent
    );
  }
  h3 {
    position: relative;
    z-index: 2;
  }
  h3 a {
    color: var(--ink);
    text-decoration: none;
  }
  h3 a::after {
    content: "";
    position: absolute;
    inset: -12rem -100vw -1rem;
  }
  header:hover h3 a {
    color: var(--beam);
  }
  .closed {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    gap: var(--space-2) var(--space-3);
  }
  .rings {
    --medallion: 3.5rem;
    display: flex;
    gap: var(--space-1);
  }
  /* The endings are on the page but not in sight. Without scripts nothing could show them, so they are in sight there. */
  @media (scripting: enabled) {
    :global(html:not(.scriptless)) .untold .secret {
      display: none;
    }
  }

  @media (max-width: 62rem) {
    .deeds,
    .quests,
    .wide .secret {
      grid-template-columns: minmax(0, 1fr);
    }
    .wide > header {
      min-height: 9rem;
    }
  }
  @media (max-width: 40rem) {
    ul,
    .levels {
      --medallion: 3.75rem;
    }
    .rings {
      --medallion: 2.75rem;
      gap: var(--space-0);
    }
    .closed {
      column-gap: var(--space-2);
    }
    /* On a phone the way leads down. */
    .levels {
      grid-template-columns: minmax(0, 1fr);
      gap: var(--space-3);
    }
    .levels > :global(li) {
      grid-template-columns: auto minmax(0, 1fr);
      gap: var(--space-3);
      justify-items: start;
      text-align: left;
    }
    .levels > :global(li + li)::after {
      inset: calc(var(--medallion) / 2 - 50% - var(--space-3)) auto calc(50% + var(--medallion) / 2)
        calc(var(--medallion) / 2 - 2px);
      width: 4px;
      height: auto;
      clip-path: none;
    }
  }
</style>
