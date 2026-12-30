<script lang="ts">
  import type { PageData } from "../../../routes/(full)/character/[address]/$types.js";
  import Head from "#lib/components/Head.svelte";
  import { character, game, isDemo, titled } from "#lib/build.ts";
  import Banner from "../Banner.svelte";
  import ListRow from "../ListRow.svelte";
  import More from "../More.svelte";
  import Page from "../Page.svelte";
  import Part from "../Part.svelte";
  import Sneaking from "../mechanics/Sneaking.svelte";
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
    movementOf,
    pointsOf,
    shareAt,
  } from "./changes.ts";
  import {
    isOwn,
    learnedFor,
    levelOf,
    shareFor,
    startOf,
    statAt,
    statsOf,
    valueOf,
  } from "./learned.svelte.ts";
  import { gearIn, isSure, nextOf } from "./next.ts";
  import { inFront } from "#lib/guide/mechanics.ts";
  import { ruleUrl, skillRules } from "../statlinks.ts";
  import { linked } from "../links.ts";
  import Pieces from "../Pieces.svelte";
  import { higherStart, together } from "./starts.ts";
  import type { Follower } from "./stats.server.ts";
  import { lockChance } from "../../../../../pipeline/src/rules/scaling.ts";
  import { and, kept } from "../words.ts";
  import { grownTo } from "../../../../../pipeline/src/rules/scaling.ts";
  import YourCharacter from "./YourCharacter.svelte";

  const { data }: { data: PageData } = $props();
  const { stat, followers, raises, trainers, locks, checks, locked, begun } = $derived(data);
  const now = $derived(valueOf(stat.id));
  const FEW = 9;
  const rule = $derived(skillRules[stat.id]);

  const at = $derived(shareAt(stat, character, learnedFor));
  const changes = $derived(changesOf(data, character, at, valueOf, levelOf()));
  /** What it opens stands above the table already. */
  const next = $derived(nextOf({ ...data, checks: [] }, changes, now, character, at));
  const rows = $derived(
    pointsOf(data, now, character.most.skill).map((points): TableRow => ({
      id: `points-${points}`,
      name: `${points}`,
      note: points === now ? (isOwn([stat.id]) ? "you" : "start") : null,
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
        ...(data.ware ? [character.trade] : []),
        ...(data.pocket ? [character.pockets] : []),
        ...movementOf(stat, character),
      ].flatMap(({ skill, attribute }) => [skill, attribute ?? []].flat()),
    ]),
  ]);
  const starts = $derived(stat.isAttribute ? higherStart(stat.id, now, character, valueOf) : null);
  const numberOf = ({ number, scale }: Follower) =>
    number === null ? null : reached(number, scale, (one) => at(one, now));

  /**
   * What a player gets for sure first. For an attribute the strongest of it, and for a skill by the level that they
   * need. The spells of an attribute stand on the pages of their schools.
   */
  const sorted = $derived(
    stat.isAttribute
      ? followers
          .filter(({ scale: { curve } }) => curve !== "slate" && curve !== "spell")
          .toSorted(
            (a, b) =>
              Number(isSure(b)) - Number(isSure(a)) || Number(numberOf(b)) - Number(numberOf(a)),
          ) // prettier-ignore
          // The attribute raises all versions of an item alike.
          .filter(
            ({ address }, at, all) => all.findIndex((each) => each.address === address) === at,
          )
      : followers,
  );
  const levels = $derived([
    ...Map.groupBy(sorted, ({ minimum }) =>
      stat.isAttribute || minimum <= stat.start ? 0 : minimum,
    ),
  ]);
  const titleOf = (names: readonly string[]) => and([...new Set(names)]).replace(/^./, (first) => first.toUpperCase()); // prettier-ignore
  const kinds = $derived([...Map.groupBy(sorted, ({ kind }) => kind)]);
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
      ...(data.pocket ? ["pickpocketing"] : []),
      ...(data.ware ? ["prices"] : []),
      ...(movementOf(stat, character).length > 0 ? ["movement"] : []),
      ...derivedOf(stat, character).map(({ name }) => name),
    ]),
  );
  /** With what chance a lockpick opens a lock of this level for the reader. */
  function chanceOf(name: string): string {
    const { attribute, skill } = character.locks;
    const level = locks.find((each) => each.name === name)!;
    const { real } = lockChance(character.locks, level, valueOf(skill), attribute === null ? 0 : valueOf(attribute)); // prettier-ignore
    return `${Math.round(real * 100)}%`;
  }
  const hasBonuses = $derived(raises.length > 0 || trainers.length > 0);
  const hasMain = $derived(checks.length > 0 || locked.length > 0 || changes.length > 0);
  const hasGear = $derived(sorted.length > 0 || begun.length > 0);
  /** What it opens stands first and the table beside it, so that both columns are full. */
  const isTableBeside = $derived((checks.length > 0 || locked.length > 0) && changes.length > 0);
  /** So much gear fits beside the table with the bonuses above it. */
  const SHORT = 8;
  const isGearBeside = $derived(
    hasMain &&
      !isTableBeside &&
      hasGear &&
      raises.length + trainers.length + sorted.length + begun.length <= SHORT,
  );

  /** Why a weapon does so little for this reader. On the page of its skill, the groups say it. */
  const lacking = ({ minimum, scale }: Follower) =>
    stat.isAttribute && scale.skill !== null && minimum > valueOf(scale.skill)
      ? [[{ text: `Needs ${statAt(scale.skill).name} ${minimum}` }]]
      : [];
