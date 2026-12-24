<script lang="ts">
  interface Props {
    /** Where the lamp stands in the picture, in percent of its width and height. */
    x: number;
    y: number;
    /** The two directions between which the light turns, in degrees clockwise from the right. */
    from: number;
    to: number;
  }
  const { x, y, from, to }: Props = $props();
</script>

<!-- The light of a lighthouse. It belongs inside a picture that has the size of its parent. -->
<span
  style:left="{x}%"
  style:top="{y}%"
  style:--from="{from}deg"
  style:--to="{to}deg"
  style:--rest="{from + (to - from) * 0.45}deg"
  aria-hidden="true"
>
  <i></i>
</span>

<style>
  span {
    position: absolute;
    width: 200%;
    aspect-ratio: 1;
    transform: translate(-50%, -50%);
    pointer-events: none;
  }
  i {
    display: block;
    width: 100%;
    height: 100%;
    background: conic-gradient(
      from 83deg,
      #8fdd3a00 0,
      #97e23c 0.8deg,
      #b9f04a 3deg,
      #f4ffb4 5.5deg,
      #e6fd86 7.5deg,
      #b4ee48 10.5deg,
      #8fdd3a 13.2deg,
      #8fdd3a00 14deg
    );
    mask: radial-gradient(closest-side, #0000 1.5%, #000 2.2%, #000 84%, #0000 99%);
    rotate: var(--rest);
  }
  @media (prefers-reduced-motion: no-preference) {
    i {
      animation: turn 17s ease-in-out infinite alternate;
      /* It starts where it rests without motion. */
      animation-delay: -8s;
      will-change: rotate;
    }
  }
  @keyframes turn {
    from {
      rotate: var(--from);
      scale: 1 0.8;
    }
    to {
      rotate: var(--to);
      scale: 1 1.25;
    }
  }
</style>
