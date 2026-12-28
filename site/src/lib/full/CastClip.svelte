<script lang="ts">
  import { onMount } from "svelte";
  import type { Clip } from "./photos.ts";

  interface Props {
    clip: Clip;
    /** The name of the spell. */
    name: string;
  }
  /** Plays once over the picture after a press, then gives the picture back. Nothing of it loads before. */
  const { clip, name }: Props = $props();

  let isReady = $state(false);
  let isLost = $state(false);
  /** The address of the loaded clip while it plays. */
  let playing = $state<string>();
  let isLoading = $state(false);
  const word = $derived(playing ? "Stop clip" : isLost ? "Try clip again" : "Play clip");
  let loaded: string | undefined;
  let canStart = true;

  onMount(() => {
    isReady = true;
    return () => {
      canStart = false;
      if (loaded) URL.revokeObjectURL(loaded);
    };
  });

  /** Loads the whole clip first. Safari plays an address only from a server that sends parts of a file. */
  async function load() {
    const plays = document.createElement("video").canPlayType('video/webm; codecs="av01.0.08M.10"');
    const answer = await fetch(plays === "probably" ? clip.webm : clip.mp4);
    if (!answer.ok) throw new Error(`the clip answered ${answer.status}`);
    return URL.createObjectURL(await answer.blob());
  }
  async function press() {
    if (playing) return void (playing = undefined);
    isLoading = true;
    try {
      loaded ??= await load();
      if (canStart) playing = loaded;
      isLost = false;
    } catch {
      isLost = true;
    }
    isLoading = false;
  }
</script>

{#snippet mark()}
  <svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true">
    <path d={playing ? "M5 5h14v14H5z" : "M6 3l15 9-15 9z"} fill="currentColor" />
  </svg>
{/snippet}

{#if playing}
  <!-- It has no sound. -->
  <video
    src={playing}
    autoplay
    muted
    playsinline
    aria-hidden="true"
    onended={() => (playing = undefined)}
    onerror={() => ((playing = undefined), (isLost = true))}
  ></video>
{/if}
<div class="play">
  {#if isReady}
    <button
      class="button quiet"
      type="button"
      aria-label="{word} of {name}"
      aria-busy={isLoading}
      onclick={press}
    >
      {@render mark()}
      <span>{word}</span>
    </button>
  {:else}
    <a class="button quiet" href={clip.mp4} aria-label="{word} of {name}">
      {@render mark()}
      <span>{word}</span>
    </a>
  {/if}
</div>

<style>
  .play {
    position: absolute;
    right: var(--space-3);
    bottom: calc(var(--brush) + var(--space-1));
    z-index: 1;
  }
  .button {
    min-height: 2.75rem;
    padding: var(--space-1) var(--space-3) var(--space-2);
    border: 0;
    background: none;
    font: inherit;
    font-weight: 800;
    cursor: pointer;
  }
  /* On a phone the word would cover whoever casts the spell. `aria-label` still says it. */
  @media (max-width: 40rem) {
    .button {
      min-width: 2.75rem;
      padding-inline: var(--space-2);
    }
    span {
      display: none;
    }
  }
</style>
