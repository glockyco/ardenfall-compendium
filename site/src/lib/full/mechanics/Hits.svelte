<script lang="ts">
  import type { Drawings } from "../mechanics.server.ts";
  import { shareFor } from "../character/learned.svelte.ts";
  import { reached } from "../character/steps.ts";
  import Icon from "../Icon.svelte";
  import Pieces from "../Pieces.svelte";
  import YourCharacter from "../character/YourCharacter.svelte";
  import Bars from "./Bars.svelte";

  const { data }: { data: Drawings["hits"] } = $props();
  const { katana, bow } = $derived(data);
  const rows = $derived([
    { ...katana, by: "Attack", damage: Number(reached(katana.quick, katana.scale, shareFor)) },
    { ...katana, by: "Heavy attack", damage: Number(reached(katana.heavy, katana.scale, shareFor)) }, // prettier-ignore
    { ...katana, by: "Heavy attack, unnoticed", damage: Number(reached(katana.heavy * katana.stealth, katana.scale, shareFor)) }, // prettier-ignore
    { ...bow, by: "Shot at the body", damage: Number(reached(bow.damage, bow.scale, shareFor)) },
    { ...bow, by: "Headshot", damage: Number(reached(bow.damage * bow.head, bow.scale, shareFor)) },
    { ...bow, by: "Headshot, unnoticed", damage: Number(reached(bow.damage * bow.head * bow.stealth, bow.scale, shareFor)) }, // prettier-ignore
  ]);
  const most = $derived(Math.max(...rows.map(({ damage }) => damage)));
  const groups = $derived(
    [{ ...katana, note: null }, bow].map(({ name, href, look, note }) => ({
      name,
      href,
      look,
      note,
      bars: rows.filter((row) => row.name === name).map(({ by, damage }) => ({ name: by, share: damage / most, value: `${Math.round(damage)}`, unit: "damage" })), // prettier-ignore
    })),
  );
</script>

<YourCharacter stats={["agility", "light_weapon", "strength", "marksman"]} />
{#each groups as { name, href, look, note, bars } (name)}
  <section>
    <Icon {look} size={64} />
    <hgroup>
      <p class="name"><a {href}>{name}</a></p>
      {#if note}<p class="note"><Pieces pieces={note} /></p>{/if}
    </hgroup>
    <div><Bars {bars} /></div>
  </section>
{/each}

<style>
  section {
    display: grid;
    grid-template-columns: 6rem minmax(0, 1fr);
    align-items: center;
    gap: var(--space-3);
    margin-top: var(--space-4);
  }
  div {
    grid-column: 1 / -1;
  }
  .name {
    font: 700 var(--title-4) / 1.1 var(--display);
  }
  .note {
    margin-top: var(--space-1);
    color: var(--ink-soft);
    font-size: var(--text-small);
  }
  .name a {
    text-decoration-thickness: 1px;
    text-underline-offset: 0.2em;
  }
</style>
