<script lang="ts">
  import type { PageData } from "../../../routes/(full)/character/[address]/$types.js";
  import Head from "#lib/components/Head.svelte";
  import { character, described, titled } from "#lib/build.ts";
  import Banner from "../Banner.svelte";
  import ListRow from "../ListRow.svelte";
  import More from "../More.svelte";
  import Page from "../Page.svelte";
  import Part from "../Part.svelte";
  import { reached } from "./steps.ts";
  import { iconUrl } from "../pictures.ts";
  import Rows from "../Rows.svelte";
  import Table from "../Table.svelte";
  import type { TableRow } from "../table.ts";
  import {
    changesOf,
    derivedOf,
    examplesOf,
    grownOf,
    hasPrices,
    movementOf,
    pointsOf,
    shareAt,
  } from "./changes.ts";
  import { isOwn, learnedFor, shareFor, statAt, statsOf, valueOf } from "./learned.svelte.ts";
  import { gearIn, nextOf } from "./next.ts";
  import { linked } from "../links.ts";
  import Pieces from "../Pieces.svelte";
  import type { Follower } from "./stats.server.ts";
  import { and } from "../words.ts";
  import { grownTo } from "../../../../../pipeline/src/rules/scaling.ts";
  import YourCharacter from "./YourCharacter.svelte";

  const { data }: { data: PageData } = $props();
  const { stat, followers, raises, trainers, locks } = $derived(data);
  const now = $derived(valueOf(stat.id));
  const FEW = 9;

  const at = $derived(shareAt(stat, character, learnedFor));
  const changes = $derived(changesOf(data, character, at, valueOf));
  const next = $derived(nextOf(data, changes, now, at));
  const rows = $derived(
    pointsOf(data, now).map((points): TableRow => ({
      id: `points-${points}`,
      name: `${points}`,
      note: points === now ? (isOwn([stat.id]) ? "you" : "new") : null,
      cells: changes.map((change) => change.at(points)),
    })),
  );
  /** Everything that the numbers of the table follow, so that a reader can set it all. */
  const shown = $derived.by(() => {
    const examples = examplesOf(stat, followers);
    return examples.length > 0 ? examples : grownOf(stat, followers);
  });
  const stats = $derived([
    ...new Set([
      stat.id,
      ...statsOf(shown.map(({ scale }) => scale)),
      ...derivedOf(stat, character).flatMap(({ attributes }) => attributes),
      ...[
        ...(locks.length > 0 ? [character.locks] : []),
        ...(hasPrices(stat, character) ? [character.trade] : []),
        ...movementOf(stat, character),
      ].flatMap(({ skill, attribute }) => [skill, attribute ?? []].flat()),
    ]),
  ]);
  const numberOf = ({ number, scale }: Follower) =>
    number === null ? null : reached(number, scale, (one) => at(one, now));

  /** For an attribute the strongest first, and for a skill by the level that they need. */
  const sorted = $derived(
    stat.isAttribute
      ? followers.toSorted((a, b) => Number(numberOf(b)) - Number(numberOf(a)))
      : followers,
  );
  const levels = $derived([
    ...Map.groupBy(sorted, ({ minimum }) =>
      stat.isAttribute || minimum <= stat.start ? 0 : minimum,
    ),
  ]);
  const titleOf = (names: readonly string[]) => and([...new Set(names)]).replace(/^./, (first) => first.toUpperCase()); // prettier-ignore
  const kinds = $derived([...Map.groupBy(followers, ({ kind }) => kind)]);
  const gear = $derived(
    titleOf(kinds.toSorted(([, a], [, b]) => b.length - a.length).map(([kind]) => kind)),
  );
  /** What the columns of the table hold. */
  const changed = $derived(
    titleOf([
      ...shown.map(({ isWeapon, growing, number, kind }) =>
        number !== null
          ? isWeapon
            ? "damage"
            : "armor"
          : growing!.kind === "strength"
            ? `${kind.replace(/s$/, "")} strength`
            : growing!.kind,
      ),
      ...(locks.length > 0 ? ["lockpicking"] : []),
      ...(hasPrices(stat, character) ? ["prices"] : []),
      ...(movementOf(stat, character).length > 0 ? ["movement"] : []),
      ...derivedOf(stat, character).map(({ name }) => name),
    ]),
  );
  /** Why a weapon does so little for this reader. On the page of its skill, the groups say it. */
  const lacking = ({ minimum, scale }: Follower) =>
    stat.isAttribute && scale.skill !== null && minimum > valueOf(scale.skill)
      ? [[{ text: `Needs ${statAt(scale.skill).name} ${minimum}` }]]
      : [];
