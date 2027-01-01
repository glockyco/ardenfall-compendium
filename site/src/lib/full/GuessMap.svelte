<script lang="ts">
  import type { Point } from "#lib/map/camera.ts";
  import type { GuessMap, Truth } from "#lib/map/guess.ts";
  import type { GroundName } from "#lib/map/place.ts";
  import MapFrame, { type Ground } from "./MapFrame.svelte";
  import { kinds } from "./marks.ts";
  import type { Photo } from "./photos.ts";

  interface Props {
    names: readonly GroundName[];
    /** The picture whose place the player looks for. */
    picture: Photo;
    /** What the player has marked already, and the true place once they have guessed. */
    told: { mark: Point | undefined; truth: Truth | undefined };
    onMark: (spot: Point) => void;
  }
  /** The map on which a player marks where a picture was taken. */
  const { names, picture, told, onMark }: Props = $props();
  let map = $state.raw<GuessMap>();
  let small = $state<HTMLElement>()!;
  let isTravelling = $state(false);

  async function mount(ground: Ground) {
    const { mountGuess } = await import("#lib/map/guess.ts");
    const { id, title, tone, drawing } = kinds.find(({ id }) => id === "places")!;
    const colour = getComputedStyle(ground.container).getPropertyValue(tone).trim();
    const made = await mountGuess({
      ...ground,
      names,
      look: { id, title, drawing, colour },
      picture: small,
      onMark,
    });
    // A player who comes back to a round finds the map as they left it.
    if (told.mark) made.mark(told.mark);
    if (told.mark && told.truth) void made.travel(told.truth, () => {}, true);
    return made;
  }
  export const clear = () => map?.clear();
  export const mark = (spot: Point) => map?.mark(spot);
  export async function travel(to: Truth, onStep: (share: number) => void): Promise<void> {
    if (!map) return onStep(1);
    isTravelling = true;
    await map.travel(to, onStep);
    isTravelling = false;
  }
</script>

<div class="guess">
  <MapFrame {mount} bind:map whole="Show the whole map" keys="Enter marks its middle.">
    <div class="small" class:shown={isTravelling} bind:this={small} aria-hidden="true">
      <img src={picture.srcset.split(" ")[0]} srcset={picture.srcset} sizes="9rem" alt="" />
    </div>
    {#snippet links()}{/snippet}
  </MapFrame>
</div>

<style>
  .guess {
    height: 100%;
  }
  /* The world glows on the ground of the page, as on the large map. */
  .guess :global(.frame) {
    background: none;
  }
  .guess :global(.live) {
    cursor: crosshair;
  }
  .guess :global(figcaption) {
    display: none;
  }
  .guess :global(.map-name) {
    position: absolute;
    top: 0;
    left: 0;
    color: var(--ink-soft);
    font: var(--font-map);
    white-space: nowrap;
    paint-order: stroke fill;
    -webkit-text-stroke: 4px var(--ground-deep);
    pointer-events: none;
  }
  .guess :global(.map-name.own) {
    width: max-content;
    max-width: 13rem;
    white-space: normal;
    text-align: center;
    text-wrap: balance;
    color: var(--ink);
    font: var(--font-tile);
  }
  .small {
    position: absolute;
    top: 0;
    left: 0;
    z-index: 1;
    width: 9rem;
    opacity: 0;
    pointer-events: none;
    transition: opacity var(--calm) var(--ease);
  }
  .shown {
    opacity: 1;
  }
  .small img {
    aspect-ratio: 16 / 9;
    object-fit: cover;
    clip-path: var(--chipped);
  }
  @media (prefers-reduced-motion: no-preference) {
    .small img {
      scale: 0.3;
      transition: scale var(--calm) var(--ease);
    }
    .shown img {
      scale: 1;
    }
  }
</style>
