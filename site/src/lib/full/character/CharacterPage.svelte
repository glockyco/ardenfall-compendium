<script lang="ts">
  import { onMount } from "svelte";
  import type { PageData } from "../../../routes/(full)/character/$types.js";
  import Head from "#lib/components/Head.svelte";
  import { character, game, titled } from "#lib/build.ts";
  import { derivedAt } from "../../../../../pipeline/src/rules/scaling.ts";
  import { slug } from "../marks.ts";
  import { openFold } from "../folds.ts";
  import More from "../More.svelte";
  import Page from "../Page.svelte";
  import Part from "../Part.svelte";
  import Title from "../Title.svelte";
  import { changesOf, shareAt } from "./changes.ts";
  import { groupTitles } from "./groups.ts";
  import {
    chooseRace,
    hasTrait,
    isCreated,
    isMajor,
    isMoved,
    learnedFor,
    levelOf,
    majorCount,
    raceOf,
    recall,
    setLevel,
    startAnew,
    toggleMajor,
    toggleTrait,
    traitCount,
    valueOf,
  } from "./learned.svelte.ts";
  import { endOf } from "../held.svelte.ts";
  import { gainsOf, gearIn, nextOf } from "./next.ts";
  import { linked, type Piece } from "../links.ts";
  import { iconUrl } from "../pictures.ts";
  import Pieces from "../Pieces.svelte";
  import NumberField from "./NumberField.svelte";
  import Pick from "./Pick.svelte";
  import Races from "./Races.svelte";
  import { higherStart, together } from "./starts.ts";
  import StatSlider from "./StatSlider.svelte";
  import Traits from "./Traits.svelte";
  import { and } from "../words.ts";

  const { data }: { data: PageData } = $props();
  onMount(recall);
  /** The part that the reader is in. The line that stays in view leads to all four. */
  let current = $state<string>();
  let bar = $state<HTMLElement>();
  function follow() {
    const line = bar!.getBoundingClientRect().bottom + 32;
    const parts = ["race", "attributes", "skills", "traits"];
    current =
      endOf(parts) ??
      parts.findLast((id) => document.getElementById(id)!.getBoundingClientRect().top <= line);
  }
  onMount(follow);
  const unfold = () => openFold(location.hash.slice(1));
  onMount(unfold);
  type View = PageData["views"][number];
  const ids = character.stats.map(({ id }) => id);
  const attributes = $derived(data.views.filter(({ stat }) => stat.isAttribute));
  const groups = $derived(
    groupTitles
      .map((title) => ({
        title,
        views: data.views.filter((view) => !view.stat.isAttribute && view.group === title),
      })) // prettier-ignore
      .filter(({ views }) => views.length > 0),
  );
  const parts = $derived([
    { id: "plan", title: "Plan your character" },
    { id: "effects", title: "Attributes and skills" },
    { id: "race", title: "Race" },
    { id: "attributes", title: "Attributes" },
    ...groups.map(({ title }) => ({ id: slug(title), title })),
    { id: "traits", title: "Traits" },
  ]);
  const values = $derived(
    character.derived.map((derived) => ({
      name: derived.name,
      value: `${derivedAt(derived, levelOf(), valueOf)}`,
    })),
  );
  const spread = $derived(
    attributes.reduce((sum, { stat }) => sum + valueOf(stat.id) - data.points.base, 0),
  );
  const changesFor = (view: View) =>
    changesOf(view, character, shareAt(view.stat, character, learnedFor), valueOf, levelOf());
  const next = (view: View) =>
    nextOf(view, changesFor(view), valueOf(view.stat.id), character, shareAt(view.stat, character, learnedFor)) ?? view.opening; // prettier-ignore
  /** What the points of a race bring in a skill before the reader moves it. */
  function gains(id: string, points: number): Piece[][] {
    const view = data.views.find(({ stat }) => stat.id === id)!;
    const { start } = view.stat;
    const at = shareAt(view.stat, character, learnedFor);
    return gainsOf(view, changesFor(view), { from: start, to: start + points }, character, at).map((gain) => linked(gain, gearIn(view))); // prettier-ignore
  }
  const higher = (view: View) =>
    higherStart(view.stat.id, valueOf(view.stat.id), character, valueOf);
  /** What the reader's points open already, in the form of what comes next. */
  const open = (view: View) =>
    [...Map.groupBy(view.checks.filter(({ points }) => points <= valueOf(view.stat.id)), ({ points }) => points)] // prettier-ignore
      .toSorted(([a], [b]) => a - b)
      .flatMap(([points, own]) => own.map(({ thing }) => `At ${points}: ${thing}`));
</script>

<Head
  title={titled("Character creation, attributes and skills")}
  description="Plan your character for {game}. Choose a race, attributes, skills and traits, and see what each point changes."
  path="/character"
/>

<svelte:window onscroll={follow} onresize={follow} onhashchange={unfold} />

