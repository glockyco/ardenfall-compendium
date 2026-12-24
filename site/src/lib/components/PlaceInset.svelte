<script lang="ts">
  import { height, width, type Area } from "#lib/map/area.ts";
  import type { Pin } from "#lib/map/pins.ts";
  import PinMark from "./PinMark.svelte";

  interface Props {
    image: { src: string; srcset: string };
    imageArea: Area;
    pin: Pin;
  }
  const { image, imageArea, pin }: Props = $props();
</script>

<!-- The ground around one pin in the corner of its picture, for screens where the map isn't beside
     the text. The text says the same in words. -->
<div class="inset" aria-hidden="true">
  <div
    style:--x="{(-(pin.x - imageArea.west) / width(imageArea)) * 100}%"
    style:--y="{(-(imageArea.north - pin.y) / height(imageArea)) * 100}%"
    style:aspect-ratio="{width(imageArea)} / {height(imageArea)}"
  >
    <img src={image.src} srcset={image.srcset} sizes="780px" alt="" loading="lazy" />
  </div>
  <span><PinMark label={pin.label} tone={pin.tone} /></span>
</div>

<style>
  .inset {
    position: absolute;
    right: 0.75rem;
    bottom: 0.75rem;
    overflow: hidden;
    width: 7.25rem;
    height: 7.25rem;
    border: 3px solid var(--ink);
    border-radius: 50%;
    background: var(--ground-deep);
  }
  div > div {
    position: absolute;
    top: 50%;
    left: 50%;
    width: 780px;
    transform: translate(var(--x), var(--y));
  }
  img {
    width: 100%;
    height: 100%;
    max-width: none;
  }
  span {
    position: absolute;
    top: 50%;
    left: 50%;
    transform: translate(-50%, -50%);
    border-radius: 50%;
    box-shadow:
      0 0 0 2px var(--ground-deep),
      0 0 0 4px var(--ink);
  }
</style>
