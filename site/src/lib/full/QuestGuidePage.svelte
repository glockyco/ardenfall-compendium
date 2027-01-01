<script lang="ts">
  import { afterNavigate, replaceState } from "$app/navigation";
  import { onMount, tick } from "svelte";
  import Head from "#lib/components/Head.svelte";
  import { game } from "#lib/build.ts";
  import Cards from "./Cards.svelte";
  import Facts from "./Facts.svelte";
  import { openFold } from "./folds.ts";
  import BugNote from "./BugNote.svelte";
  import Groups from "./Groups.svelte";
  import { inOne, type Piece, textOf } from "./links.ts";
  import { tieMap } from "./maptie.svelte.ts";
  import More from "./More.svelte";
  import MoreQuests from "./MoreQuests.svelte";
  import Page from "./Page.svelte";
  import Opening from "./Opening.svelte";
  import Part from "./Part.svelte";
  import Pieces from "./Pieces.svelte";
  import type { WayGuide } from "./questguides.server.ts";
  import type { QuestNeighbours } from "./questlist.server.ts";
  import type { questAt } from "./quests.server.ts";
  import QuestTrack, { AFFECTS, type Ask, DECIDES } from "./QuestTrack.svelte";
  import Scene from "./Scene.svelte";
  import SpotMap from "./SpotMap.svelte";
  import Table from "./Table.svelte";
  import Tick from "./Tick.svelte";
  import Title, { isLongName } from "./Title.svelte";
  import { holds, idOfLabel, isOpenable, isTable, marksOf, untold } from "./track.ts";
  import { upper } from "./words.ts";

  type Data = ReturnType<typeof questAt> & {
    names: { name: string; x: number; y: number }[];
    awards: Piece[] | null;
    near: QuestNeighbours | null;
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
  function hide() {
    isAsked = false;
    ending = undefined;
    // eslint-disable-next-line svelte/no-navigation-without-resolve -- the page stays the same
    replaceState(location.pathname + location.search, {});
  }
  /** The steps whose choices a reader has opened, by their place in the list. */
  let opened = $state.raw<readonly number[]>([]);
  function ask(at: number): Ask | undefined {
    const step = guide.steps[at]!;
    if (step.below !== "decision") return undefined;
    const flag = isTable(step) ? AFFECTS : DECIDES;
    if (!isOpenable(step, endings))
      return { flag, label: "Show the endings", isOpen: false, onPress: tell };
    const isOpen = opened.includes(at);
    return {
      flag,
      label: `${isOpen ? "Hide" : "Show"} the ${step.parts.length === 1 ? "choice" : "choices"}`,
      isOpen,
      onPress: () => (opened = isOpen ? opened.filter((each) => each !== at) : [...opened, at]),
    };
  }

  const GIVES = "You get ";
  /** The sentence about the reward, where a quest has one ending. */
  const paid = $derived(
    endings.length === 0
      ? guide.shared.find(([first]) => first?.text.startsWith(GIVES))
      : undefined,
  );
  const notes = $derived(guide.shared.filter((pieces) => pieces !== paid));
  /** What the quest gives in every ending stands with the facts, also where the text about the endings is closed. */
  const reward = $derived<Piece[]>(
    paid
      ? paid.map(({ text, ...rest }, at) => {
          const own = at === 0 ? upper(text.slice(GIVES.length)) : text;
          return { ...rest, text: at === paid.length - 1 ? own.replace(/\.$/, "") : own };
        })
      : data.pay.flatMap(({ name, href }, at) => [
          ...(at > 0 ? [{ text: ", " }] : []),
          { text: name, ...(href ? { href } : {}) },
        ]),
  );
  const facts = $derived([
    ...guide.glance.map(({ label, pieces }) => ({ label: label ?? "", value: pieces })),
    ...(reward.length > 0 ? [{ label: "Reward", value: reward }] : []),
  ]);

  /** Whether scripts run, which close what the page keeps to itself. */
  let ready = $state(false);
  onMount(() => (ready = true));

  /** Without scripts the page holds everything. */
  const isWhole = $derived(isTold || !ready);
  const steps = $derived(
    isWhole
      ? guide.steps
      : guide.steps.map((step, at) => untold(step, endings, opened.includes(at))),
  );
  /** The endings that the lines and the marks tell apart. With a chosen one, the map shows only the spots on its way. */
  const toldIds = $derived(isWhole ? ids : []);
  const marks = $derived(marksOf(steps, toldIds, ending));
  tieMap({
    rows: () =>
      marks.pins.map(({ label, name }) => ({ id: idOfLabel(label), name: `${label}. ${name}` })),
  });
  const count = $derived(data.groups.reduce((sum, { cards }) => sum + cards.length, 0));
  /** Few people stand beside the end of the text, because a row of their own would be nearly empty. */
  const isAside = $derived(count > 0 && count < 4);
  const toneOf = (id: string) => `var(--ending-${ids.indexOf(id) + 1})`;

  /** Chooses the ending that an address names, or opens what is folded there. */
  async function follow(id: string) {
    const isFolded = ending !== undefined;
    const isInSight = () => document.getElementById(id)?.checkVisibility() === true;
    const isHidden = id !== "" && !isInSight();
    ending = ids.find((each) => each === id);
    // What another ending needs only stands on the page once no ending is chosen.
    // An address can lead to one of the choices of a step, or to what comes of it, which shows only with the endings.
    const at = guide.steps.findIndex((step) => step.parts.some((part) => holds(part, id)));
    if (isHidden && at >= 0) {
      if (isOpenable(guide.steps[at]!, endings) && !opened.includes(at)) opened = [...opened, at];
      else isAsked = true;
      await tick();
      if (!document.getElementById(id)) isAsked = true;
    }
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
</script>

<Head
  title={endings.length > 2
    ? `${data.name}: all ${endings.length} endings`
    : `${data.name} walkthrough`}
  description="Walkthrough for the quest {data.name} in {game}. {textOf(inOne(guide.intro))}"
  {path}
/>

<!-- A link to another part of the same page. -->
<svelte:window onhashchange={() => follow(location.hash.slice(1))} />

{#snippet spotMap()}
  <SpotMap
    href={data.worldMap}
    pins={marks.pins}
    dots={marks.dots}
    ways={marks.ways}
    insides={guide.insides}
    isShared
    names={data.names}
    ground={guide.ground}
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
        <button
          type="button"
          class="button quiet opens"
          aria-expanded={isTold}
          onclick={isTold ? hide : tell}
        >
          {isTold ? "Hide the endings" : "Show the endings"}
        </button>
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
      {@render told()}
    </Part>
  {:else if notes.length > 0 || guide.when.length > 0 || data.awards}
    <div>{@render told()}</div>
  {/if}
{/snippet}
{#snippet told()}
  {#each notes as pieces, at (at)}
    <p class:secret={endings.length > 0}><Pieces {pieces} /></p>
  {/each}
  {#if guide.when.length > 0}
    <p>
      {guide.when.join(" ")}
      {#if ready && isTold}Select an ending to see only its steps.{/if}
    </p>
  {/if}
  {#if data.awards}<p id="achievements"><Pieces pieces={data.awards} /></p>{/if}
{/snippet}
{#snippet few()}
  {#each data.groups as { id: group, title, cards } (group)}
    <Part id={group} {title}><Cards items={cards} isSlim isBeside /></Part>
  {/each}
  {@render others(true)}
{/snippet}
{#snippet below()}
  {#if count > 3}
    <Groups groups={data.groups} />
    {@render others(false)}
  {/if}
  {#if data.near}<MoreQuests near={data.near} />{/if}
{/snippet}
<!-- One of them can be the answer to what the quest asks. -->
{#snippet others(isBeside: boolean)}
  {#if data.others.length > 0}
    <div class="fold">
      <More title="Show who else takes part"><Cards items={data.others} isSlim {isBeside} /></More>
    </div>
  {/if}
{/snippet}

<div class="quest" class:untold={!isTold} class:waiting={!ready}>
  <Scene picture={data.scene} isLow position="50% {50 + 100 * (data.scene?.sky ?? 0)}%">
    <div class="named" class:long={isLongName(data.name)}>
      <div><Title name={data.name} {kind} /></div>
      <div class="done"><Tick quest={data.address} name={data.name} isNamed /></div>
    </div>
  </Scene>
  <Page
    {above}
    map={marks.pins.length > 0 ? spotMap : undefined}
    label="Where the steps of {data.name} are"
    side={isAside ? few : undefined}
    isMapKept
    {below}
  >
    <Part id="steps" title="Walkthrough">
      {#if picked}
        <div class="picked" style:--tone={toneOf(picked.id)}>
          <strong>{picked.name}</strong>
          <button type="button" class="link" onclick={() => pick(undefined)}>All endings</button>
        </div>
      {/if}
      <QuestTrack
        parts={steps}
        endings={toldIds}
        all={endings}
        {ending}
        asks={isTold ? undefined : ask}
      />
    </Part>
    {#if guide.problems.length > 0}
      <Part id="problems" title="Problems">
        {#each guide.problems as { id, name, texts, isBug } (name)}
          {@const pieces = inOne(texts.map(({ pieces }) => pieces))}
          <div class="fold" {id}>
            <More title={name}>
              {#if isBug}<BugNote {pieces} />{:else}<Pieces {pieces} />{/if}
            </More>
          </div>
        {/each}
      </Part>
    {/if}
    {#if guide.changes.length > 0}
      <Part id="changes" title="After the quest">
        <div class="fold">
          <More title="What changes for good">
            {#each guide.changes as pieces, at (at)}<p><Pieces {pieces} /></p>{/each}
          </More>
        </div>
      </Part>
    {/if}
  </Page>
</div>

<style>
  .quest {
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
  /* On a phone the tick would take a line's room from a long name. */
  @media (max-width: 40rem) {
    .long > :global(:first-child) {
      flex-basis: 100%;
    }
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
  /*
   * How the quest ends is on the page but not in sight. Without scripts nothing could show it, so it is in sight there.
   */
  @media (scripting: enabled) {
    :global(html:not(.scriptless)) .untold .secret {
      display: none;
    }
    /* Once they run, the steps come without all of this. */
    :global(html:not(.scriptless)) .untold.waiting {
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
  .closed + .secret {
    margin-top: var(--space-3);
  }
  @media (scripting: none) {
    .closed {
      display: none;
    }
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
    font: var(--font-group);
  }
  /* A step that an address names stands below it. */
  .quest:has(.picked) :global([id^="step-"]) {
    scroll-margin-top: 3rem;
  }
  .picked button {
    flex: none;
  }
</style>
