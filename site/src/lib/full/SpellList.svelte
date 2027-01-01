<script lang="ts">
  import { onMount } from "svelte";
  import { character } from "#lib/build.ts";
  import { ruleUrl } from "./statlinks.ts";
  import { derivedAt } from "../../../../pipeline/src/rules/scaling.ts";
  import { shareFor, statsOf, valueOf } from "./character/learned.svelte.ts";
  import YourCharacter from "./character/YourCharacter.svelte";
  import Jumps from "./Jumps.svelte";
  import { kindOf, listUrl } from "./kinds.ts";
  import { linked } from "./links.ts";
  import ListCount from "./ListCount.svelte";
  import More from "./More.svelte";
  import Page from "./Page.svelte";
  import Part from "./Part.svelte";
  import type { FirstSpell, School, SpellRow } from "./spells.server.ts";
  import Table from "./Table.svelte";
  import type { TableRow } from "./table.ts";
  import Title from "./Title.svelte";
  import { effectOf, scaleOf, summonedBy } from "./versions.ts";
  import { money } from "./sources.ts";
  import { NO_WAY } from "./words.ts";

  const { schools, first }: { schools: readonly School[]; first: readonly FirstSpell[] } = $props();
  /** What a new character has, for the spells near the start. */
  const mana = character.derived.find(({ name }) => name === "Mana")!;
  const startOf = (id: string) => character.stats.find((stat) => stat.id === id)!.start;
  const [intellect] = mana.attributes.map((id) => character.stats.find((stat) => stat.id === id)!);
  const asked = $derived(Math.max(0, ...first.flatMap(({ needs }) => needs?.points ?? [])));
  /** A major skill starts high enough for all of them. */
  const isEnough = $derived(
    asked > 0 &&
      first.every(({ needs }) => {
        const own = character.stats.find(({ name }) => name === needs?.skill);
        return needs === null || (needs.points === asked && (own?.startAsMajor ?? 0) >= asked);
      }),
  );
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

  const [FIRST, NEAR] = ["first", "Spells near the start"];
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

<Page
  parts={[...(first.length > 0 ? [{ id: FIRST, title: NEAR }] : []), ...shown]}
  isHeld
  hasJumps={false}
>
  <Title name="Spells" />
  <Jumps parts={[...(first.length > 0 ? [{ id: FIRST, title: NEAR }] : []), ...shown]} />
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
  {#if first.length > 0}
    <Part id={FIRST} title={NEAR}>
      <p>
        You don't have to pay {money} for any of these. A new character with {intellect!.name}
        {intellect!.start} has {derivedAt(mana, 1, startOf)} Mana.
        {#if isEnough}Each slate needs {asked} in its skill. You start with that if you choose the skill
          as a major skill.{/if}
      </p>
      <Table
        title="Spell"
        lead="Mana"
        label={NEAR}
        columns={[
          { label: "Mana" },
          { label: "Needs", isText: true },
          { label: "Where", isText: true },
        ]}
        groups={[
          {
            id: "first-list",
            rows: first.map(({ id, name, href, look, count, mana: cost, needs, way }) => ({
              id,
              name: count > 1 ? `${name} (${count})` : name,
              href,
              look,
              cells: [
                `${cost}`,
                needs === null ? "No skill" : `${needs.skill} ${needs.points}`,
                { text: way },
              ],
            })),
          },
        ]}
      />
    </Part>
  {/if}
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
