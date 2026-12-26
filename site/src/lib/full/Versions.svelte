<script lang="ts">
  import { endsOfValue } from "./effects.ts";
  import type { Row } from "./rows.ts";
  import Show from "./Show.svelte";
  import type { Strength, ToolPart } from "./spells.server.ts";
  import Pieces from "./Pieces.svelte";
  import Tag from "./Tag.svelte";

  interface Props {
    /** The slates, scrolls and staves, each kind with its versions. */
    groups: readonly { part: Pick<ToolPart, "id" | "title">; list: readonly Strength[] }[];
    /** The marks on the map, by the id of the version. */
    marks: ReadonlyMap<string, Row>;
    chosen: string | undefined;
    onShow: ((id: string) => void) | undefined;
  }
  const { groups, marks, chosen, onShow }: Props = $props();
  const all = $derived(groups.flatMap(({ list }) => list));
  const hasCooldown = $derived(new Set(all.map(({ cooldown }) => cooldown)).size > 1);
  /** The numbers of a version in the order of the columns. */
  const numbersOf = ({ measures, mana, cooldown, skill: needed }: Strength) => [
    ...measures.map(({ label, value }) => ({
      label: label.replace(/^\S+ damage over time$/, "Over time"),
      value: endsOfValue(value)[0],
      isMain: true,
    })),
    { label: "Mana", value: mana, isMain: false },
    ...(hasCooldown ? [{ label: "Cooldown", value: cooldown ?? "None", isMain: false }] : []),
    ...(all.some((each) => each.skill)
      ? [{ label: "Skill", value: needed ?? "None", isMain: false }]
      : []),
  ];
  const columns = $derived(numbersOf(all[0]!));
  /** A name says its kind already, which the heading above it does too. */
  const shortOf = ({ name, short }: Strength) =>
    name === short ? name.replace(/^(?:Slate|Scroll|Stave) of /, "") : short;
</script>

<table>
  <thead>
    <tr>
      <th scope="col">Version</th>
      {#each columns as { label } (label)}<th scope="col" class="head">{label}</th>{/each}
      <th scope="col">Where to get it</th>
    </tr>
  </thead>
  {#each groups as { part, list } (part.id)}
    <tbody>
      <tr class="kind">
        <th scope="rowgroup" colspan={columns.length + 2} id={part.id}>
          {part.title}{#if part.id === "scrolls"}
            <small>Need no skill and work once</small>{/if}
        </th>
      </tr>
      {#each list as strength (strength.id)}
        {@const { id, name, href, effects, source, way } = strength}
        {@const mark = marks.get(id)}
        <tr {id} class="version" class:chosen={id === chosen}>
          <th scope="row">
            <a {href} aria-label={name}>{shortOf(strength)}</a>
            {#each effects as { attack, text } (attack + text)}
              <p>
                {#if attack}<b>{attack}:</b>{/if}
                {text}
              </p>
            {/each}
          </th>
          {#each numbersOf(strength) as { label, value, isMain } (label)}
            <td class="number" class:main={isMain}><span class="label">{label}</span> {value}</td>
          {/each}
          <td class="from">
            <div>
              {#if mark && onShow}
                <Show kind={mark.kind} {name} isChosen={id === chosen} onShow={() => onShow(id)} />
              {/if}
              {#if source}
                <div class="source">
                  <p class="giver">
                    <b>
                      {#if source.href}<a href={source.href}>
                          {source.name}
                        </a>{:else}{source.name}{/if}
                    </b>
                    {#if source.value}<span>
                        <b>{source.value}</b>{#if source.unit}&nbsp;{source.unit}{/if}
                      </span>{/if}
                  </p>
                  {#each source.lines as pieces, at (at)}<p><Pieces {pieces} /></p>{/each}
                  {#if source.isTheft}<p><Tag text="Theft" isCrime /></p>{/if}
                </div>
              {:else if way.length > 0}<p><Pieces pieces={way} /></p>
              {:else}<p>No known source.</p>{/if}
            </div>
          </td>
        </tr>
      {/each}
    </tbody>
  {/each}
</table>

<style>
  table {
    width: 100%;
    border-collapse: collapse;
    line-height: 1.3;
    text-align: left;
  }
  th,
  td {
    padding: 0.625rem var(--space-3) 0.625rem 0;
    vertical-align: top;
  }
  :is(th, td):last-child {
    padding-right: 0;
  }
  thead th {
    padding-top: 0;
    color: var(--ink-soft);
    font-size: var(--text-small);
    font-weight: 400;
    vertical-align: bottom;
  }
  .head {
    max-width: 7rem;
  }
  .version {
    border-top: 1px solid var(--line);
  }
  .version th,
  .number {
    font-weight: 800;
  }
  .main {
    color: var(--ink);
    font: 700 var(--title-4) / 1.15 var(--display);
  }
  .kind th {
    padding: var(--space-3) 0 0.375rem;
    font: 700 var(--title-4) / 1.1 var(--display);
  }
  tbody:first-of-type .kind th {
    padding-top: var(--space-1);
  }
  small {
    margin-left: 0.5rem;
    color: var(--ink-soft);
    font:
      400 var(--text-small) / 1.3 "Alegreya Sans",
      sans-serif;
  }
  .from {
    width: 38%;
  }
  p {
    color: var(--ink-soft);
    font-size: var(--text-small);
    font-weight: 400;
  }
  .from > div {
    display: flex;
    gap: 0.25rem;
  }
  .from > div > :global(button) {
    flex: none;
    margin-block: -0.75rem;
  }
  .source {
    flex: 1;
  }
  .giver {
    display: flex;
    justify-content: space-between;
    gap: var(--space-2);
    color: var(--ink);
  }
  .giver span {
    white-space: nowrap;
  }
  /* The area of the chosen one reaches beyond what it holds, as that of a row does. */
  .chosen {
    background: var(--lit);
    box-shadow:
      -0.75rem 0 var(--lit),
      0.75rem 0 var(--lit);
  }
  .label {
    display: none;
  }
  /* A narrow list has no room for columns. Each version is a block: its numbers with their names, then its source. */
  @container (max-width: 34rem) {
    table,
    tbody {
      display: block;
    }
    thead {
      display: none;
    }
    .kind,
    .kind th {
      display: block;
    }
    .version {
      display: flex;
      flex-wrap: wrap;
      gap: 0.375rem var(--space-3);
      padding: 0.75rem 0;
    }
    .version :is(th, td) {
      width: auto;
      padding: 0;
    }
    .version th,
    .version .from {
      flex: 0 0 100%;
    }
    .version .from {
      margin-top: 0.25rem;
    }
    .label {
      display: block;
      color: var(--ink-soft);
      font:
        400 var(--text-small) / 1.3 "Alegreya Sans",
        sans-serif;
    }
  }
</style>
