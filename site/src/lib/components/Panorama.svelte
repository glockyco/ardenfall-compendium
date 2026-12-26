<script lang="ts">
  import { pins } from "#lib/guide/content.ts";
  import { inPanorama, panorama, stations } from "#lib/map/panorama.ts";
  import { picture } from "#lib/pictures.ts";
  import PinMark from "./PinMark.svelte";

  interface Props {
    /** The page that explains the places. */
    page: string;
    /** Whether that page has a part for each place. */
    hasParts: boolean;
  }
  const { page, hasParts }: Props = $props();
  const hrefOf = (section: string) => (hasParts ? `${page}#${section}` : page);

  const places = stations.map(({ pin: id, up, side }) => {
    const pin = pins.find((candidate) => candidate.id === id);
    if (!pin) throw new Error(`the guide has no pin "${id}"`);
    return { ...pin, side, at: inPanorama({ x: pin.x, y: pin.y, up }) };
  });
</script>

<!-- The quest area from the south. On a narrow screen the picture shows only its middle, and the
     names stand in a list below. -->
<div class="window">
  <div class="picture" style:aspect-ratio="{panorama.width} / {panorama.height}">
    <img
      {...picture("panorama")}
      sizes="(max-width: 40rem) 125vw, (max-width: 60rem) 150vw, 100vw"
      width={panorama.width}
      height={panorama.height}
      alt="Bisawa on its beach from above, with the coral forest of Sinang Hollow behind it, floating islands over the water and the red fin of the Giant Creature in the pass at the right"
      loading="lazy"
      decoding="async"
    />
    {#each places as place (place.id)}
      <a
        class={place.side}
        href={hrefOf(place.section)}
        style:left="{place.at.left}%"
        style:top="{place.at.top}%"
      >
        <PinMark label={place.label} tone={place.tone} /><span>{place.name}</span>
      </a>
    {/each}
  </div>
</div>
<ul>
  {#each places as place (place.id)}
    <li>
      <a href={hrefOf(place.section)}>
        <PinMark label={place.label} tone={place.tone} />{place.name}
      </a>
    </li>
  {/each}
</ul>

<style>
  .window {
    position: relative;
    overflow: hidden;
  }
  /* The ground closes the picture with a brush stroke above and below. */
  .window::before,
  .window::after {
    content: "";
    position: absolute;
    inset: -1px 0 auto;
    z-index: 2;
    height: var(--brush);
    background: var(--ground);
    mask: url("../assets/brush-edge.svg") 30% 100% / auto 100% repeat-x;
    scale: 1 -1;
    pointer-events: none;
  }
  .window::after {
    inset: auto 0 -1px;
    scale: none;
  }
  .picture {
    position: relative;
  }
  img {
    width: 100%;
    height: 100%;
  }
  .picture a {
    position: absolute;
    translate: -50% -50%;
    border-radius: 50%;
    box-shadow:
      0 0 0 3px var(--ground-deep),
      0 0 0 5px var(--ink);
    color: var(--ink);
    text-decoration: none;
    transition: box-shadow var(--quick);
  }
  .picture a:hover {
    z-index: 1;
    box-shadow:
      0 0 0 3px var(--ground-deep),
      0 0 0 6px var(--beam);
  }
  .picture a:focus-visible {
    outline-offset: 8px;
    border-radius: 50%;
  }
  span {
    --away: calc(100% + 10px);
    position: absolute;
    top: 50%;
    padding: 0.1rem 0.5rem 0.2rem;
    background: rgb(24 7 10 / 86%);
    clip-path: polygon(0 2px, 100% 0, calc(100% - 2px) 100%, 2px calc(100% - 1px));
    font-weight: 800;
    line-height: 1.2;
    white-space: nowrap;
    translate: 0 -50%;
    transition:
      background var(--quick),
      color var(--quick);
  }
  .picture a:hover span {
    background: var(--beam);
    color: var(--ink-dark);
  }
  .right span {
    left: var(--away);
  }
  .left span {
    right: var(--away);
  }
  .above span,
  .below span {
    top: auto;
    bottom: var(--away);
    left: 50%;
    translate: -50% 0;
  }
  .below span {
    top: var(--away);
    bottom: auto;
  }
  ul {
    display: none;
  }
  @media (max-width: 60rem) {
    .picture {
      left: -33%;
      width: 150%;
    }
    li {
      padding-block: 0.15rem;
    }
    span {
      clip-path: inset(50%);
      width: 1px;
      height: 1px;
      padding: 0;
      overflow: hidden;
    }
    ul {
      display: grid;
      grid-template-columns: repeat(auto-fill, minmax(10rem, 1fr));
      gap: 0 1rem;
      padding: var(--space-2) var(--sides) 0;
    }
    li a {
      display: flex;
      align-items: center;
      gap: 0.6rem;
      min-height: 2.75rem;
      color: var(--ink);
      line-height: 1.15;
      text-decoration: none;
    }
  }
  /* The trapdoor and the creature are close together. Smaller marks in a larger picture keep apart. */
  @media (max-width: 40rem) {
    .picture {
      --pin-size: 1.25rem;
      left: -53%;
      width: 185%;
    }
    .picture a {
      box-shadow: 0 0 0 2px var(--ground-deep);
    }
  }
</style>
