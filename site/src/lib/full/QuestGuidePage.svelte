<script lang="ts">
  import { afterNavigate, replaceState } from "$app/navigation";
  import { onMount, tick } from "svelte";
  import Head from "#lib/components/Head.svelte";
  import { game, titled } from "#lib/build.ts";
  import Facts from "./Facts.svelte";
  import { openFold } from "./folds.ts";
  import Groups from "./Groups.svelte";
  import { inOne, type Piece, textOf } from "./links.ts";
  import ListRow from "./ListRow.svelte";
  import { toMap } from "./mapover.ts";
  import { toRow } from "./torow.ts";
  import More from "./More.svelte";
  import Page from "./Page.svelte";
  import Opening from "./Opening.svelte";
  import Part from "./Part.svelte";
  import { figureOf, viewOf } from "./photos.ts";
  import Pieces from "./Pieces.svelte";
  import type { WayGuide, WayPart } from "./questguides.server.ts";
  import type { questAt } from "./quests.server.ts";
  import QuestTrack from "./QuestTrack.svelte";
  import Rows from "./Rows.svelte";
  import Scene from "./Scene.svelte";
  import SpotMap from "./SpotMap.svelte";
  import Table from "./Table.svelte";
  import Tick from "./Tick.svelte";
  import Title from "./Title.svelte";
  import { labelsOf } from "#lib/map/numbers.ts";
  import { marksOf } from "./track.ts";

  type Data = ReturnType<typeof questAt> & {
    names: { name: string; x: number; y: number }[];
    awards: Piece[] | null;
  };
  const { data, guide }: { data: Data; guide: WayGuide } = $props();

  const path = $derived(`/quests/${data.address}`);

  /** The ending that the reader has chosen. The address keeps it. */
  let ending = $state<string>();
  const endings = $derived(guide.endings.rows);
  const picked = $derived(endings.find(({ id }) => id === ending));
  const ids = $derived(endings.map(({ id }) => id));
  const hasMedals = $derived(endings.some(({ icon }) => icon));

  let isAsked = $state(false);
  /**
   * Whether the page tells how the quest can end. Until a reader asks for it, only the way is there. A tick at "Done"
   * doesn't ask, because whoever knows one ending may want to play the others.
   */
  const isTold = $derived(isAsked || ending !== undefined || endings.length === 0);
  /** The endings begin where the reader stands, so the page must not move under them. */
  const tell = () => (isAsked = true);

  /** What the quest gives in every ending stands with the facts, because the text about the endings is closed. */
  const reward = $derived(
    endings.length === 0
      ? []
      : data.pay.flatMap(({ name, href }, at) => [
          ...(at > 0 ? [{ text: ", " }] : []),
          { text: name, ...(href ? { href } : {}) },
        ]),
  );
  const facts = $derived([
    ...guide.glance.map(({ label, pieces }) => ({ label: label ?? "", value: pieces })),
    ...(reward.length > 0 ? [{ label: "Reward", value: reward }] : []),
  ]);

  let map = $state<SpotMap>();
  /** The label that the map shows, such as `3` or `3a`. */
  let chosen = $state<string>();
  /** Whether scripts run, so that the numbers of the steps can move the map. */
  let ready = $state(false);
  let isLost = $state(false);
  onMount(() => (ready = true));

  /** With an ending, the map shows only the spots on the way to it. Without scripts it holds everything, as the text does. */
  const plain = (part: WayPart): WayPart => part.below === "decision" ? { ...part, endings: [], parts: [], label: null } : { ...part, endings: [], parts: part.parts.map(plain) }; // prettier-ignore
  const marks = $derived(
    isTold || !ready
      ? marksOf(guide.steps, ids, ending)
      : marksOf(guide.steps.map(plain), [], undefined),
  );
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
    const isHidden = document.getElementById(id)?.checkVisibility() === false;
    ending = ids.find((each) => each === id);
    // What another ending needs only stands on the page once no ending is chosen.
    // An address can lead to a branch, which shows only with the endings.
    if (isHidden) isAsked = true;
    await tick();
    openFold(id);
    if ((isFolded && ending === undefined && id) || isHidden)
      document.getElementById(id)?.scrollIntoView();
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
  <Opening pieces={inOne(guide.intro)} />
  <Facts {facts} isWide />
  {#if endings.length > 0}
    <Part id="endings" title="Endings">
      <p class="closed">
        This quest can end in {endings.length} ways.
        <button type="button" class="button quiet" onclick={tell}>Show the endings</button>
      </p>
      <div class="secret">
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
                // An empty look keeps the room, so that all names stand in one line.
                ...(icon ? { look: { src: icon, isMedal: true as const } } : hasMedals ? { look: "" } : {}), // prettier-ignore
                cells: cells.map((cell) => ({ text: cell ?? "" })),
              })),
            },
          ]}
          chosen={ending}
          onPick={pick}
        />
      </div>
      {@render notes()}
    </Part>
  {:else}
    <div>{@render notes()}</div>
  {/if}
{/snippet}
{#snippet notes()}
  {#each guide.shared as pieces, at (at)}
    <p class="note" class:secret={endings.length > 0}><Pieces {pieces} /></p>
  {/each}
  {#if guide.when.length > 0}
    <p class="note soft">
      {guide.when.join(" ")}
      {#if ready && isTold}Choose an ending to see only its steps.{/if}
    </p>
  {/if}
  {#if data.awards}<p class="note" id="achievements"><Pieces pieces={data.awards} /></p>{/if}
{/snippet}
{#snippet few()}
  {#each data.groups as { id: group, title, cards } (group)}
    <Part id={group} {title}>{@render rows(cards)}</Part>
  {/each}
  {@render others()}
{/snippet}
{#snippet many()}
  <Groups groups={data.groups} />
  {@render others()}
{/snippet}
{#snippet rows(cards: Data["others"])}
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
{/snippet}
<!-- One of them can be the answer to what the quest asks. -->
{#snippet others()}
  {#if data.others.length > 0}
    <div class="fold">
      <More title="Show who else takes part">{@render rows(data.others)}</More>
    </div>
  {/if}
{/snippet}

<div class="quest" class:untold={!isTold} class:waiting={!ready}>
  <Scene picture={data.scene} position="50% {50 + 100 * (data.scene?.sky ?? 0)}%">
    <div class="named">
      <div><Title name={data.name} {kind} /></div>
      <div class="done"><Tick quest={data.address} name={data.name} isNamed /></div>
    </div>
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
        onTell={isTold ? undefined : tell}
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
      <Part id="changes" title="After the quest">
        <div class="fold">
          <More title="What changes for good">
            {#each guide.changes as pieces, at (at)}<p class="note"><Pieces {pieces} /></p>{/each}
          </More>
        </div>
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
  /* Beside a long word a narrow phone has no room for the tick, which then stands below the name. */
  .named {
    display: flex;
    flex-wrap: wrap;
    align-items: end;
    justify-content: space-between;
    gap: var(--space-1) var(--space-3);
  }
  .named > :global(:first-child) {
    flex: 1 1 0;
    min-width: min-content;
  }
  .done {
    flex: none;
  }
  .closed {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    gap: var(--space-2) var(--space-3);
  }
  /* A press before the scripts run would be lost. */
  .waiting .closed button,
  .waiting :global(.tell) {
    visibility: hidden;
  }
  .quest:not(.untold) .closed {
    display: none;
  }
  /*
   * How the quest ends is on the page but not in sight. Without scripts nothing could show it, so it is in sight there.
   */
  @media (scripting: enabled) {
    :global(html:not(.scriptless)) .untold {
      & .secret,
      & :global(.branch),
      & :global(.join),
      & :global(.splits),
      & :global(.track .only) {
        display: none;
      }
      /* One line for every way, which says nothing about how many there are. */
      & :global(.track) {
        --n: 1 !important;
      }
      & :global(.track i) {
        --tone: var(--line-control) !important;
      }
      & :global(.track i:nth-child(n + 2)) {
        display: none;
      }
      & :global(.track .number) {
        --from: 0 !important;
        --to: 0 !important;
      }
    }
  }
  @media (scripting: none) {
    .closed {
      display: none;
    }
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