</script>

<Head
  title={titled(stat.name)}
  description={described(`${stat.name}. ${data.opening}`)}
  path="/character/{stat.address}"
/>

{#snippet what()}<a href="/character">{stat.isAttribute ? "Attribute" : "Skill"}</a>{/snippet}
{#snippet after()}<YourCharacter {stats} />{/snippet}
{#snippet side()}
  {#if raises.length > 0 || trainers.length > 0}
    <Part id="bonuses" title="Bonuses">
      <Rows>
        {#each trainers as { address, name, look, price } (address)}
          <ListRow
            {name}
            href="/people/{address}"
            {look}
            value={price === null ? null : `${price}`}
            unit="Diyuul"
            lines={[[{ text: "Trains you" }]]}
          />
        {/each}
        {#each raises as { href, name, look, points, scale, time, way } (href)}
          <ListRow
            {name}
            {href}
            look={look ?? ""}
            value="+{grownTo(points, scale ? shareFor(scale) : { times: 1, plus: 0 })}"
            lines={[...(time ? [[{ text: time }]] : []), [{ text: way }]]}
          />
        {/each}
      </Rows>
    </Part>
  {/if}
{/snippet}
{#snippet list(own: readonly Follower[])}
  <Rows>
    {#each own as each (each.address)}
      <ListRow
        name={each.name}
        href="/items/{each.address}"
        look={each.look ?? ""}
        value={numberOf(each)}
        unit={each.isWeapon ? "damage" : "armor"}
        lines={[...lacking(each), [{ text: each.way }]]}
      />
    {/each}
  </Rows>
{/snippet}
{#snippet below()}
  {#if followers.length > 0}
    <Part id="gear" title={gear}>
      {#each levels as [level, own] (level)}
        {#if levels.length === 1 || stat.isAttribute}
          {@render list(own.slice(0, FEW))}
          {#if own.length > FEW}
            <More title="{own.length - FEW} more">{@render list(own.slice(FEW))}</More>
          {/if}
        {:else}
          <Part level="h3" title={level === 0 ? "No requirement" : `${stat.name} ${level}`}>
            {@render list(own)}
          </Part>
        {/if}
      {/each}
    </Part>
  {/if}
{/snippet}

<Banner
  name={stat.name}
  opening={[{ text: data.opening }]}
  icon={stat.icon ? iconUrl(stat.icon) : undefined}
  isRing
  {what}
  {after}
/>
<Page side={raises.length > 0 || trainers.length > 0 ? side : undefined} {below}>
  {#if changes.length > 0}
    <Part id="changes" title={changed}>
      {#if next}<p class="next"><Pieces pieces={linked(next, gearIn(followers))} /></p>{/if}
      <Table
        title={stat.name}
        columns={changes.map(({ name }) => ({ label: name }))}
        groups={[{ id: "points", rows }]}
        chosen="points-{now}"
        isShort
      />
      {#if data.note}<p class="note">{data.note}</p>{/if}
    </Part>
  {/if}
</Page>

<style>
  .next {
    margin-bottom: var(--space-3);
    font-weight: 800;
  }
  .note {
    margin-top: var(--space-2);
    color: var(--ink-soft);
    font-size: var(--text-small);
  }
</style>
