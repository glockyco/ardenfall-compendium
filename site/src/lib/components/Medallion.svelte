<script lang="ts">
  /** An achievement icon in a painted ring. Give the size with `--medallion`. */
  interface Props {
    /** Without one, a question mark stands for an achievement that a reader hasn't asked for. */
    icon?: string | undefined;
    /** A ring in color, for one that stands out from the others. */
    isGolden?: boolean;
  }
  const { icon, isGolden = false }: Props = $props();
</script>

<span style:--tone={isGolden ? "var(--tone-blossom)" : "var(--line-control)"}>
  {#if icon}<img src={icon} alt="" width="192" height="192" loading="lazy" />
  {:else}<b aria-hidden="true">?</b>{/if}
</span>

<style>
  span {
    position: relative;
    display: block;
    container-type: inline-size;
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
  b {
    position: absolute;
    inset: 0;
    display: grid;
    place-items: center;
    color: var(--ink-soft);
    font: var(--font-seal);
  }
  img {
    position: absolute;
    inset: 13%;
    width: 74%;
    height: 74%;
    border-radius: 50%;
  }
</style>
