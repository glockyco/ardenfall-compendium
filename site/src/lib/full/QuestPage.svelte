<script lang="ts">
  import { afterNavigate } from "$app/navigation";
  import { onMount } from "svelte";
  import Head from "#lib/components/Head.svelte";
  import { game, titled } from "#lib/build.ts";
  import Groups from "./Groups.svelte";
  import { textOf } from "./links.ts";
  import ListRow from "./ListRow.svelte";
  import { toMap } from "./mapover.ts";
  import More from "./More.svelte";
  import Page from "./Page.svelte";
  import Opening from "./Opening.svelte";
  import Part from "./Part.svelte";
  import Pieces from "./Pieces.svelte";
  import Quote from "./Quote.svelte";
  import QuestChoice from "./QuestChoice.svelte";
  import QuestSteps from "./QuestSteps.svelte";
  import type { questAt } from "./quests.server.ts";
  import Rows from "./Rows.svelte";
  import Scene from "./Scene.svelte";
  import SpotMap, { markAt } from "./SpotMap.svelte";

  import Title from "./Title.svelte";

  type Data = ReturnType<typeof questAt> & { names: { name: string; x: number; y: number }[] };
  const { data }: { data: Data } = $props();

  let map = $state<SpotMap>();
  /** The number of the step that the map shows. */
  let chosen = $state<number>();
  const shown = $derived(data.steps.find(({ number }) => number === chosen));
  /** Whether scripts run, so that the numbers of the steps can move the map. */
  let ready = $state(false);
  let isLost = $state(false);
  onMount(() => (ready = true));
  /** Opens the choice that the address names, such as from home. */
  afterNavigate(({ to, shallow }) => {
    if (shallow) return;
    const part = document.getElementById(to?.url.hash.slice(1) ?? "");
    if (!(part instanceof HTMLDetailsElement)) return;
    part.open = true;
    part.scrollIntoView({ block: "start" });
  });

  const notes = $derived([...data.needs, ...data.closes]);
  /** The first spot of each step on each map. */
  const pins = $derived(
    data.steps.flatMap(({ number, title, spots }) =>
      [...Map.groupBy(spots, ({ inside }) => inside).values()].map(([spot]) => ({
        label: `${number}`,
        name: title,
        ...markAt(spot!),
      })),
    ),
  );
  const dots = $derived(data.steps.flatMap(({ spots }) => spots.map(markAt)));

  async function show(number: number) {
    chosen = number;
    await toMap();
    map?.go(`${number}`);
  }
  function toStep(number: number) {
    chosen = number;
    map?.go(`${number}`);
    const step = document.getElementById(`step-${number}`);
    step?.querySelector("button")?.focus({ preventScroll: true });
    step?.scrollIntoView({ block: "nearest" });
  }
</script>

<Head
  title={titled(data.name)}
  description={["Walkthrough for the quest", data.name, `in ${game}.`, textOf(data.opening)]
    .join(" ")
    .trim()}
  path="/quests/{data.address}"
/>

{#snippet spotMap()}
  <SpotMap
    bind:this={map}
    bind:isLost
    href={data.worldMap}
    {pins}
    {dots}
    insides={data.insides}
    names={data.names}
    onPick={(label) => toStep(Number(label))}
  />
{/snippet}

{#snippet kind()}Quest{/snippet}
{#snippet above()}
  <Opening pieces={data.opening} unconfirmed={data.unconfirmed}>
    {#if data.about}<Quote text={data.about} />{/if}
    {#if notes.length > 0}
      <div class="notes">
        {#each notes as pieces, at (at)}<p><Pieces {pieces} /></p>{/each}
      </div>
    {/if}
  </Opening>
{/snippet}
{#snippet below()}
  {#if data.early.length > 0}
    <Part id="early" title="Early completion">
      <p>You can also complete it before anyone gives it to you.</p>
      <QuestChoice options={data.early} />
    </Part>
  {/if}
  {#if data.rewards.length > 0}
    <Part id="rewards" title="Rewards">
      <Rows>
        {#each data.rewards as { name, href, look } (name)}<ListRow {name} {href} {look} />{/each}
      </Rows>
      {#each data.bargains as text (text)}<p>{text}</p>{/each}
    </Part>
  {/if}
  {#if data.ending.length > 0}
    <More title="Journal at the end">
      {#each data.ending as line (line)}<Quote text={line} />{/each}
    </More>
  {/if}
  {#if data.leadsTo.length > 0}
    <Part id="leads-to" title="Leads to">
      <Rows>
        {#each data.leadsTo as { name, href, lines } (href)}<ListRow {name} {href} {lines} />{/each}
      </Rows>
    </Part>
  {/if}
  {#if data.blocks.length > 0}
    <Part id="closes" title="Locks you out of">
      <Rows>
        {#each data.blocks as { name, href, lines } (href)}<ListRow {name} {href} {lines} />{/each}
      </Rows>
    </Part>
  {/if}
  {#if data.changes.length > 0}
    <Part id="changes" title="Consequences">
      {#each data.changes as pieces, at (at)}<p><Pieces {pieces} /></p>{/each}
    </Part>
  {/if}
  {#if data.payments.length > 0}
    <Part id="afterwards" title="After the quest">
      {#each data.payments as { lines, options, rewards }, at (at)}
        {#each lines as pieces, index (index)}<p><Pieces {pieces} /></p>{/each}
        {#if options.length > 0}<QuestChoice {options} />{/if}
        {#if rewards.length > 0}
          <Rows>
            {#each rewards as { name, href, look } (name)}<ListRow {name} {href} {look} />{/each}
          </Rows>
        {/if}
      {/each}
    </Part>
  {/if}
  {#if data.groups.length > 0}<Groups groups={data.groups} />{/if}
{/snippet}

<Scene picture={data.scene} position="50% {50 + 100 * (data.scene?.sky ?? 0)}%">
  <Title name={data.name} {kind} />
</Scene>

<Page
  {above}
  map={pins.length > 0 ? spotMap : undefined}
  label="Where the steps of {data.name} are"
  chosen={shown && {
    id: `step-${shown.number}`,
    name: `${shown.number}. ${shown.title}`,
    lines: shown.lines,
  }}
  {below}
>
  <Part id="steps" title="Steps">
    {#each data.shortcuts as text (text)}<p>{text}</p>{/each}
    <QuestSteps
      steps={data.steps}
      {chosen}
      onShow={ready && !isLost && pins.length > 0 ? show : undefined}
    />
  </Part>
</Page>

<style>
  /* What keeps a player from the quest stands apart from what it is about. */
  .notes {
    margin-top: var(--space-3);
  }
</style>