{#snippet part(id: string, name: string)}
  <dt><a href="#{id}" aria-current={current === id ? "true" : undefined}>{name}</a></dt>
{/snippet}

<!-- The line of values stays in view and leads to the parts itself. -->
<Page {parts} isHeld={false} hasJumps>
  {#snippet above()}
    <Title name="Character" />
  {/snippet}
  <!-- Who wants to read about one skill finds it beside the planner, or in a fold where that would cut the planner in two. -->
  <div class="start">
    <div>
      <Part id="plan" title="Plan your character">
        <p>
          Choose your race, attributes, skills and traits here. The pages of items, spells and
          merchants then show the damage and the prices for your character. The hints only name
          weapons and armor that you always get without a crime.
        </p>
        <p class="level">
          <label for="level">Your level</label>
          <span>
            <NumberField
              id="level"
              most={character.most.level}
              value={levelOf()}
              onSet={setLevel}
            />
          </span>
          <button type="button" disabled={!isMoved(ids) && !isCreated()} onclick={startAnew}>
            Reset
          </button>
        </p>
      </Part>
    </div>
    <div id="effects" class="fold">
      <Part title="Attributes and skills">
        <More title="Look up an attribute or skill">
          <dl class="overview">
            {#each [{ title: "Attributes", views: attributes }, ...groups] as { title, views } (title)}
              <div>
                <dt>{title}</dt>
                {#each views as { stat } (stat.id)}
                  <dd>
                    <a href="/character/{stat.address}">
                      {#if stat.icon}<img
                          src={iconUrl(stat.icon)}
                          alt=""
                          width="24"
                          height="24"
                        />{/if}{stat.name}
                    </a>
                  </dd>
                {/each}
              </div>
            {/each}
          </dl>
        </More>
      </Part>
    </div>
  </div>
  <!-- What the choices below change stays in view. -->
  <dl class="bar" bind:this={bar}>
    {#each values as { name, value } (name)}
      <div>
        <dt>{name}</dt>
        <dd>{value}</dd>
      </div>
    {/each}
    <div>
      {@render part("race", "Race")}
      <dd>{raceOf() ? 1 : 0}/1</dd>
    </div>
    <div>
      {@render part("attributes", "Attributes")}
      <dd class:lack={spread > data.points.count}>{spread}/{data.points.count}</dd>
    </div>
    <div>
      {@render part("skills", "Major skills")}
      <dd>{majorCount()}/{data.majorSkills}</dd>
    </div>
    <div>
      {@render part("traits", "Traits")}
      <dd>{traitCount()}/{data.picks}</dd>
    </div>
  </dl>
  <Part id="race" title="Race">
    <p class="lead">
      You can play every race as a woman or a man.
      {#each data.races as { name, called } (name)}
        {#if called.length > 0}{and([name, ...called])} are names for the same race.{/if}
      {/each}
    </p>
    <Races
      races={data.races}
      {gains}
      chosen={raceOf()}
      onPick={({ address, skills }) =>
        chooseRace(
          raceOf() === address
            ? null
            : {
                address,
                skills: Object.fromEntries(skills.map(({ stat, points }) => [stat, points])),
              },
        )}
    />
  </Part>
  <Part id="attributes" title="Attributes">
    <p class="lead">
      Each attribute starts at {data.points.base}, and you have {data.points.count} points to spend on
      them at character creation. {data.rises.attributes}
      {#if data.points.enough !== null}No item or conversation in {game} requires more than {data
          .points.enough}, and
        {(data.points.enough - data.points.base) * attributes.length} points are enough to raise all of
        them to {data.points.enough}.{/if}
    </p>
    <div class="stats">
      {#each attributes as view (view.stat.id)}
        <StatSlider id={view.stat.id}>
          {#each open(view) as line (line)}<p class="open">
              <Pieces pieces={linked(line, gearIn(view))} />
            </p>{/each}
          {#each together([next(view), higher(view)]) as line (line)}
            <p><Pieces pieces={linked(line, gearIn(view))} /></p>
          {/each}
        </StatSlider>
      {/each}
    </div>
  </Part>
  <Part id="skills" title="Skills">
    <p class="lead">
      Each skill starts at half the value of its attributes, rounded up, and you get {character
        .beginning.major} more if you choose it as a major skill. A skill that you set here keeps its
      value when you choose a race or a major skill.
      {data.rises.skills}
    </p>
    {#each groups as { title, views } (title)}
      <Part id={slug(title)} level="h3" {title}>
        <div class="stats">
          {#each views as view (view.stat.id)}
            <StatSlider id={view.stat.id}>
              <div class="skill">
                <div>
                  {#each open(view) as line (line)}<p class="open">
                      <Pieces pieces={linked(line, gearIn(view))} />
                    </p>{/each}
                  <p><Pieces pieces={linked(next(view), gearIn(view))} /></p>
                </div>
                <Pick
                  name={view.stat.name}
                  label="Major"
                  isPicked={isMajor(view.stat.id)}
                  isFull={majorCount() >= data.majorSkills}
                  onPick={() => toggleMajor(view.stat.id)}
                />
              </div>
            </StatSlider>
          {/each}
        </div>
      </Part>
    {/each}
  </Part>
  <Part id="traits" title="Traits">
    <p class="lead">
      Traits give you extra replies in conversations. They don't change your attributes or skills.
    </p>
    <Traits
      traits={data.traits}
      isPicked={hasTrait}
      isFull={traitCount() >= data.picks}
      onPick={toggleTrait}
    />
  </Part>
</Page>

<style>
  .lead {
    margin-bottom: var(--space-3);
  }
  .skill {
    display: flex;
    align-items: start;
    justify-content: space-between;
    gap: var(--space-3);
  }
  .skill > :global(button) {
    margin-top: -0.4rem;
  }
  .open {
    color: var(--ink);
  }
  .stats {
    container-type: inline-size;
    display: grid;
    gap: var(--space-4) var(--space-5);
  }
  .start {
    display: grid;
    gap: var(--space-2) var(--space-5);
    margin-bottom: var(--space-4);
  }
  /* Names alone, because the page of each says what it does. */
  .overview {
    display: grid;
    gap: var(--space-2);
    margin: 0;
  }
  .overview > div {
    display: grid;
    grid-template-columns: 6rem repeat(3, minmax(0, 1fr));
    align-items: center;
    column-gap: var(--space-3);
  }
  .overview dt {
    grid-column: 1;
  }
  /* The second line of a group begins below the first name. */
  .overview dd:nth-of-type(3n + 1) {
    grid-column: 2;
  }
  @media (max-width: 40rem) {
    .overview > div {
      display: flex;
      flex-wrap: wrap;
      gap: 0 var(--space-3);
    }
    .overview dt {
      flex: 0 0 100%;
    }
  }
  .overview a {
    display: flex;
    align-items: center;
    gap: var(--space-1);
    min-height: 1.75rem;
  }
  @media (max-width: 62rem) {
    /* The fold says what its heading would. */
    .fold :global(h2) {
      display: none;
    }
    /* High enough for a finger. */
    .overview a {
      min-height: 2.75rem;
    }
  }
  .level {
    display: flex;
    align-items: center;
    gap: var(--space-2);
  }
  .level button {
    margin-left: var(--space-3);
  }
  .level span {
    width: 5rem;
  }
  .bar {
    position: sticky;
    top: var(--header);
    z-index: 1;
    display: flex;
    justify-content: space-between;
    gap: 0 var(--space-3);
    margin: 0;
    padding-block: var(--space-2) var(--space-1);
    border-bottom: 1px solid var(--line);
    background: var(--ground);
  }
  .bar + :global(section) {
    margin-top: var(--space-4);
  }
  dt {
    color: var(--ink-soft);
    font: var(--font-small);
  }
  dd {
    margin: 0;
    font: var(--font-name);
  }
  /* The part that a link names stands below the line. */
  :global(html:has(.bar)) {
    scroll-padding-top: calc(var(--header) + 4.75rem);
  }
  dt a[aria-current] {
    color: var(--beam);
  }
  .lack {
    color: var(--accent);
  }
  button {
    min-height: 2.75rem;
    padding: 0;
    border: 0;
    background: none;
    color: var(--link);
    text-decoration-line: underline;
    cursor: pointer;
  }
  button:disabled {
    visibility: hidden;
  }
  button:hover {
    color: var(--beam);
  }
  @media (max-width: 62rem) {
    :global(html:has(.bar)) {
      scroll-padding-top: calc(var(--header) + 8.625rem);
    }
    .bar {
      display: grid;
      grid-template-columns: repeat(4, auto);
      gap: var(--space-2) var(--space-3);
    }
    dd {
      font: var(--font-name);
    }
  }
  @media (min-width: 62.01rem) {
    .start {
      grid-template-columns: repeat(12, minmax(0, 1fr));
    }
    .start > div {
      grid-column: span 7;
    }
    .start > .fold {
      grid-column: span 5;
    }
    .overview > div {
      grid-template-columns: 6rem repeat(2, minmax(0, 1fr));
    }
    .overview dd:nth-of-type(n) {
      grid-column: auto;
    }
    .overview dd:nth-of-type(odd) {
      grid-column: 2;
    }
    /* A browser that can't hold a fold open keeps it, and its line to press. */
    @supports selector(::details-content) {
      .fold :global(summary) {
        display: none;
      }
      .fold :global(details::details-content) {
        height: auto;
        opacity: 1;
        content-visibility: visible;
      }
    }
    .stats {
      grid-template-columns: repeat(2, minmax(0, 1fr));
    }
    .bar > div {
      display: flex;
      align-items: baseline;
      gap: var(--space-2);
    }
  }
  /* The names of the groups stand above them where the narrow column has no room beside them. */
  @media (min-width: 62.01rem) and (max-width: 78rem) {
    .overview > div {
      grid-template-columns: repeat(2, minmax(0, 1fr));
    }
    .overview dt {
      grid-column: 1 / -1;
    }
    .overview dd:nth-of-type(odd) {
      grid-column: 1;
    }
  }
</style>
