<script lang="ts">
  import type { Tone } from "#lib/map/pins.ts";

  /** An achievement icon in a painted ring. Give the size with `--medallion`. */
  interface Props {
    icon: string;
    tone: Tone | "creature";
    /** A ring without a meaning is quiet. */
    isPlain?: boolean;
  }
  const { icon, tone, isPlain = false }: Props = $props();
</script>

<span style:--tone={isPlain ? "var(--line-control)" : `var(--tone-${tone})`}>
  <img src={icon} alt="" width="192" height="192" loading="lazy" />
</span>

<style>
  span {
    position: relative;
    display: block;
    flex: none;
    width: var(--medallion, 6rem);
    aspect-ratio: 1;
  }
  span::before {
    content: "";
    position: absolute;
    inset: 0;
    background: var(--tone);
    mask: url("../assets/brush-ring.svg") 50% 50% / 100% no-repeat;
  }
  @media (prefers-reduced-motion: no-preference) {
    span::before {
      transition: rotate var(--slow) var(--ease);
    }
    :global(a:hover) > span::before {
      rotate: 110deg;
    }
  }
  img {
    position: absolute;
    inset: 13%;
    width: 74%;
    height: 74%;
    border-radius: 50%;
  }
</style>
