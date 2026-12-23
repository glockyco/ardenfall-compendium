<script lang="ts">
  import { height, width, type Area } from "#lib/map/area.ts";
  import type { Pin } from "#lib/map/pins.ts";
  import PinMark from "./PinMark.svelte";

  interface Props {
    image: string;
    imageArea: Area;
    pin: Pin;
  }
  const { image, imageArea, pin }: Props = $props();
</script>

<!-- A small still of the ground around one pin, for screens where the map isn't beside the text.
     The text says the same in words. -->
<div class="strip" aria-hidden="true">
  <div
    style:--x="{(-(pin.x - imageArea.west) / width(imageArea)) * 100}%"
    style:--y="{(-(imageArea.north - pin.y) / height(imageArea)) * 100}%"
    style:aspect-ratio="{width(imageArea)} / {height(imageArea)}"
  >
    <img src={image} alt="" loading="lazy" />
  </div>
  <span><PinMark label={pin.label} tone={pin.tone} /></span>
</div>

<style>
  .strip {
    position: relative;
    overflow: hidden;
    height: 9rem;
    border-radius: var(--radius);
    background: var(--ground-deep);
  }
  div > div {
    position: absolute;
    top: 50%;
    left: 50%;
    width: 1250px;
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
      0 0 0 4px #fff;
  }
</style>
