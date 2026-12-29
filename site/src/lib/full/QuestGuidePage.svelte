<script lang="ts">
  import { afterNavigate, replaceState } from "$app/navigation";
  import { onMount, tick } from "svelte";
  import Head from "#lib/components/Head.svelte";
  import { game, titled } from "#lib/build.ts";
  import Facts from "./Facts.svelte";
  import { openFold } from "./folds.ts";
  import Groups from "./Groups.svelte";
  import { inOne, textOf } from "./links.ts";
  import ListRow from "./ListRow.svelte";
  import { toMap } from "./mapover.ts";
  import { toRow } from "./torow.ts";
  import More from "./More.svelte";
  import Page from "./Page.svelte";
  import Opening from "./Opening.svelte";
  import Part from "./Part.svelte";
  import { figureOf, viewOf } from "./photos.ts";
  import Pieces from "./Pieces.svelte";
  import type { WayGuide } from "./questguides.server.ts";
  import type { questAt } from "./quests.server.ts";
  import QuestTrack from "./QuestTrack.svelte";
  import Rows from "./Rows.svelte";
  import Scene from "./Scene.svelte";
  import SpotMap from "./SpotMap.svelte";
  import Table from "./Table.svelte";
  import Title from "./Title.svelte";
  import { labelsOf } from "#lib/map/numbers.ts";
  import { marksOf } from "./track.ts";

  type Data = ReturnType<typeof questAt> & {
    names: { name: string; x: number; y: number }[];
    achievements: string | null;
  };
  const { data, guide }: { data: Data; guide: WayGuide } = $props();

  const path = $derived(`/quests/${data.address}`);

  /** The ending that the reader has chosen. The address keeps it. */
  let ending = $state<string>();
  const endings = $derived(guide.endings.rows);
  const picked = $derived(endings.find(({ id }) => id === ending));
  const ids = $derived(endings.map(({ id }) => id));

  let map = $state<SpotMap>();
  /** The label that the map shows, such as `3` or `3a`. */
  let chosen = $state<string>();
  /** Whether scripts run, so that the numbers of the steps can move the map. */
  let ready = $state(false);
  let isLost = $state(false);
  onMount(() => (ready = true));

  /** With an ending, the map shows only the spots on the way to it. */
  const marks = $derived(marksOf(guide.steps, ids, ending));
  const shown = $derived(
    chosen === undefined
      ? undefined
      : marks.pins.find(({ label }) => labelsOf(label).includes(chosen!)),
  );
  const labels = $derived(new Set(marks.pins.flatMap(({ label }) => labelsOf(label))));
  const count = $derived(data.groups.reduce((sum, { cards }) => sum + cards.length, 0));
  /** Few people stand beside the end of the text, because a row of their own would be nearly empty. */
  const isAside = $derived(count > 0 && count < 4);
  const toneOf = (id: string) => `var(--ending-${ids.indexOf(id) + 1})`;

  /** Chooses the ending that an address names, or opens what is folded there. */
  async function follow(id: string) {
    const isFolded = ending !== undefined;
    ending = ids.find((each) => each === id);
    // What another ending needs only stands on the page once no ending is chosen.
    await tick();
    openFold(id);
    if (isFolded && ending === undefined && id) document.getElementById(id)?.scrollIntoView();
  }
  afterNavigate(({ to, shallow }) => {
    if (!shallow) follow(to?.url.hash.slice(1) ?? "");
  });
  /** Shows the way to one ending from its first step on, or leads back to all of them. */
  async function pick(id: string | undefined) {
    ending = id === ending ? undefined : id;
    const { pathname, search } = location;
    // eslint-disable-next-line svelte/no-navigation-without-resolve -- the page stays the same
    replaceState(ending === undefined ? `${pathname}${search}` : `#${ending}`, {});
    await tick();
    const part = document.getElementById(ending === undefined ? "endings" : "steps");
    if (!part) return;
    part.scrollIntoView();
    // The keyboard goes on from there and not from the table.
    part.tabIndex = -1;
    part.focus({ preventScroll: true });
  }

  const idOf = (label: string) => (/^\d+$/.test(label) ? `step-${label}` : `spot-${label}`);
  async function show(label: string) {
    chosen = label;
    await toMap();
    map?.go(label);
  }
  /** A pin of several steps leads to the next of them with each press. */
  function toStep(pin: string) {
    const labels = labelsOf(pin);
    const label = labels[(labels.indexOf(chosen ?? "") + 1) % labels.length]!;
    chosen = label;
    map?.go(label);
    void toRow(idOf(label));
  }
</script>

<Head
  title={titled(
    endings.length > 2 ? `${data.name}: all ${endings.length} endings` : `${data.name} walkthrough`,
  )}
  description="Walkthrough for the quest {data.name} in {game}. {textOf(inOne(guide.intro))}"
  {path}
/>

<!-- A link to another part of the same page. -->
<svelte:window onhashchange={() => follow(location.hash.slice(1))} />

