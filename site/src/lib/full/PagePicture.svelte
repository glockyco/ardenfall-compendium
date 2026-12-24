<script lang="ts">
  import type { Photo } from "./photos.ts";

  interface Props {
    /** How a thing looks in the game. */
    picture?: Photo | undefined;
    /** The game's drawing, for something without a picture. */
    icon?: string | undefined;
    alt?: string;
  }
  const { picture, icon, alt = "" }: Props = $props();
</script>

{#if picture ?? icon}
  <div class="page-picture" class:drawn={!picture}>
    {#if picture}
      <img
        src={picture.src}
        srcset={picture.srcset}
        sizes="(max-width: 62rem) 13rem, 17rem"
        width={picture.width}
        height={picture.height}
        {alt}
        fetchpriority="high"
      />
    {:else}<img class="icon" src={icon} width="192" height="192" {alt} />{/if}
  </div>
{/if}

<style>
  /* The thing stands before a sun as on its card, only larger. */
  .page-picture {
    position: relative;
    display: grid;
    place-items: center;
    width: 100%;
    height: 17rem;
  }
  .page-picture::before {
    content: "";
    position: absolute;
    top: 1.5rem;
    width: 14.5rem;
    aspect-ratio: 1;
    border-radius: 50%;
    background: linear-gradient(
      color-mix(in srgb, var(--sun-thing) 86%, #ffb07a),
      var(--sun-thing) 45%,
      color-mix(in srgb, var(--sun-thing) 62%, var(--ground))
    );
  }
  .drawn::before {
    background: var(--line-control);
    mask: url("../assets/brush-ring.svg") 50% 50% / 100% no-repeat;
  }
  img {
    position: relative;
    width: 100%;
    max-width: 19rem;
    height: 17rem;
    object-fit: contain;
    filter: drop-shadow(0 0.75rem 1rem rgb(24 7 10 / 55%));
  }
  .icon {
    width: 7.5rem;
    height: 7.5rem;
    filter: none;
    translate: 0 0.25rem;
  }
  @media (max-width: 62rem) {
    .page-picture {
      height: 13rem;
      margin-top: var(--space-3);
    }
    .page-picture::before {
      top: 1rem;
      width: 11.5rem;
    }
    img {
      height: 13rem;
    }
    .icon {
      width: 6rem;
      height: 6rem;
    }
  }
</style>
