<script lang="ts">
  import type { Tone } from "#lib/map/pins.ts";
  import Medallion from "../components/Medallion.svelte";
  import type { Award } from "./achievements.server.ts";
  import Pieces from "./Pieces.svelte";

  interface Props {
    award: Award;
    /** The heading of its name, below that of its part. */
    level?: "h3" | "h4";
    /** The color of its ring. One without a meaning is quiet. */
    tone?: Tone | undefined;
  }
  /** An achievement with what it asks for. The list around it says how large its icon is, with `--medallion`. */
  const { award, level = "h3", tone }: Props = $props();
  const { address, name, icon, href, texts, endings } = $derived(award);
</script>

<li id={address}>
  <Medallion {icon} tone={tone ?? "step"} isPlain={!tone} />
  <div>
    <svelte:element this={level} class="name">
      {#if href}<a {href}>{name}</a>{:else}{name}{/if}
    </svelte:element>
    {#each texts as pieces, at (at)}<p><Pieces {pieces} /></p>{/each}
    {#if endings.length > 0}
      <!-- The card of an ending would only repeat the row. -->
      <p>
        {endings.length > 1 ? "Endings:" : "Ending:"}
        {#each endings as { name: ending, href: page }, at (page)}{at > 0 ? ", " : ""}<a
            href={page}
            data-no-card
          >
            {ending}
          </a>{/each}
      </p>
    {/if}
  </div>
</li>

<style>
  li {
    position: relative;
    isolation: isolate;
    display: grid;
    grid-template-columns: auto minmax(0, 1fr);
    gap: var(--space-3);
    align-items: center;
    scroll-margin-top: var(--space-3);
  }
  /* The one that the address names, such as after a search. */
  li:target::before {
    content: "";
    position: absolute;
    inset: calc(-1 * var(--space-2)) -0.75rem;
    z-index: -1;
    clip-path: var(--chipped);
    background: var(--lit);
  }
  .name {
    font: 700 var(--title-4) / 1.1 var(--display);
    text-wrap: balance;
  }
  .name a {
    color: var(--ink);
    text-decoration: none;
  }
  .name a:hover {
    color: var(--beam);
  }
  p {
    margin-top: var(--space-0);
    color: var(--ink-soft);
    font-size: var(--text-small);
    line-height: 1.3;
  }
</style>
