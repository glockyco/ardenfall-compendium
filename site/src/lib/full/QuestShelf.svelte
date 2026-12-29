<script lang="ts">
  import { useDone } from "./done.svelte.ts";
  import type { QuestRegion } from "./questlist.server.ts";
  import QuestRow from "./QuestRow.svelte";

  interface Props {
    region: QuestRegion;
    chosen?: string | undefined;
    onShow?: ((id: string) => void) | undefined;
    /** Whether the reader wants to see only what is left. */
    isShort?: boolean;
  }
  /** The quests of a region below a picture of it. */
  const { region, chosen, onShow, isShort = false }: Props = $props();
  const { id, name, href, picture, quests } = $derived(region);
  const done = useDone();
  const count = $derived(quests.filter((quest) => done.has(quest.id)).length);
  const shown = $derived(isShort ? quests.filter((quest) => !done.has(quest.id)) : quests);
</script>

<section aria-labelledby={id}>
  <header>
    {#if picture}
      <img
        src={picture.src}
        srcset={picture.srcset}
        sizes="(max-width: 62rem) 100vw, 52rem"
        alt=""
        loading="lazy"
        decoding="async"
        style:object-position="50% {50 + 60 * (picture.sky ?? 0)}%"
      />
    {/if}
    <h2 {id}><a {href}>{name}</a></h2>
    <p>
      {count > 0
        ? `${count} of ${quests.length} done`
        : quests.length === 1
          ? "1 quest"
          : `${quests.length} quests`}
    </p>
  </header>
  <ul>
    {#each shown as quest (quest.id)}
      <QuestRow
        {quest}
        isChosen={quest.id === chosen}
        onShow={onShow && (() => onShow(quest.id))}
      />
    {/each}
  </ul>
</section>

<style>
  section + :global(section) {
    margin-top: var(--space-5);
  }
  header {
    position: relative;
    display: flex;
    align-items: end;
    justify-content: space-between;
    gap: var(--space-3);
    min-height: 9rem;
    padding: var(--space-3);
    overflow: hidden;
    clip-path: var(--chipped);
    background: var(--panel);
  }
  img {
    position: absolute;
    inset: 0;
    width: 100%;
    height: 100%;
    object-fit: cover;
  }
  header::before {
    content: "";
    position: absolute;
    inset: 25% 0 0;
    z-index: 1;
    background: linear-gradient(to top, rgb(24 7 10 / 90%) 15%, rgb(24 7 10 / 0%));
  }
  h2,
  p {
    position: relative;
    z-index: 2;
  }
  h2 {
    font: 700 var(--title-part) / 1 var(--display);
  }
  h2 a {
    color: var(--ink);
    text-decoration: none;
  }
  h2 a::after {
    content: "";
    position: absolute;
    inset: -10rem -100vw -1rem;
  }
  header:hover h2 a {
    color: var(--beam);
  }
  p {
    flex: none;
    font-size: var(--text-small);
  }
</style>
