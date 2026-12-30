<script lang="ts">
  import { unconfirmedPath } from "#lib/site.ts";
  import { UNCONFIRMED_HINT } from "./words.ts";

  /** Why something is unconfirmed. In what a press opens, such as a fold, its mark can be no link. */
  const { text, isPlain = false }: { text: string; isPlain?: boolean } = $props();
</script>

<em>
  {#if isPlain}<span class="sign" title={UNCONFIRMED_HINT}>?</span>
  {:else}<a class="sign" href={unconfirmedPath} title={UNCONFIRMED_HINT} aria-label="Unconfirmed">
      ?
    </a>
  {/if}{text}
</em>

<style>
  em {
    display: block;
    color: var(--ink-soft);
    font-style: normal;
  }
  .sign {
    position: relative;
    /* Its middle on that of the capitals. By itself it would be that of the small letters. */
    top: calc((1ex - 1cap) / 2);
    vertical-align: middle;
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
    color: inherit;
    text-decoration: none;
  }
  /* The area for a finger is larger than the mark. */
  a::after {
    content: "";
    position: absolute;
    inset: -0.75rem;
  }
  a:hover {
    color: var(--beam);
  }
</style>
