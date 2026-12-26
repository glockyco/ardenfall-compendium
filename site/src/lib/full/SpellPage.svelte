<script lang="ts">
  import type { PageData } from "../../routes/(full)/spells/[address]/$types.js";
  import Head from "#lib/components/Head.svelte";
  import { described, hasGuide, titled } from "#lib/build.ts";
  import { rulesPath } from "#lib/site.ts";
  import Cards from "./Cards.svelte";
  import CastPage from "./CastPage.svelte";
  import Growth from "./Growth.svelte";
  import { textOf } from "./links.ts";
  import More from "./More.svelte";
  import Opening from "./Opening.svelte";
  import Part from "./Part.svelte";
  import Pieces from "./Pieces.svelte";
  import SpellBand from "./SpellBand.svelte";
  import Title from "./Title.svelte";
  import Versions from "./Versions.svelte";

  const { data }: { data: PageData } = $props();
  const sure = $derived(data.rows.filter(({ unconfirmed }) => !unconfirmed));
  const marks = $derived(new Map(data.rows.map((row) => [row.id, row])));
  const groupsOf = (which: "sure" | "unsure") =>
    data.parts.flatMap((part) => (part[which].length > 0 ? [{ part, list: part[which] }] : []));
  const groups = $derived(groupsOf("sure"));
  const unsure = $derived(groupsOf("unsure"));
  const all = $derived(groups.flatMap(({ list }) => list));
  /** Intelligence is Intellect in the full game. */
  const attribute = $derived(hasGuide ? "Intelligence" : "Intellect");
</script>

<Head
  title={titled(data.name)}
  description={described(
    `${data.name} (${data.skill ?? "Spell"}). ${textOf(data.openings[0]!.pieces)}`,
  )}
  path="/spells/{data.address}"
/>

{#snippet kind()}
  {#if data.skill}<a href={data.school}>{data.skill}</a>{/if}
{/snippet}
{#snippet does()}
  <Opening unconfirmed={data.unconfirmed}>
    {#each data.openings as { button, pieces } (button)}
      <p>
        {#if button}<b>{button}:</b>{/if}
        <Pieces {pieces} />
      </p>
    {/each}
  </Opening>
{/snippet}
{#snippet top()}
  <SpellBand
    name={data.name}
    picture={data.picture}
    clip={data.clip}
    icon={data.icon}
    figure={data.creature?.figure}
  >
    {#snippet title()}<Title name={data.name} {kind} />{/snippet}
    {@render does()}
  </SpellBand>
{/snippet}

{#snippet others()}
  {#if data.others.length > 0}
    <Part id="others" title="Other {data.skill ?? 'spells'}">
      <Cards items={data.others} isFlat />
    </Part>
  {/if}
{/snippet}

<CastPage
  name={data.name}
  rows={data.rows}
  first={sure.length > 0 ? sure : data.rows}
  names={data.names}
  worldMap={data.worldMap}
  isTextWide
  {top}
  below={others}
>
  {#snippet children(chosen, show)}
    <Part id="versions" title="Versions">
      {#if data.isGrowing && data.skill}
        <p class="for">
          For {attribute} 5 and the {data.skill} each version needs.
        </p>
      {/if}
      {#if groups.length > 0}
        <Versions {groups} {marks} {chosen} onShow={show} />
      {/if}
      {#if data.isGrowing && data.skill && all[0]!.measures.length > 0}
        <More title="Numbers at {data.skill} 100">
          <Growth list={all} {attribute} skill={data.skill} />
        </More>
      {/if}
      {#if unsure.length > 0}
        {#if groups.length > 0}
          <More title="{unsure.flatMap(({ list }) => list).length} unconfirmed">
            <Versions groups={unsure} {marks} {chosen} onShow={show} />
          </More>
        {:else}<Versions groups={unsure} {marks} {chosen} onShow={show} />{/if}
      {/if}
      {#if data.strength}
        <p class="note">
          {data.strength}
          {#if hasGuide && !/don't change this/.test(data.strength)}<a href="{rulesPath}#skills">
              Attributes and skills
            </a>{/if}
        </p>
      {/if}
    </Part>
  {/snippet}
</CastPage>

<style>
  .for {
    margin-bottom: var(--space-3);
  }
  .note {
    max-width: 46rem;
    margin-top: var(--space-3);
    color: var(--ink-soft);
    font-size: var(--text-small);
  }
</style>