</script>

<Head
  title={titled(stat.name)}
  description={data.opening.replace(stat.name, `${stat.name} in ${game}`)}
  path="/character/{stat.address}"
/>

{#snippet what()}<a href="/character">{stat.isAttribute ? "Attribute" : "Skill"}</a>{/snippet}
{#snippet after()}<YourCharacter {stats} />{/snippet}
{#snippet bonuses()}
  {#if hasBonuses}
    <Part id="bonuses" title="Bonuses">
      <Rows>
        {#each trainers as { address, name, look, price, upTo } (address)}
          <ListRow
            {name}
            href="/people/{address}"
            {look}
            lines={[
              [
                {
                  text: `Trains ${stat.name} up to ${upTo}${price === null ? "" : `, for up to ${price} Diyuul per point`}`,
                },
              ],
            ]}
          />
        {/each}
        {@render raising(raises.slice(0, FEW))}
      </Rows>
      {#if raises.length > FEW}
        <More count={raises.length - FEW} title="{raises.length - FEW} more">
          <Rows>{@render raising(raises.slice(FEW))}</Rows>
        </More>
      {/if}
    </Part>
  {/if}
{/snippet}
{#snippet raising(some: typeof raises)}
  {#each some as { href, name, look, points, scale, time, way } (href)}
    <ListRow
      {name}
      {href}
      look={look ?? ""}
      value="+{grownTo(points, scale ? shareFor(scale) : { times: 1, plus: 0 })}"
      lines={[...(time ? [[{ text: time }]] : []), way]}
    />
  {/each}
{/snippet}
{#snippet checking(some: typeof checks)}
  <Rows>
    {#each some as { id, name, href, look, lines, points } (id)}
      <ListRow {name} {href} look={look ?? ""} value={String(points)} {lines} />
    {/each}
  </Rows>
{/snippet}
{#snippet locking(some: typeof locked)}
  <Rows>
    {#each some as { id, name, href, look, level, isCrime, lines } (id)}
      <ListRow
        {name}
        {href}
        {look}
        value={chanceOf(level)}
        unit="chance"
        {lines}
        tags={isCrime ? [{ text: "Crime", isCrime }] : []}
      />
    {/each}
  </Rows>
{/snippet}
{#snippet list(own: readonly Follower[])}
  <Rows>
    {#each own as each (each.href)}
      <ListRow
        name={each.name}
        href={each.href}
        look={each.look ?? ""}
        value={numberOf(each)}
        unit={each.isWeapon ? "damage" : "armor"}
        lines={[...lacking(each), each.way]}
      />
    {/each}
  </Rows>
{/snippet}
{#snippet growth()}
  {#if changes.length > 0}
    <Part id="changes" title={changed}>
      {#each together([next, starts]) as line (line)}
        <p class="next"><Pieces pieces={linked(line, gearIn(data))} /></p>
      {/each}
      <p class="rise"><Pieces pieces={[{ text: data.rises.join(" ") }]} /></p>
      <Table
        title={stat.name}
        columns={changes.map(({ name, href }) => ({ label: name, href }))}
        groups={[{ id: "points", rows }]}
        chosen="points-{now}"
        isShort
      />
      {#if data.note}<p class="note"><Pieces pieces={data.note} /></p>{/if}
      {#if rule}<p class="note">
          <a href={ruleUrl(rule[0])}>{rule[1]}</a>
        </p>{/if}
    </Part>
  {/if}
{/snippet}
{#snippet beside()}{@render bonuses()}{@render using()}{/snippet}
{#snippet using()}
  {#if begun.length > 0}
    <Part id="skills" title="Starting skills">
      <Rows>
        {#each begun as { id, href, name, look } (id)}
          <ListRow {name} {href} {look} value={`${startOf(id)}`} />
        {/each}
      </Rows>
    </Part>
  {/if}
  {#if sorted.length > 0}
    <Part id="gear" title={gear}>
      {#each levels as [level, own] (level)}
        {#if levels.length === 1 || stat.isAttribute}
          {@render list(own.slice(0, FEW))}
          {#if own.length > FEW}
            <More count={own.length - FEW} title="{own.length - FEW} more">
              {@render list(own.slice(FEW))}
            </More>
          {/if}
        {:else}
          <Part level="h3" title={level === 0 ? "No skill" : `${stat.name} ${level}`}>
            {@render list(own)}
          </Part>
        {/if}
      {/each}
    </Part>
  {/if}
{/snippet}

<Banner
  name={stat.name}
  opening={[{ text: data.opening }, ...(data.bows ? [{ text: " " }, ...data.bows] : [])]}
  icon={stat.icon ? iconUrl(stat.icon) : undefined}
  isRing
  {what}
  {after}
/>
<Page
  side={isTableBeside
    ? growth
    : isGearBeside
      ? beside
      : hasMain && hasBonuses
        ? bonuses
        : undefined}
  below={isGearBeside ? undefined : using}
>
  {#if stat.id === "stealth"}
    <Part id="sneaking" title="Sneaking">
      {#if isDemo}
        <Sneaking />
        <p class="note">{kept(inFront)}</p>
      {/if}
      <p class="note">
        <a href={ruleUrl("sneaking")}>How sneaking works</a>
      </p>
      <p class="note"><a href={ruleUrl("unnoticed")}>Attacks from hiding</a></p>
    </Part>
    {#if isDemo}
      <Part id="quiet" title="Items and spells">
        <Rows>
          {#each data.quiet as { href, name, look, lines } (href)}
            <ListRow {name} {href} look={look ?? ""} {lines} />
          {/each}
        </Rows>
      </Part>
    {/if}
  {/if}
  {#if !hasMain}
    {@render bonuses()}
    <Part id="points" title="Skill points"><p class="rise">{data.rises.join(" ")}</p></Part>
  {/if}
  {#if checks.length > 0}
    <Part id="checks" title="{stat.name} checks">
      {@render checking(checks.slice(0, FEW))}
      {#if checks.length > FEW}
        <More count={checks.length - FEW} title="{checks.length - FEW} more">
          {@render checking(checks.slice(FEW))}
        </More>
      {/if}
    </Part>
  {/if}
  {#if locked.length > 0}
    <Part id="locks" title="Locks">
      {#each locks as { name } (name)}
        {@const own = locked.filter(({ level }) => level === name)}
        <Part level="h3" title={name}>
          {@render locking(own.slice(0, FEW))}
          {#if own.length > FEW}
            <More count={own.length - FEW} title="{own.length - FEW} more">
              {@render locking(own.slice(FEW))}
            </More>
          {/if}
        </Part>
      {/each}
    </Part>
  {/if}
  {#if isTableBeside}{@render bonuses()}{:else}{@render growth()}{/if}
</Page>

<style>
  .next {
    margin-bottom: var(--space-1);
    font-weight: 800;
  }
  .rise {
    max-width: 42rem;
    margin-bottom: var(--space-3);
    color: var(--ink-soft);
  }
  .note {
    margin-top: var(--space-2);
    color: var(--ink-soft);
    font-size: var(--text-small);
  }
</style>
