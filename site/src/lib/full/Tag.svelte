<script lang="ts">
  /** A word or two that set something apart. Red is only for a crime. */
  const { text, isCrime = false }: { text: string; isCrime?: boolean | undefined } = $props();
</script>

<span class="tag" class:crime={isCrime}>{text}</span>

<style>
  span {
    display: inline-block;
    padding: 0.05rem 0.5rem 0.15rem;
    background: var(--panel-raised);
    color: var(--ink);
    font-size: var(--text-small);
    font-weight: 800;
    line-height: 1.3;
  }
  .crime {
    background: var(--crimson);
  }
</style>
