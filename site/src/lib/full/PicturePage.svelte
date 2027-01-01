<script lang="ts">
  import { onMount } from "svelte";
  import Head from "#lib/components/Head.svelte";
  import { titled } from "#lib/build.ts";
  import { galleryName, galleryPath } from "#lib/site.ts";
  import Cards from "./Cards.svelte";
  import Facts from "./Facts.svelte";
  import { choices } from "./gallery.ts";
  import type { PicturePageData } from "./gallery.server.ts";
  import { tieMap } from "./maptie.svelte.ts";
  import Page from "./Page.svelte";
  import Part from "./Part.svelte";
  import PlaceMap from "./PlaceMap.svelte";
  import Title from "./Title.svelte";

  const { data }: { data: PicturePageData } = $props();

  /** The choice from which the reader came. The arrows stay within it. */
  let show = $state("");
  let copied = $state<"yes" | "failed">();
  let isReady = $state(false);
  const choice = $derived(choices.find(({ id }) => id === show));
  const query = $derived(choice ? `?show=${choice.id}` : "");
  const order = $derived(data.order.filter(([, kind]) => !choice || kind === choice.id));
  const at = $derived(order.findIndex(([address]) => address === data.address));
  const neighbour = (step: number) => order[(at + step + order.length) % order.length]![0];
  const to = (step: number) => `${galleryPath}/${neighbour(step)}${query}`;

  onMount(() => {
    const asked = new URLSearchParams(location.search).get("show") ?? "";
    // Someone can write a choice into the address that this picture isn't part of.
    if (data.order.some(([address, kind]) => address === data.address && kind === asked)) show = asked; // prettier-ignore
    isReady = true;
  });
  /** Loads the pictures before and after this one while the reader looks at it. They come in the same sizes. */
  $effect(() => {
    if (!isReady) return;
    for (const step of [1, -1])
      new Image().srcset = data.picture.srcset.replaceAll(
        `/${data.address}/`,
        `/${neighbour(step)}/`,
      );
  });
  /** The next picture takes the place of this one, so that "back" leads to all of them. */
  const go = (step: number) => location.replace(to(step));

  function onkeydown(event: KeyboardEvent) {
    const { key, target, altKey, ctrlKey, metaKey, shiftKey } = event;
    if (altKey || ctrlKey || metaKey || shiftKey || event.defaultPrevented) return;
    // The map and the search have arrows of their own.
    if (target instanceof Element && target.closest(".live, input, dialog")) return;
    if (key === "ArrowLeft") go(-1);
    if (key === "ArrowRight") go(1);
  }
  /** Where a finger came down. Two of them enlarge the page. */
  let start: { x: number; y: number } | undefined;
  function ontouchstart({ touches }: TouchEvent) {
    start = touches.length === 1 ? { x: touches[0]!.clientX, y: touches[0]!.clientY } : undefined;
  }
  function ontouchend({ changedTouches }: TouchEvent) {
    const end = changedTouches[0];
    if (!start || !end || (visualViewport?.scale ?? 1) > 1) return;
    const [x, y] = [end.clientX - start.x, end.clientY - start.y];
    if (Math.abs(x) > 45 && Math.abs(x) > 2 * Math.abs(y)) go(x < 0 ? 1 : -1);
  }

  async function copy() {
    try {
      await navigator.clipboard.writeText(location.origin + location.pathname);
      copied = "yes";
    } catch {
      copied = "failed";
    }
  }
  const row = $derived(data.row ? [data.row] : []);
  tieMap({ rows: () => row });
</script>

<svelte:window {onkeydown} />
<Head
  title={titled(`${data.title}, a picture`)}
  description="{data.title}, a picture from Ardenfall to look at or to take as a wallpaper."
  path="{galleryPath}/{data.address}"
/>

