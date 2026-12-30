<script lang="ts">
  import type { Snippet } from "svelte";
  import { iconUrl } from "../pictures.ts";
  import { firstInPart } from "../statlinks.ts";
  import NumberField from "./NumberField.svelte";
  import { set, statAt, takeOver, valueOf } from "./learned.svelte.ts";

  interface Props {
    /** The attribute or the skill. */
    id: string;
    /** What stands below it. */
    children?: Snippet | undefined;
  }
  /** One value of the reader's character, to drag or to type. */
  const { id, children }: Props = $props();
  const { name, icon, most, address } = $derived(statAt(id));
  // The name is the link of its part, so the text below it needs no other one.
  // svelte-ignore state_referenced_locally
  firstInPart()(`/character/${address}`);
  // svelte-ignore state_referenced_locally
  takeOver(id);
</script>

<div class="stat">
  {#if icon}<img src={iconUrl(icon)} alt="" width="32" height="32" />{/if}
  <!-- With the Tab key, a card would lie over the sliders that the reader is on the way to. -->
  <a class="name" href="/character/{address}" data-no-card>{name}</a>
  <input
    type="range"
    data-stat={id}
    aria-label="{name}, slider"
    min="1"
    max={most}
    value={valueOf(id)}
    style:--at={(valueOf(id) - 1) / (most - 1)}
    oninput={(event) => set(id, event.currentTarget.valueAsNumber)}
  />
  <div class="value">
    <NumberField
      stat={id}
      label={name}
      {most}
      value={valueOf(id)}
      onSet={(value) => set(id, value)}
    />
  </div>
  {#if children}<div class="below">{@render children()}</div>{/if}
</div>

<style>
  .stat {
    display: grid;
    grid-template: "icon name slider value" auto / 2rem 8.5rem minmax(0, 1fr) 4rem;
    align-items: center;
    /* Beside a longer one it keeps its lines together. */
    align-content: start;
    gap: 0 var(--space-2);
  }
  img {
    grid-area: icon;
  }
  .name {
    grid-area: name;
    font-weight: 800;
    line-height: 1.2;
  }
  .value {
    grid-area: value;
  }
  input[type="range"] {
    grid-area: slider;
    width: 100%;
    height: 2.75rem;
    margin: 0;
    appearance: none;
    /* The thumb is 1.25 rem wide and stays inside. */
    --end: calc(0.625rem + var(--at) * (100% - 1.25rem));
    background: linear-gradient(to right, var(--beam) var(--end), var(--line-control) var(--end))
      center / 100% 3px no-repeat;
    cursor: pointer;
  }
  input[type="range"]::-webkit-slider-thumb {
    width: 1.25rem;
    height: 1.25rem;
    appearance: none;
    background: var(--beam);
    clip-path: polygon(50% 0, 100% 50%, 50% 100%, 0 50%);
  }
  input[type="range"]::-moz-range-thumb {
    width: 1.25rem;
    height: 1.25rem;
    border: 0;
    border-radius: 0;
    background: var(--beam);
    clip-path: polygon(50% 0, 100% 50%, 50% 100%, 0 50%);
  }
  a.name {
    color: var(--link);
  }
  a.name:hover {
    color: var(--beam);
  }
  .below {
    grid-column: 2 / -1;
    color: var(--ink-soft);
    font-size: var(--text-small);
  }
  @container (max-width: 34rem) {
    .stat {
      grid-template: "icon name value" auto "slider slider slider" auto / 2rem minmax(0, 1fr) 4rem;
    }
  }
</style>
