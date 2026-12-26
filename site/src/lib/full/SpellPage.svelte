<script lang="ts">
  import type { PageData } from "../../routes/(full)/spells/[address]/$types.js";
  import Head from "#lib/components/Head.svelte";
  import { described, hasGuide, titled } from "#lib/build.ts";
  import { rulesPath } from "#lib/site.ts";
  import CastPage from "./CastPage.svelte";
  import CreatureHero from "./CreatureHero.svelte";
  import Front from "./Front.svelte";
  import { textOf } from "./links.ts";
  import More from "./More.svelte";
  import Opening from "./Opening.svelte";
  import Part from "./Part.svelte";
  import Pieces from "./Pieces.svelte";
  import Strengths from "./Strengths.svelte";
  import Title from "./Title.svelte";

  const { data }: { data: PageData } = $props();
  const sure = $derived(data.rows.filter(({ unconfirmed }) => !unconfirmed));
  const marks = $derived(new Map(data.rows.map((row) => [row.id, row])));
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
{#snippet summoned()}
  <CreatureHero
    name={data.name}
    opening={data.openings[0]!.pieces}
    unconfirmed={data.unconfirmed}
    figure={data.creature!.figure!}
    scene={undefined}
    glance={data.creature!.glance}
    {kind}
  />
{/snippet}

{#snippet front()}
  <Front picture={data.stave} icon={data.icon}>
    {#snippet title()}<Title name={data.name} {kind} />{/snippet}
    <Opening unconfirmed={data.unconfirmed}>
      {#each data.openings as { button, pieces } (button)}
        <p>
          {#if button}<b>{button}:</b>{/if}
          <Pieces {pieces} />
        </p>
      {/each}
    </Opening>
  </Front>
{/snippet}

<CastPage
  name={data.name}
  rows={data.rows}
  first={sure.length > 0 ? sure : data.rows}
  names={data.names}
  worldMap={data.worldMap}
  isTextWide
  top={data.creature?.figure ? summoned : front}
>
  {#snippet children(chosen, show)}
    {#each data.parts as { id, title, sure, unsure } (id)}
      <Part {id} {title}>
        {#if id === "scrolls"}<p class="soft">Scrolls need no skill and work once.</p>{/if}
        {#if sure.length > 0}
          <Strengths list={sure} skill={data.skill} {marks} {chosen} onShow={show} />
        {/if}
        {#if unsure.length > 0}
          {#if sure.length > 0 || !data.unconfirmed}
            <More title="{unsure.length} unconfirmed">
              <Strengths list={unsure} skill={data.skill} {marks} {chosen} onShow={show} />
            </More>
          {:else}<Strengths list={unsure} skill={data.skill} {marks} {chosen} onShow={show} />{/if}
        {/if}
      </Part>
    {/each}
    {#if data.strength}
      <p class="note">
        {data.strength}
        {#if hasGuide && !/don't change this/.test(data.strength)}<a href="{rulesPath}#skills">
            Attributes and skills
          </a>{/if}
      </p>
    {/if}
  {/snippet}
</CastPage>

<style>
  .soft {
    margin-bottom: var(--space-1);
    color: var(--ink-soft);
  }
  .note {
    max-width: 46rem;
    margin-top: var(--space-5);
    color: var(--ink-soft);
  }
</style>
