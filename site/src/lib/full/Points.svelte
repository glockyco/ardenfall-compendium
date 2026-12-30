<script lang="ts">
  interface Props {
    who: string;
    href?: string | undefined;
    emblem?: string | undefined;
    points: string;
    isGood: boolean;
  }
  /** Whose opinion something changes, and by how much. */
  const { who, href, emblem, points, isGood }: Props = $props();
</script>

<p class:good={isGood}>
  <b>{points}</b>
  {#if emblem}<img src={emblem} alt="" width="24" height="24" loading="lazy" />{/if}
  {#if href}<a {href}>{who}</a>{:else}{who}{/if}
</p>

<style>
  p {
    display: flex;
    align-items: center;
    gap: var(--space-1);
    line-height: 1.3;
  }
  b {
    min-width: 3.25rem;
    color: var(--tone-creature);
    font: 700 var(--title-4) / 1 var(--display);
  }
  .good b {
    color: var(--tone-plant);
  }
  img {
    flex: none;
    object-fit: contain;
  }
</style>
