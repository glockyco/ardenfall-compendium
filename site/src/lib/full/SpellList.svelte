<script lang="ts">
  import { onMount } from "svelte";
  import { character } from "#lib/build.ts";
  import { ruleUrl } from "./statlinks.ts";
  import { shareFor, statsOf, valueOf } from "./character/learned.svelte.ts";
  import YourCharacter from "./character/YourCharacter.svelte";
  import Jumps from "./Jumps.svelte";
  import { kindOf, listUrl } from "./kinds.ts";
  import { linked } from "./links.ts";
  import ListCount from "./ListCount.svelte";
  import More from "./More.svelte";
  import Page from "./Page.svelte";
  import Part from "./Part.svelte";
  import type { School, SpellRow } from "./spells.server.ts";
  import Table from "./Table.svelte";
  import type { TableRow } from "./table.ts";
  import Title from "./Title.svelte";
  import { effectOf, scaleOf, summonedBy } from "./versions.ts";
  import { NO_WAY } from "./words.ts";

  const { schools }: { schools: readonly School[] } = $props();
  /** Whether the list shows what nobody can get, too. */
  let isAll = $state(false);
  let isReady = $state(false);
  onMount(() => (isReady = true));
  const everything = $derived(schools.flatMap(({ spells }) => spells));
  const obtainable = $derived(everything.filter(({ isObtainable }) => isObtainable));
  const shown = $derived(
    schools
      .map((school) => ({
        ...school,
        spells: school.spells.filter(({ isObtainable }) => isAll || isObtainable),
      }))
      .filter(({ spells }) => spells.length > 0),
  );
  const stats = $derived(statsOf(shown.flatMap(({ spells }) => spells.flatMap(({ casts }) => scaleOf(casts) ?? [])))); // prettier-ignore

  const columns = [
    { label: "Effect", isText: true },
    { label: "Mana" },
    { label: "Needs" },
    { label: "Where to get it", isText: true },
  ];
  /** What the character has of a skill that is too low. Some spells work the same at every skill, but still ask for one. */
  const lackingIn = (school: string | null, skill: number | null) => {
    const own = character.stats.find(({ name }) => name === school);
    return skill !== null && own !== undefined && valueOf(own.id) < skill ? `you have ${valueOf(own.id)}` : null; // prettier-ignore
  };
  function rowOf({
    href,
    name,
    look,
    line,
    tool,
    way,
    more,
    casts,
    mana,
    skill,
    school,
    isObtainable,
  }: SpellRow): TableRow {
    const lacks = lackingIn(school, skill);
    return {
      id: href.replace("/spells/", "spell-"),
      name,
      href,
      look,
      isFaint: !isObtainable,
      cells: [
        { text: linked(effectOf(casts, line, shareFor).text, summonedBy(casts)) },
        `${mana}`,
        { text: skill === null ? "No skill" : `${skill}`, note: lacks, isLack: lacks !== null },
        isObtainable
          ? { text: [{ text: tool.short, href: tool.href }, { text: ": " }, ...way], note: more }
          : `${NO_WAY}.`,
      ],
    };
  }
</script>

{#snippet table(rows: readonly SpellRow[], label: string)}
  <Table
    title="Spell"
    lead="Mana"
    isKept
    {label}
    {columns}
    groups={[{ id: `${label}-list`, rows: rows.map(rowOf) }]}
  />
{/snippet}

<Page parts={shown} isHeld hasJumps={false}>
  <Title name="Spells" />
  <Jumps parts={shown} />
  <More title="How to cast a spell">
    <ul>
      <li>
        <p>
          <strong>Slate or scroll:</strong> select it in your inventory and press a number key. Close
          the inventory and press the same key to cast it. A scroll can only be used once.
        </p>
      </li>
      <li>
        <p>
          <strong>Stave:</strong> equip it like a weapon. The left mouse button casts its primary spell,
          and the right one casts its secondary spell.
        </p>
      </li>
    </ul>
    <p><a href={ruleUrl("mana")}>How Mana works</a></p>
  </More>
  {#if stats.length > 0}<YourCharacter {stats} />{/if}
  <ListCount
    count={obtainable.length}
    word="spell"
    unobtainable={everything.length - obtainable.length}
    bind:isAll
    {isReady}
  >
    <a href={listUrl(kindOf("Slate"))}>All slates, scrolls and staves</a>
  </ListCount>
  {#each shown as { id, title, spells } (id)}
    <Part {id} {title}>{@render table(spells, title)}</Part>
  {/each}
</Page>

<style>
  ul {
    display: grid;
    gap: var(--space-1);
  }
</style>
