<script lang="ts">
  import { mapTie } from "./maptie.svelte.ts";
  import { spotName } from "./words.ts";

  interface Props {
    /** The id of the row that it shows. */
    id: string;
    /** What it shows, such as a name or `step 3`. A pin says that itself. */
    name?: string | undefined;
    /** The label of a spot within a text, such as `3a`. The button is then its pin, as it stands on the map. */
    pin?: string | undefined;
  }
  /**
   * The button that shows a row on the map beside the list, or over the page on a phone. It has the same sign on every
   * page. What has no known spot has none, and a pin is then only a label.
   */
  const { id, name, pin }: Props = $props();
  const tie = mapTie();
  const label = $derived(pin ? `Show ${pin} on the map` : `Map: ${spotName(name ?? "")}`);
</script>

{#snippet sign()}
  <svg class:for-scripts={!tie?.isReady} viewBox="0 0 20 20" aria-hidden="true">
    <path d="M2 5 7 3l6 2 5-2v12l-5 2-6-2-5 2zM7 3v12M13 5v12" />
  </svg>
{/snippet}

{#if pin && !(tie?.has(id) && tie.isReady)}
  <span class="pin">
    {pin}{#if tie?.has(id)}{@render sign()}{/if}
  </span>
{:else if tie?.has(id)}
  <button
    type="button"
    class={pin ? "pin" : "sign"}
    class:pointed={tie.isPointed([id])}
    class:for-scripts={!tie.isReady}
    title={label}
    aria-label={label}
    aria-pressed={id === tie.chosen}
    onclick={() => tie.show(id)}
  >
    {#if pin}{pin}{@render sign()}{:else}{@render sign()}<span>Map</span>{/if}
  </button>
{/if}

<style>
  button {
    border: 0;
    background: none;
    cursor: pointer;
  }
  svg {
    fill: none;
    stroke: currentColor;
    stroke-linejoin: round;
  }
  .sign {
    position: relative;
    isolation: isolate;
    display: grid;
    justify-items: center;
    align-content: center;
    width: 2.75rem;
    height: 2.75rem;
    padding: 0;
    color: var(--link);
    font: var(--font-small);
  }
  .sign svg {
    width: 1.25rem;
    height: 1.25rem;
    stroke-width: 1.75;
  }
  /* A dark ground says what a press would choose, and a green one what the map shows. Both have torn edges. */
  .sign:is(:hover, .pointed, [aria-pressed="true"])::before {
    content: "";
    position: absolute;
    inset: 0;
    z-index: -1;
    background: var(--ground);
    clip-path: var(--chipped);
  }
  .sign:is(:hover, .pointed) {
    color: var(--ink);
  }
  .sign:focus-visible {
    outline: 3px solid var(--beam);
    outline-offset: -3px;
  }
  .sign[aria-pressed="true"] {
    color: var(--ink-dark);
  }
  /* On green, a green ring would only look like straight edges. */
  .sign[aria-pressed="true"]:focus-visible {
    outline-color: var(--ink);
    outline-offset: 0;
  }
  .sign[aria-pressed="true"]::before {
    background: var(--beam);
  }
  .pin {
    position: relative;
    display: inline-flex;
    align-items: center;
    justify-content: center;
    gap: 0.25em;
    min-width: 1.9em;
    margin-right: 0.4em;
    padding: 0.22em 0.45em 0.26em;
    border-radius: 1em;
    background: var(--tone, var(--ink));
    color: var(--ink-dark);
    font: var(--font-pin);
    vertical-align: 0.12em;
  }
  .pin svg {
    width: 1.05em;
    height: 1.05em;
    stroke-width: 2;
  }
  button.pin:is(:hover, .pointed):not([aria-pressed="true"]) {
    box-shadow:
      0 0 0 2px var(--ground),
      0 0 0 4px var(--ink);
  }
  button.pin[aria-pressed="true"] {
    background: var(--beam);
  }
  /* The area for a finger is larger than the pin. */
  button.pin::after {
    content: "";
    position: absolute;
    inset: -0.7rem -0.4rem;
  }
</style>