{#snippet spotMap()}
  <SpotMap
    bind:this={map}
    bind:isLost
    href={data.worldMap}
    pins={marks.pins}
    dots={marks.dots}
    ways={marks.ways}
    insides={guide.insides}
    isShared
    names={data.names}
    ground={guide.ground}
    hrefOf={(label) => `#${idOf(labelsOf(label)[0]!)}`}
    onPick={toStep}
  />
{/snippet}

{#snippet kind()}{data.where ? `Quest ${data.where}` : "Quest"}{/snippet}
{#snippet above()}
  <Opening pieces={inOne(guide.intro)} unconfirmed={data.unconfirmed} />
  <Facts
    facts={guide.glance.map(({ label, pieces }) => ({ label: label ?? "", value: pieces }))}
    isWide
  />
  {#if endings.length > 0}
    <Part id="endings" title="Endings">
      <Table
        title="Ending"
        columns={guide.endings.columns.map((column) => ({ ...column, isText: true }))}
        groups={[
          {
            id: "all-endings",
            rows: endings.map(({ id, name, icon, cells }) => ({
              id,
              name,
              href: `#${id}`,
              tone: toneOf(id),
              ...(icon ? { look: { src: icon, isMedal: true as const } } : {}),
              cells: cells.map((cell) => ({ text: cell ?? "" })),
            })),
          },
        ]}
        chosen={ending}
        onPick={pick}
      />
      {@render notes()}
    </Part>
  {:else}
    <div>{@render notes()}</div>
  {/if}
{/snippet}
{#snippet notes()}
  {#each guide.shared as pieces, at (at)}<p class="note"><Pieces {pieces} /></p>{/each}
  {#if guide.when.length > 0}
    <p class="note soft">
      {guide.when.join(" ")}
      {#if ready}Choose an ending to see only its steps.{/if}
    </p>
  {/if}
  {#if data.achievements}
    <p class="note" id="achievements">
      The Demo has seven more <a href={data.achievements}>achievements</a>.
    </p>
  {/if}
{/snippet}
{#snippet few()}
  {#each data.groups as { id: group, title, cards } (group)}
    <Part id={group} {title}>
      <Rows>
        {#each cards as { id, name, href, line, picture, isCutout, kind } (id)}
          <ListRow
            {name}
            {href}
            look={isCutout
              ? figureOf(kind === "creatures" ? "creature" : "person", picture)
              : (viewOf(picture) ?? "")}
            lines={line ? [[{ text: line }]] : []}
          />
        {/each}
      </Rows>
    </Part>
  {/each}
{/snippet}
{#snippet many()}<Groups groups={data.groups} />{/snippet}

<div class="quest">
  <Scene picture={data.scene} position="50% {50 + 100 * (data.scene?.sky ?? 0)}%">
    <Title name={data.name} {kind} />
  </Scene>
  <Page
    {above}
    map={marks.pins.length > 0 ? spotMap : undefined}
    label="Where the steps of {data.name} are"
    chosen={shown && chosen ? { id: idOf(chosen), name: `${chosen}. ${shown.name}` } : undefined}
    side={isAside ? few : undefined}
    isMapKept
    below={count > 3 ? many : undefined}
  >
    <Part id="steps" title="Walkthrough">
      {#if picked}
        <div class="picked" style:--tone={toneOf(picked.id)}>
          <strong>{picked.name}</strong>
          <button type="button" class="link" onclick={() => pick(undefined)}>All endings</button>
        </div>
      {/if}
      <QuestTrack
        parts={guide.steps}
        endings={ids}
        all={endings}
        {ending}
        {chosen}
        shown={labels}
        onShow={ready && !isLost ? show : undefined}
      />
    </Part>
    {#if guide.problems.length > 0}
      <Part id="problems" title="Problems">
        {#each guide.problems as { id, name, texts } (name)}
          <div class="fold" {id}>
            <More title={name}><Pieces pieces={inOne(texts.map(({ pieces }) => pieces))} /></More>
          </div>
        {/each}
      </Part>
    {/if}
    {#if guide.changes.length > 0}
      <Part id="changes" title="Permanent changes">
        {#each guide.changes as pieces, at (at)}<p class="note"><Pieces {pieces} /></p>{/each}
      </Part>
    {/if}
  </Page>
</div>

<style>
  .quest {
    /* The guide of the Demo gives the plants the same colors. */
    --ending-1: var(--tone-blossom);
    --ending-2: var(--tone-flower);
    --ending-3: var(--tone-vine);
    --ending-4: var(--tone-door);
    --ending-5: var(--tone-creature);
    --ending-6: var(--tone-plant);
  }
  .note:not(:first-child) {
    margin-top: var(--space-2);
  }
  .soft {
    color: var(--ink-soft);
  }
  /* The chosen ending stays in view while the reader follows it. */
  .picked {
    position: sticky;
    top: var(--header);
    z-index: 3;
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: var(--space-3);
    margin-bottom: var(--space-3);
    /* The rough edge of the header hangs over it. */
    padding: var(--space-2) var(--space-3) 0;
    border-left: 0.375rem solid var(--tone);
    background: var(--lit);
  }
  .picked strong {
    font: 700 var(--title-4) / 1.1 var(--display);
  }
  /* A step that an address names stands below it. */
  .quest:has(.picked) :global([id^="step-"]) {
    scroll-margin-top: 3rem;
  }
  .picked button {
    flex: none;
  }
</style>
