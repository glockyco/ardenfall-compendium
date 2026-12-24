<script lang="ts">
  import { picture } from "#lib/pictures.ts";

  interface Props {
    /** The heading that names the quest. */
    level: "h1" | "h2";
    /** The id of the heading. */
    id?: string;
    /** At the top of a page: lower on a wide screen, with the name on both sides of the creature. */
    opening?: boolean;
  }
  const { level, id, opening = false }: Props = $props();
  const creature = picture("creature");
  // Bubbles rise everywhere on the Suromi Coast: place, size, seconds and head start.
  const bubbles = [
    [-1.9, 0.08, 13, -4],
    [-1.3, 0.15, 17, -11],
    [-0.6, 0.06, 11, -7],
    [0.7, 0.1, 15, -2],
    [1.3, 0.07, 12, -9],
    [1.8, 0.18, 19, -14],
    [2.3, 0.09, 14, -5],
  ] as const;
</script>

<!-- The name of the quest, taken at its word: the creature is stuck between its two halves. A low sun stands
     behind it. Every size follows the size of the type. -->
<div class="poster" class:opening>
  <div class="scene">
    <span class="sun"></span>
    <div class="bubbles" aria-hidden="true">
      {#each bubbles as [x, size, seconds, delay] (x)}
        <i
          style:--x={x}
          style:--size={size}
          style:animation-duration="{seconds}s"
          style:animation-delay="{delay}s"
        ></i>
      {/each}
    </div>
    <svg class="left" viewBox="0 0 300 420" aria-hidden="true">
      <path fill="#691c1b" d="M-3000 40 0 60l58-38 70 24 62 84 34 120-24 190H-3000z" />
      <path fill="#541414" d="m58 22 70 24-18 118-68 40L0 150V60z" />
      <path fill="#41100f" d="m110 164 80-34 34 120-24 190H88l-30-120z" />
      <path fill="#340c0d" d="m0 150 42 54 16 96 30 140H-3000V110z" />
    </svg>
    <img
      src={creature.src}
      srcset={creature.srcset}
      sizes={opening ? "(max-width: 60rem) 64vw, 40rem" : "(max-width: 60rem) 64vw, 58rem"}
      width="2650"
      height="1600"
      alt="The Giant Creature, a horned fish with whiskers, stuck between rocks"
      loading={opening ? "eager" : "lazy"}
      decoding={opening ? undefined : "async"}
      fetchpriority={opening ? "high" : undefined}
    />
    <svg class="right" viewBox="0 0 340 460" aria-hidden="true">
      <path fill="#691c1b" d="M3340 10 340 20 250 0l-84 54-52 98-70 72L8 330l12 150h3320z" />
      <path fill="#541414" d="m250 0 90 20 3000 40v170l-3000-40-96-36-30-60z" />
      <path fill="#41100f" d="m114 152 100-58 30 60-34 136-110 30-56-96z" />
      <path fill="#340c0d" d="m210 290 34-136 96 36 3000 40v260H150l-50-160z" />
      <path fill="#4c1212" d="m44 224 56 96 50 160H20L8 330z" />
    </svg>
  </div>
  <svelte:element this={level} {id}>
    <span class="before">Between <span>a rock</span></span>
    <span class="after">and a hard <span>place</span></span>
  </svelte:element>
</div>

<style>
  .poster {
    container-type: inline-size;
    background: inherit;
  }
  .scene,
  h1,
  h2 {
    --type: min(12.4cqi, 12.5rem);
    font-size: var(--type);
    line-height: 0.86;
  }
  .scene {
    position: relative;
    isolation: isolate;
    height: 3.92em;
    overflow: clip;
  }
  /* The ground swallows the feet of the creature, and the second line stands on it. */
  .scene::after {
    content: "";
    position: absolute;
    inset: auto 0 0;
    z-index: 3;
    height: var(--brush);
    background: var(--ground);
    mask: url("../assets/brush-edge.svg") 40% 100% / auto 100% repeat-x;
  }
  .scene > :global(*) {
    position: absolute;
  }
  img {
    top: 0.66em;
    left: calc(50% - 2.72em);
    z-index: 2;
    width: 5.6em;
    max-width: none;
    height: auto;
  }
  .sun {
    top: 0.72em;
    left: calc(50% - 1.62em);
    width: 3em;
    aspect-ratio: 1;
    border-radius: 50%;
    background: #cf5a30;
  }
  svg {
    height: auto;
    overflow: visible;
  }
  .left {
    top: 0.86em;
    left: calc(50% - 4.08em);
    width: 2.56em;
  }
  .right {
    top: 0.8em;
    left: calc(50% + 1.42em);
    width: 2.7em;
  }
  h1,
  h2 {
    position: relative;
    z-index: 2;
    margin-top: -3.92em;
    text-align: center;
    white-space: nowrap;
  }
  .before,
  .after {
    display: block;
  }
  .before {
    height: 3.74em;
    padding-top: 0.12em;
  }
  .after {
    padding: 0.18em 0 0.2em;
    margin-top: 0;
    background: linear-gradient(#0000 0.16em, var(--ground) 0.16em);
  }

  .bubbles {
    inset: 0;
  }
  i {
    position: absolute;
    bottom: 0.2em;
    left: calc(50% + var(--x) * 1em);
    width: calc(var(--size) * 1em);
    aspect-ratio: 1;
    border: 2px solid #ffd0b0;
    border-radius: 50%;
    opacity: 0;
  }

  /* Right below the header the first line needs room of its own. */
  @media (max-width: 59.9975rem) {
    .opening {
      padding-top: 1.125rem;
    }
  }
  @container (min-width: 60rem) {
    .opening .scene,
    .opening :is(h1, h2) {
      --type: min(6.6cqi, 6.6rem);
    }
    .opening .scene {
      height: 4.5em;
    }
    .opening img {
      top: 1.16em;
      left: calc(50% - 3.1em);
      width: 5.4em;
    }
    .opening .sun {
      top: 0.45em;
      left: calc(50% - 2.25em);
      width: 3.4em;
    }
    .opening .left {
      top: 0.5em;
      left: calc(50% - 5.25em);
      width: 3.2em;
    }
    .opening .right {
      top: 0.35em;
      left: calc(50% + 1.6em);
      width: 3.4em;
    }
    .opening :is(h1, h2) {
      display: flex;
      justify-content: space-between;
      align-items: center;
      height: 4.5em;
      margin-top: -4.5em;
      /* In line with the header. */
      padding: 0 max(var(--gutter), 50cqi - 45rem) 0.1em;
      line-height: 0.92;
      text-align: left;
    }
    .opening :is(.before, .after) {
      height: auto;
      padding: 0;
      background: none;
    }
    .opening :is(.before, .after) span {
      display: block;
    }
  }

  @media (prefers-reduced-motion: no-preference) {
    img {
      animation: breathe 6s ease-in-out infinite;
      transform-origin: 50% 90%;
    }
    i {
      animation: rise 14s linear infinite;
    }
  }
  @keyframes breathe {
    50% {
      scale: 1.008 1.018;
    }
  }
  @keyframes rise {
    12%,
    70% {
      opacity: 0.5;
    }
    to {
      opacity: 0;
      translate: 0.12em -3.4em;
    }
  }
</style>
