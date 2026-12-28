<script lang="ts">
  import Icon from "./Icon.svelte";
  import { recall } from "./character/learned.svelte.ts";
  import type { TipData } from "./tips.ts";
  import { tipFor } from "./tiptext.ts";
  import { kept } from "./words.ts";

  /** The card beside a link. It holds no links, because nobody could reach them with the keyboard. */
  const { data }: { data: TipData } = $props();
  // The numbers of a page without them still follow the character that the reader has set elsewhere.
  recall();
  const tip = $derived(tipFor(data));
</script>

{#if tip.scene}
  <img
    class="scene"
    src={tip.scene.src}
    srcset={tip.scene.srcset}
    sizes="20rem"
    alt=""
    style:object-position="50% {tip.scene.focus ?? 50}%"
  />
{/if}
<div class="card">
  <div class="head">
    {#if tip.look}<Icon look={tip.look} size={36} />{/if}
    <div>
      <p class="name">{tip.name}</p>
      <p class="soft">{tip.kind}</p>
    </div>
  </div>
  {#each tip.lines as line, at (at)}<p>{kept(line)}</p>{/each}
  {#if tip.facts.length > 0}
    <dl>
      {#each tip.facts as { label, value, note, isLack, isNone } (label)}
        <dt>{label}</dt>
        <dd class:lack={isLack} class:none={isNone}>
          {kept(value)}{#if note}<small>, {kept(note)}</small>{/if}
        </dd>
      {/each}
    </dl>
  {/if}
  {#if tip.whom}<p class="soft">{tip.whom}</p>{/if}
  {#if tip.way}<p class="way"><span class="soft">Where to get it:</span> {kept(tip.way)}</p>{/if}
</div>

<style>
  .scene {
    width: 100%;
    aspect-ratio: 5 / 2;
    object-fit: cover;
  }
  .card {
    display: grid;
    gap: var(--space-2);
    padding: var(--space-2) var(--space-3) var(--space-3);
  }
  .head {
    display: flex;
    align-items: center;
    gap: var(--space-2);
  }
  .head > :global(:not(div)) {
    flex: none;
  }
  .name {
    font-size: var(--text);
    font-weight: 800;
    line-height: 1.2;
  }
  .soft,
  dt,
  small,
  .none {
    color: var(--ink-soft);
  }
  dl {
    display: grid;
    grid-template-columns: auto minmax(0, 1fr);
    gap: var(--space-0) var(--space-3);
    margin: 0;
  }
  dd {
    margin: 0;
    font-weight: 800;
  }
  small {
    font-size: 1em;
    font-weight: 400;
  }
  .lack {
    color: var(--accent);
  }
  .none {
    font-weight: 400;
  }
  .way {
    padding-top: var(--space-2);
    border-top: 1px solid var(--line);
  }
</style>
