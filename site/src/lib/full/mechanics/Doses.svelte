<script lang="ts">
  import type { Drawings } from "../mechanics.server.ts";
  import Icon from "../Icon.svelte";

  const { data }: { data: Drawings["doses"] } = $props();
  const rows = $derived([
    {
      ...data.health,
      isAdded: true,
      total: data.health.seconds * 2,
      others: "The durations of Mana, Stamina and resistance potions add up too.",
    },
    {
      ...data.speed,
      isAdded: false,
      total: data.speed.seconds,
      others: "With most food, a second portion also only restarts the timer.",
    },
  ]);
</script>

<!-- Both are drunk at the same moment. -->
<ul>
  {#each rows as { name, href, look, seconds, isAdded, total, others } (name)}
    <li>
      <div class="look"><Icon {look} size={40} /></div>
      <div class="text">
        <p class="name"><a {href}>{name}</a></p>
        <p class="line">
          {isAdded ? "The durations add up" : "The timer restarts"}
        </p>
      </div>
      <div class="lanes" class:added={isAdded} aria-hidden="true">
        <i>First, {seconds} s</i> <i>Second, {seconds} s</i>
      </div>
      <p class="value">{total} s</p>
      <p class="others">{others}</p>
    </li>
  {/each}
</ul>

<style>
  ul {
    display: grid;
    gap: var(--space-4);
  }
  li {
    display: grid;
    grid-template:
      "look text lanes value" auto
      ". . others others" auto / 3.75rem 17rem minmax(0, 1fr) 7.5rem;
    align-items: center;
    gap: var(--space-1) var(--space-3);
  }
  .look {
    grid-area: look;
  }
  .text {
    grid-area: text;
    line-height: 1.3;
  }
  .name {
    font-weight: 800;
  }
  a {
    text-decoration-thickness: 1px;
    text-underline-offset: 0.2em;
  }
  .line,
  .others {
    color: var(--ink-soft);
    font-size: var(--text-small);
  }
  .others {
    grid-area: others;
  }
  .value {
    grid-area: value;
    font-size: var(--title-4);
    font-weight: 800;
    text-align: right;
  }
  .lanes {
    grid-area: lanes;
    display: grid;
    grid-template-columns: 1fr 1fr;
    gap: 3px;
  }
  i {
    min-height: 2.25rem;
    padding: var(--space-1) var(--space-2);
    background: var(--bar);
    clip-path: var(--chipped);
    color: var(--ink-dark);
    font-style: normal;
    font-size: var(--text-small);
    font-weight: 800;
    line-height: 1.4;
  }
  /* Both start at the same moment, so the first one is lost. */
  .lanes:not(.added) i {
    grid-column: 1;
  }
  .lanes:not(.added) i:first-child {
    background: repeating-linear-gradient(-45deg, var(--line-control) 0 2px, var(--panel) 2px 8px);
    color: var(--ink);
    text-shadow:
      0 0 4px var(--panel),
      0 0 4px var(--panel);
  }
  @media (max-width: 62rem) {
    li {
      grid-template:
        "look text value" auto
        "lanes lanes lanes" auto
        "others others others" auto / 3.75rem minmax(0, 1fr) auto;
      column-gap: var(--space-2);
    }
  }
</style>
