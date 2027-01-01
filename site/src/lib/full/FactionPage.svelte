<script lang="ts">
  import type { PageData } from "../../routes/(full)/factions/[address]/$types.js";
  import Head from "#lib/components/Head.svelte";
  import { game } from "#lib/build.ts";
  import ChangeRows from "./ChangeRows.svelte";
  import Face from "./Face.svelte";
  import { linked } from "./links.ts";
  import ListRow from "./ListRow.svelte";
  import LoreNotes from "./LoreNotes.svelte";
  import Members from "./Members.svelte";
  import Opening from "./Opening.svelte";
  import Page from "./Page.svelte";
  import Part from "./Part.svelte";
  import PictureLines from "./PictureLines.svelte";
  import Pieces from "./Pieces.svelte";
  import ReputationSteps from "./ReputationSteps.svelte";
  import Rows from "./Rows.svelte";
  import Scene from "./Scene.svelte";
  import Title from "./Title.svelte";
  import { and } from "./words.ts";

  const { data }: { data: PageData } = $props();
  /** So many merchants show their faces before the sentence that names all of them. */
  const FACES = 3;
</script>

<Head
  title={`${data.name} reputation`}
  description="Quests, replies and other actions that raise or lower your reputation with {data.name} in {game}."
  path="/factions/{data.address}"
/>

<Scene
  picture={data.scene?.picture}
  position="50% {50 + 100 * (data.scene?.picture.sky ?? 0)}%"
  alt={data.scene?.place ?? ""}
>
  <Title name={data.name} emblem={data.icon}>
    {#snippet kind()}<span><Pieces pieces={data.kind} /></span>{/snippet}
  </Title>
</Scene>

{#snippet top()}
  <Opening pieces={data.about.text}>
    {#if data.about.by.length > 0}
      <p class="by">Said by <Pieces pieces={data.about.by} />.</p>
    {/if}
  </Opening>
{/snippet}
{#snippet effects()}
  {#if data.gains.length + data.merchants.length > 0}
    <Part id="gains" title="A good reputation">
      {#if data.merchants.length > 0}
        <div class="merchants">
          <span class="faces">
            {#each data.merchants.slice(0, FACES) as { href, picture } (href)}<Face
                {picture}
              />{/each}
          </span>
          <p>
            Lower prices from <Pieces
              pieces={linked(and(data.merchants.map(({ name }) => name)), data.merchants)}
            />.
          </p>
        </div>
      {/if}
      {#if data.gains.length > 0}<ReputationSteps steps={data.gains} />{/if}
    </Part>
  {/if}
  {#if data.losses.length > 0}
    <Part id="losses" title="A bad reputation"><ReputationSteps steps={data.losses} /></Part>
  {/if}
{/snippet}
{#snippet rest()}
  {#if data.pictures.length > 0}
    <Part id="pictures" title="Pictures">
      <PictureLines pictures={data.pictures} isLed={false} />
    </Part>
  {/if}
  <Members members={data.members} />
  <LoreNotes notes={data.lore} story={data.story} />
  {#if data.namedBy.length > 0}
    <Part id="read" title="Books and items that mention {data.name}">
      <Rows>
        {#each data.namedBy as { name, href, look, line } (href)}
          <ListRow {name} {href} look={look ?? ""} lines={[[{ text: line }]]} />
        {/each}
      </Rows>
    </Part>
  {/if}
{/snippet}

<Page
  above={data.about.text.length > 0 ? top : undefined}
  side={data.gains.length + data.merchants.length + data.losses.length > 0 ? effects : undefined}
  below={rest}
>
  <Part id="raises" title="Reputation gains">
    <ChangeRows changes={data.raises} />
    {#if data.reach}<p>{data.reach}</p>{/if}
  </Part>
  {#if data.lowers.length > 0}
    <Part id="lowers" title="Reputation losses"><ChangeRows changes={data.lowers} /></Part>
  {/if}
  <p class="more"><a href="/factions#people">More about reputation</a></p>
</Page>

<style>
  .by {
    color: var(--ink-soft);
    font: var(--font-small);
  }
  .merchants {
    display: flex;
    align-items: center;
    gap: var(--space-2);
    font: var(--font-text);
  }
  .merchants + :global(ul) {
    margin-top: var(--space-4);
  }
  .faces {
    display: flex;
    flex: none;
  }
  .faces > :global(* + *) {
    margin-left: -1rem;
  }
  .more {
    margin-top: var(--space-4);
  }
</style>
