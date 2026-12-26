<script lang="ts">
  import { isDemo } from "#lib/build.ts";
  import { rulesPath } from "#lib/site.ts";
  import { costOfLack, lackOf, shareFor, statsOf } from "./character/learned.svelte.ts";
  import YourCharacter from "./character/YourCharacter.svelte";
  import Chips from "./Chips.svelte";
  import { kindOf, listUrl } from "./kinds.ts";
  import ListRow from "./ListRow.svelte";
  import More from "./More.svelte";
  import Page from "./Page.svelte";
  import Part from "./Part.svelte";
  import Rows from "./Rows.svelte";
  import type { School, SpellRow } from "./spells.server.ts";
  import Table from "./Table.svelte";
  import type { TableRow } from "./table.ts";
  import Title from "./Title.svelte";
  import { scaleOf, strengthOf } from "./versions.ts";

  const { schools, first }: { schools: readonly School[]; first: readonly SpellRow[] } = $props();
  /** A stave casts two spells, and stands once. */
  const things = $derived([...Map.groupBy(first, ({ tool }) => tool.href).values()]);
  const stats = $derived(statsOf(schools.flatMap(({ sure }) => sure.flatMap(({ casts }) => scaleOf(casts) ?? [])))); // prettier-ignore

  const columns = [
    { label: "Effect", isText: true },
    { label: "Mana" },
    { label: "Skill" },
    { label: "Where to get it", isText: true },
  ];
  const needsOf = ({ skill, school, casts }: SpellRow) => {
    const scale = scaleOf(casts);
    return skill === null || !scale
      ? "It needs no skill."
      : `It needs ${school} ${skill}, ${costOfLack(scale)}.`;
  };
  function rowOf({ href, name, look, line, tool, way, casts, mana, skill }: SpellRow): TableRow {
    const scale = scaleOf(casts);
    return {
      id: href.replace("/spells/", "spell-"),
      name,
      href,
      look,
      line,
      cells: [
        strengthOf(casts, shareFor).text || "None",
        mana.uses ? `${mana.needed} (${mana.uses})` : `${mana.needed}`,
        { text: skill === null ? "None" : `${skill}`, isLack: Boolean(scale && lackOf(scale)) },
        { text: [{ text: tool.name, href: tool.href }, { text: `: ${way}` }] },
      ],
    };
  }
</script>

{#snippet table(rows: readonly SpellRow[], label: string)}
  <Table
    title="Spell"
    {label}
    {columns}
    groups={[{ id: `${label}-list`, rows: rows.map(rowOf) }]}
  />
{/snippet}

<Page>
  <Title name="Spells" />
  <Chips
    label="On this page"
    chips={schools.map(({ id, title, sure }) => ({ href: `#${id}`, title, count: sure.length }))}
  />
  {#if things.length > 0}
    <Part id="first" title="Your first spell">
      <Rows>
        {#each things as own (own[0]!.tool.href)}
          {@const { tool, way } = own[0]!}
          <ListRow
            name={tool.name}
            href={tool.href}
            look={tool.look ?? ""}
            lines={[
              own.flatMap(({ name, href, casts }, at) => [
                ...(at > 0 ? [{ text: ". " }] : []),
                { text: name, href },
                { text: `: ${strengthOf(casts, shareFor).text}` },
              ]),
              [{ text: `${way}. ${needsOf(own[0]!)}` }],
            ]}
          />
        {/each}
      </Rows>
    </Part>
  {/if}
  <More title="Casting spells">
    <ul>
      <li>
        <strong>Slate or scroll:</strong> select it in your inventory and press a number key to put it
        in a quickslot. Outside the inventory, the same key casts it. A scroll is gone after one use.
      </li>
      <li>
        <strong>Stave:</strong> equip it like a weapon. The left mouse button casts its primary spell
        and the right one its secondary spell.
      </li>
    </ul>
  </More>
  <p>
    <a href={listUrl(kindOf("Slate"))}>All slates, scrolls and staves</a>
    {#if isDemo}<a href="{rulesPath}#spells">How spells work</a>{/if}
  </p>
  {#if stats.length > 0}<YourCharacter {stats} />{/if}
  {#each schools as { id, title, sure, unsure } (id)}
    <Part {id} {title}>
      {@render table(sure, title)}
      {#if unsure.length > 0}
        <More title="{unsure.length} unconfirmed">
          {@render table(unsure, `${title}, unconfirmed`)}
        </More>
      {/if}
    </Part>
  {/each}
</Page>

<style>
  ul {
    display: grid;
    gap: var(--space-1);
  }
  li {
    max-width: 44rem;
  }
  p {
    display: flex;
    flex-wrap: wrap;
    gap: var(--space-1) var(--space-4);
    margin-top: var(--space-3);
  }
</style>