{#snippet arrow(step: number, name: string, line: string)}
  <a
    class="arrow"
    href={to(step)}
    aria-label={name}
    onclick={(event) => {
      // With a key held, the browser opens it elsewhere.
      if (event.ctrlKey || event.metaKey || event.shiftKey) return;
      event.preventDefault();
      go(step);
    }}
  >
    <svg viewBox="0 0 24 24" aria-hidden="true"><path d={line} /></svg>
  </a>
{/snippet}

<div class="stage" {ontouchstart} {ontouchend} role="group" aria-label={galleryName}>
  {@render arrow(-1, "Previous picture", "M15 4 7 12l8 8")}
  <a class="whole" href={data.wallpapers.desktop}>
    <img
      src={data.picture.src}
      srcset={data.picture.srcset}
      sizes="100vw"
      width={data.picture.width}
      height={data.picture.height}
      alt="{data.title}, all of the picture"
      fetchpriority="high"
    />
  </a>
  {@render arrow(1, "Next picture", "m9 4 8 8-8 8")}
</div>

{#snippet above()}
  <Title name={data.title}>
    {#snippet kind()}
      <span>
        {at + 1} of {order.length} in
        <a href="{galleryPath}{query}">{choice?.title ?? galleryName}</a>
      </span>
    {/snippet}
  </Title>
{/snippet}
{#snippet map()}
  <PlaceMap
    rows={row}
    centre={undefined}
    name={data.title}
    names={data.names}
    whole="Show where it was taken"
    worldMap={null}
    legend={data.isOutside ? "The dotted shape shows where the camera looked." : undefined}
  />
{/snippet}
{#snippet close()}
  <Part title="Close by"><Cards items={data.close} isBeside /></Part>
{/snippet}
<Page
  {above}
  map={data.row ? map : undefined}
  label="Where it was taken"
  rest={data.close.length > 0 ? close : undefined}
>
  <Facts facts={data.facts} isWide />
  <div class="take">
    <a href={data.wallpapers.desktop} download="ardenfall-{data.address}.jpg">
      Save desktop wallpaper
    </a>
    {#if data.wallpapers.phone}
      <a href={data.wallpapers.phone} download="ardenfall-{data.address}-phone.jpg">
        Save phone wallpaper
      </a>
    {/if}
    <button type="button" class:for-scripts={!isReady} onclick={() => void copy()}>
      {copied === "yes" ? "Link copied" : copied ? "Your browser didn't copy it" : "Copy link"}
    </button>
  </div>
</Page>

<style>
  /* All of the picture, as large as the window lets it be with its name below. */
  .stage {
    display: grid;
    grid-template-columns: minmax(3.5rem, 1fr) auto minmax(3.5rem, 1fr);
    align-items: stretch;
    background: var(--ground-deep);
  }
  .whole {
    display: block;
    cursor: zoom-in;
  }
  img {
    display: block;
    width: auto;
    max-width: 100%;
    height: calc(100svh - var(--header) - 8.5rem);
    min-height: 16rem;
    aspect-ratio: 16 / 9;
    object-fit: contain;
  }
  .whole:focus-visible {
    outline-offset: -4px;
  }
  .arrow {
    display: grid;
    place-items: center;
    color: var(--ink);
  }
  .arrow:hover {
    color: var(--beam);
  }
  .arrow:focus-visible {
    outline-offset: -4px;
  }
  svg {
    width: 2.25rem;
    fill: none;
    stroke: currentColor;
    stroke-width: 2.5;
  }
  .take {
    display: flex;
    flex-wrap: wrap;
    gap: var(--space-1);
    margin-top: var(--space-4);
  }
  .take > :is(a, button) {
    display: flex;
    align-items: center;
    min-height: 2.75rem;
    padding: 0 var(--space-3);
    border: 0;
    background: var(--panel-raised);
    clip-path: var(--chipped);
    color: var(--ink);
    font: var(--font-name);
    text-decoration: none;
    cursor: pointer;
  }
  .take > :is(a, button):hover {
    color: var(--beam);
  }
  .take > :is(a, button):focus-visible {
    outline-offset: -4px;
  }
  @media (max-width: 62rem) {
    img {
      width: 100%;
      height: auto;
    }
  }
  /* A phone shows the picture from edge to edge, and the arrows below it. */
  @media (max-width: 40rem) {
    .stage {
      grid-template-columns: 1fr 1fr;
    }
    .whole {
      grid-area: 1 / 1 / 2 / 3;
    }
    img {
      min-height: 0;
    }
    .arrow {
      min-height: 3rem;
    }
  }
</style>
