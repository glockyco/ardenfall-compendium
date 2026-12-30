<script lang="ts">
  import Face from "./Face.svelte";
  import type { LoreVoiceView } from "./lore.ts";
  import Pieces from "./Pieces.svelte";

  /** What one person or one book says about a question. */
  const { name, href, face, isBook, who, quote, heard }: LoreVoiceView = $props();
</script>

<li>
  <div class="who">
    {#if isBook && face}
      <img src={face.src} srcset={face.srcset} sizes="2.75rem" alt="" loading="lazy" />
    {:else}
      <Face picture={face} />
    {/if}
    <p>
      <a {href}>{name}</a>
      <small><Pieces pieces={who} isRow /></small>
    </p>
  </div>
  <p class="quote">
    "{#each quote as { pieces, isAct }, at (at)}
      {#if isAct}
        <em><Pieces {pieces} isRow /></em>
      {:else}
        <Pieces {pieces} isRow />
      {/if}
    {/each}"
  </p>
  {#if heard}
    <p class="heard">
      {#if heard.href}<a href={heard.href}>{heard.name}</a>{:else}{heard.name}{/if}
    </p>
  {/if}
</li>

<style>
  li {
    display: grid;
    align-content: start;
    gap: var(--space-2);
  }
  .who {
    display: flex;
    align-items: center;
    gap: var(--space-2);
  }
  .who img {
    flex: none;
    width: 2.75rem;
    height: 2.75rem;
    object-fit: contain;
  }
  p {
    margin: 0;
  }
  .who p {
    line-height: 1.25;
  }
  .who a {
    font-weight: 800;
  }
  small {
    display: block;
    color: var(--ink-soft);
    font-size: var(--text-small);
  }
  .quote {
    font-size: var(--text-lead);
    line-height: 1.4;
  }
  em {
    color: var(--ink-soft);
  }
  .heard {
    color: var(--ink-soft);
    font-size: var(--text-small);
  }
</style>
