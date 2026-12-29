<script lang="ts">
  import { UNCONFIRMED_HINT } from "./words.ts";

  /** Why something is unconfirmed. */
  const { text }: { text: string } = $props();
</script>

<em title={UNCONFIRMED_HINT}>{text}</em>

<style>
  em {
    display: block;
    color: var(--ink-soft);
    font-style: normal;
  }
  em::before {
    content: "?";
    display: inline-grid;
    place-items: center;
    width: 1.25rem;
    height: 1.25rem;
    margin-right: var(--space-1);
    border: 1px dashed currentColor;
    border-radius: 50%;
    font-size: 0.875rem;
    font-weight: 800;
    line-height: 1;
  }
</style>
