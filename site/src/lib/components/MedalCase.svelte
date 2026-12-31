<script lang="ts">
  import Medallion from "./Medallion.svelte";

  /** Three icons of achievements before the rays of a low sun, the middle one in front. It fills its parent. */
  const { icons }: { icons: readonly string[] } = $props();
</script>

<span class="case">
  {#each icons as icon (icon)}<Medallion {icon} tone="step" isPlain />{/each}
</span>

<style>
  .case {
    position: absolute;
    inset: 0;
    container-type: size;
    display: flex;
    align-items: center;
    justify-content: center;
    padding-bottom: 12%;
    background:
      radial-gradient(circle at 50% 44%, var(--paint-gold) 0 24%, transparent 24.4%),
      radial-gradient(circle at 50% 44%, transparent 34%, var(--paint-shade) 88%),
      repeating-conic-gradient(
        from 6deg at 50% 44%,
        var(--paint-ray) 0 12deg,
        var(--paint-ray-deep) 12deg 24deg
      );
  }
  .case::before {
    content: "";
    position: absolute;
    top: 44%;
    left: 50%;
    width: calc(min(52cqh, 42cqw) * 1.25);
    aspect-ratio: 1;
    border-radius: 50%;
    background: var(--paint-gold);
    translate: -50% -50%;
  }
  .case > :global(span) {
    --medallion: min(52cqh, 42cqw);
    --line-control: var(--paint-gold-light);
    border-radius: 50%;
    background: radial-gradient(circle closest-side, var(--paint-coin) 88%, transparent 90%);
    filter: drop-shadow(0 0.4rem 0.7rem color-mix(in srgb, var(--ground-deep) 60%, transparent));
  }
  .case > :global(:nth-child(2)) {
    z-index: 1;
    margin: 0 calc(min(52cqh, 42cqw) * -0.14);
  }
  .case > :global(:not(:nth-child(2))) {
    scale: 0.76;
    translate: 0 9%;
  }
</style>
