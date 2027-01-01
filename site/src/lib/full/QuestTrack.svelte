<script lang="ts" module>
  /** The button of a step that opens its choices or the endings. */
  export interface Ask {
    flag: string;
    label: string;
    isOpen: boolean;
    onPress: () => void;
  }
  export const DECIDES = "Your choice here decides the ending";
  export const AFFECTS = "This affects the ending";
</script>

<script lang="ts">
  import BugNote from "./BugNote.svelte";
  import { inOne, textOf } from "./links.ts";
  import { mapTie } from "./maptie.svelte.ts";
  import More from "./More.svelte";
  import Pieces from "./Pieces.svelte";
  import QuestTrack from "./QuestTrack.svelte";
  import type { EndingRow, WayPart, WayText } from "./questguides.server.ts";
  import Show from "./Show.svelte";
  import { idOfLabel, isTable, rowsOf, toneOf as nameOfTone } from "./track.ts";

  interface Props {
    parts: readonly WayPart[];
    /** The endings of these parts. Each has its line. */
    endings: readonly string[];
    /** All endings of the quest, which give each line its color. */
    all: readonly EndingRow[];
    /** Whether the parts are the branches of a decision and not steps. */
    isDecision?: boolean;
    /** Whether the parts stand within a branch. */
    isInner?: boolean;
    /** The label of that branch, such as `3a`. Its steps are then `3a.1` and `3a.2`. */
    within?: string | null;
    /** The ending that the reader has chosen. */
    ending: string | undefined;
    /** What a step says of its choices while the page keeps the endings to itself, by the place of the step. */
    asks?: ((at: number) => Ask | undefined) | undefined;
  }
  const { parts, endings, all, isDecision = false, isInner = false, within = null, ending, asks }: Props = $props(); // prettier-ignore

  const tie = mapTie();
  /** Pointing at a step or at a part of it with a pin of its own lights the pin. */
  const onRow = (label: string | null) => label !== null && tie?.on([idOfLabel(label)]);
  const rows = $derived(rowsOf(parts, endings, isDecision));
  const lines = $derived(Math.max(1, endings.length));
  const toneOf = (id: string | null) =>
    id === null
      ? "var(--line-control)"
      : `var(${nameOfTone(
          all.map((one) => one.id),
          id,
        )})`;
  const isOther = (own: readonly string[]) =>
    ending !== undefined && own.length > 0 && !own.includes(ending);
  const heading = $derived(isInner ? "h4" : "h3");
  const NUMBERS = ["", "", "two", "three", "four", "five", "six"];
  const COUNTS = NUMBERS.map((count) => (count === "two" ? "Both" : `All ${count}`));
  /** A branch to one ending has its color. The others get one as soon as the reader has chosen. */
  const edgeOf = (own: readonly string[]) =>
    toneOf(
      own.length === 1 ? own[0]! : ending !== undefined && own.includes(ending) ? ending : null,
    );
  /** Steps, branches and pictures take the whole width. Lists and folds follow the text beside a picture. */
  const isWide = (part: WayPart, isStep: boolean) =>
    isTable(part) ||
    part.below === "ways" ||
    part.below === "steps" ||
    (part.below === "decision" && !isStep);
  /** How long the text of a way is. Beside others, a long one would be a tall and narrow column. */
  const lettersOf = ({ texts }: WayPart) =>
    texts.reduce((sum, { pieces }) => sum + textOf(pieces).length, 0);
  const sizes = "(max-width: 40rem) 90vw, 13rem";
</script>

{#snippet chips(own: readonly string[])}
  <span class="chips">
    {#each all.filter(({ id }) => own.includes(id)) as { id, name } (id)}
      <span style:--tone={toneOf(id)}>{name}</span>
    {/each}
  </span>
{/snippet}

{#snippet said(texts: readonly WayText[])}
  {#each texts as { mark, pieces }, at (at)}
    {#if mark}
      <p class="mark"><b>{mark}</b> <Pieces {pieces} /></p>
    {/if}
  {/each}
{/snippet}

<!-- Such as `3a`, as on the map. -->
{#snippet mark(part: WayPart)}
  {#if part.label}
    {@const id = idOfLabel(part.label)}
    {@const [own, ...others] = part.endings}
    <span
      class="label"
      {id}
      style:--tone={own && others.length === 0 ? toneOf(own) : undefined}
      {@attach tie?.on([id])}
    >
      <Show {id} pin={part.label} />
    </span>
  {/if}
{/snippet}

{#snippet picture(part: WayPart)}
  {#if part.picture}
    {@const { src, srcset, width, height, alt } = part.picture}
    <img {src} {srcset} {sizes} {width} {height} {alt} loading="lazy" />
  {/if}
{/snippet}

{#snippet inside(part: WayPart)}
  {@render words(part)}
  {@render below(part, false)}
{/snippet}

{#snippet words(part: WayPart)}
  {@const plain = part.texts.filter(({ mark }) => mark === null)}
  {#if plain.length > 0}
    <p><Pieces pieces={inOne(plain.map(({ pieces }) => pieces))} /></p>
  {/if}
  {@render said(part.texts)}
  {#each part.bugs as { href, text, lastSeen } (href)}
    <BugNote {href} pieces={[{ text }]} {lastSeen} />
  {/each}
{/snippet}

<!-- The branches of a step are rows of their own. -->
{#snippet below(part: WayPart, isStep: boolean)}
  {#if isTable(part)}
    <dl class="table">
      {#each part.parts as one (one.name)}
        <div class:other={isOther(one.endings)}>
          <dt>{one.name}</dt>
          <dd>{@render chips(one.endings)}</dd>
        </div>
      {/each}
    </dl>
  {:else if part.below === "ways"}
    {@const isLong = part.parts.some((one) => lettersOf(one) > 90)}
    <ul class="ways" class:long={isLong}>
      {#each part.parts as one (one.name)}
        <li id={one.id} {@attach onRow(one.label)}>
          <div>
            <strong>{@render mark(one)}<Pieces pieces={one.title} /></strong>
            {#if !isLong}{@render picture(one)}{/if}
            {@render inside(one)}
          </div>
          {#if isLong}{@render picture(one)}{/if}
        </li>
      {/each}
    </ul>
  {:else if part.below === "points" && part.parts.length > 0}
    <svelte:element
      this={part.isNumbered ? "ol" : "ul"}
      class="points"
      class:lettered={part.parts.some(({ label }) => label)}
    >
      {#each part.parts as one, at (at)}<li id={one.id} {@attach onRow(one.label)}>
          {@render mark(one)}
          <div>{@render inside(one)}</div>
        </li>{/each}
    </svelte:element>
  {:else if part.below === "steps" || (part.below === "decision" && !isStep)}
    <div class="nested">
      <QuestTrack
        parts={part.parts}
        endings={part.endings}
        {all}
        {ending}
        isDecision={part.below === "decision"}
        isInner
        within={part.label}
      />
    </div>
  {/if}
  {#each part.folds as one (one.name)}
    <div class="fold" id={one.id}>
      <More title={one.name}>
        {@render picture(one)}
        {@render inside(one)}
      </More>
    </div>
  {/each}
{/snippet}

<ol class="track" style:--n={lines} class:inner={isInner} class:dotted={within}>
  {#each rows as { kind, part, number, endings: own, lanes, span, isNamed }, at (at)}
    {@const step = isInner ? null : number}
    {@const ask = kind === "step" ? asks?.(Number(number) - 1) : undefined}
    <li
      class={kind}
      class:other={isOther(own)}
      class:chosen={step !== null && tie?.chosen === idOfLabel(step)}
      class:pointed={step !== null && tie?.isPointed([idOfLabel(step)])}
      id={step ? idOfLabel(step) : undefined}
      {@attach onRow(step ?? part?.label ?? null)}
    >
      <div class="lanes" aria-hidden={step ? undefined : true}>
        {#each lanes as { ending: id, above, below, turn }, index (id)}
          {#if above || below}
            <i
              class:above
              class:below
              class:faded={ending !== undefined && id !== ending}
              style:--i={index}
              style:--tone={toneOf(id)}
              style:--turn={turn ?? 0}
              class:turns={turn !== null}
            ></i>
          {/if}
        {/each}
        {#if number}
          <span class="number" style:--from={span[0]} style:--to={span[1]}>
            {within ? `${within}.${number}` : number}
          </span>
        {/if}
      </div>
      <div class="body" id={part?.id} style:--edge={kind === "branch" ? edgeOf(own) : undefined}>
        {#if isOther(own)}
          {#if part}<p class="folded">{@render mark(part)}{part.name}</p>{/if}
        {:else if kind === "join"}
          <p class="flag">
            {own.length < endings.length ? `These ${NUMBERS[own.length]}` : COUNTS[own.length]} endings
            continue here
          </p>
        {:else if part}
          {#if isNamed}<p class="only">Only for {@render chips(own)}</p>{/if}
          {#if ask || (kind === "step" && part.below === "decision")}
            <p class="flag decide">{ask?.flag ?? (isTable(part) ? AFFECTS : DECIDES)}</p>
          {/if}
          <div class="row">
            <div>
              <div class="name">
                <svelte:element this={heading === "h3" && kind === "step" ? "h3" : "h4"}>
                  {@render mark(part)}<Pieces pieces={part.title} />
                </svelte:element>
                {#if step}<Show id={idOfLabel(step)} name="step {step}" />{/if}
              </div>
              {#if part.isOptional}<small>Optional</small>{/if}
              {#if kind === "branch" && own.length > 0 && !all.some(({ name }) => name === part.name)}
                <p class="only">Leads to {@render chips(own)}</p>
              {/if}
              {@render words(part)}
            </div>
            {@render picture(part)}
            <div
              class="under"
              class:wide={isWide(part, kind === "step")}
              class:splits={kind === "step" && part.below === "decision"}
            >
              {@render below(part, kind === "step")}
            </div>
            {#if ask}
              <button
                type="button"
                class="button quiet opens tell"
                aria-expanded={ask.isOpen}
                onclick={ask.onPress}
              >
                {ask.label}
              </button>
            {/if}
          </div>
        {/if}
      </div>
    </li>
  {/each}
</ol>

<style>
  .track {
    /* A line, the space between two of them, and the space beside all of them, which holds half of a number. */
    --w: 0.35rem;
    --gap: 0.35rem;
    --side: 0.95rem;
    /* The middle of a number, and the first line of the name of a branch. */
    --node: 1.1rem;
    --name: 1.45rem;
    --pitch: calc(var(--w) + var(--gap));
    --gutter-width: calc(var(--n) * var(--pitch) - var(--gap) + 2 * var(--side));
  }
  .track > li {
    display: grid;
    grid-template-columns: var(--gutter-width) minmax(0, 1fr);
  }
  .lanes {
    position: relative;
  }
  /* A line runs from the upper edge of its row to the lower one, or from or to the middle of the number. */
  i {
    --y: var(--node);
    position: absolute;
    top: var(--y);
    bottom: calc(100% - var(--y));
    left: calc(var(--side) + var(--i) * var(--pitch));
    width: var(--w);
    background: var(--tone);
    transition: opacity var(--calm);
  }
  .above {
    top: 0;
  }
  .below {
    bottom: 0;
  }
  .branch > .lanes > i {
    --y: calc(var(--name) + var(--turn) * var(--pitch) + var(--w));
  }
  /* The turn starts within its own line and ends at the edge of the branch. */
  .turns::after {
    content: "";
    position: absolute;
    top: calc(var(--name) + var(--turn) * var(--pitch));
    left: 0;
    width: calc(var(--gutter-width) - var(--side) - var(--i) * var(--pitch));
    height: var(--w);
    background: inherit;
    /* A turn crosses the lines beside it in one piece. */
    z-index: 1;
  }
  .faded {
    opacity: 0.18;
  }
  .number {
    z-index: 2;
    --width: calc((var(--to) - var(--from)) * var(--pitch) + var(--w) + 1.1rem);
    position: absolute;
    top: 0;
    left: calc(
      var(--side) + (var(--from) + var(--to)) / 2 * var(--pitch) + var(--w) / 2 -
        max(2.2rem, var(--width)) / 2
    );
    display: grid;
    place-items: center;
    width: max(2.2rem, var(--width));
    height: 2.2rem;
    border-radius: 1.1rem;
    background: var(--ink);
    color: var(--ink-dark);
    font: var(--font-pin);
  }
  /* A number with the letter of its branch needs more room than the line. */
  .dotted {
    --side: 1.45rem;
  }
  .dotted .number {
    left: calc(
      var(--side) + (var(--from) + var(--to)) / 2 * var(--pitch) + var(--w) / 2 -
        max(3.1rem, var(--width)) / 2
    );
    width: max(3.1rem, var(--width));
  }
  .number {
    transition:
      background var(--quick),
      box-shadow var(--quick);
  }
  .chosen > .lanes > .number {
    background: var(--beam);
  }
  .pointed:not(.chosen) > .lanes > .number {
    box-shadow:
      0 0 0 2px var(--ground),
      0 0 0 4px var(--ink);
  }
  /* The area of a step ends above the next one, and its sign at the edge of the text as in a row. */
  .step > .body {
    position: relative;
    isolation: isolate;
  }
  .step > .body::before {
    content: "";
    position: absolute;
    inset: -0.5rem -0.75rem calc(var(--space-4) - var(--space-2)) 0;
    z-index: -1;
    clip-path: var(--chipped);
    transition: background var(--quick);
  }
  .pointed > .body::before {
    background: var(--panel);
  }
  .chosen > .body::before {
    background: var(--lit);
  }
  .body {
    min-width: 0;
    padding: 0 0 var(--space-4) var(--space-2);
  }
  /* Below the last step or branch the next part of the page brings its own space. */
  .track:not(.inner) > li:last-child > .body {
    padding-bottom: 0;
  }
  .track:not(.inner) > .step:last-child > .body::before {
    bottom: calc(-1 * var(--space-2));
  }
  .branch > .body {
    padding: 0 0 var(--space-3);
  }
  .join > .body {
    padding-top: 0;
  }
  .branch > .body > .row {
    position: relative;
    padding: var(--space-3) 0 var(--space-3) var(--space-3);
    background: linear-gradient(
      90deg,
      color-mix(in srgb, var(--ink) 7%, transparent),
      transparent 75%
    );
  }
  .branch > .body > .row::before {
    content: "";
    position: absolute;
    inset: 0 auto 0 0;
    width: var(--w);
    background: var(--edge);
  }
  .other:is(div) {
    opacity: 0.64;
  }
  .other > .body {
    padding-bottom: var(--space-2);
  }
  /* What doesn't lead to the chosen ending is one line. */
  .folded {
    padding: var(--space-1) 0;
    color: var(--ink-soft);
    font: var(--font-name);
  }
  .folded .label > :global(.pin) {
    background: none;
    box-shadow: inset 0 0 0 1px;
    color: inherit;
  }
  .branch > .body > .folded {
    padding: var(--space-3) 0 var(--space-1) var(--space-3);
  }
  .row {
    display: grid;
    grid-template-columns: minmax(0, 1fr) auto;
    gap: 0 var(--space-3);
    align-items: start;
  }
  .under {
    grid-column: 1 / -1;
  }
  /* The picture stands beside the text and what follows it. The room that it needs beyond them stays below. */
  .row > img + .under:not(.wide) {
    grid-column: 1;
  }
  .row:has(> img + .under:not(.wide)) {
    grid-template-rows: auto 1fr;
  }
  .row > img:has(+ .under:not(.wide)) {
    grid-area: 1 / 2 / span 2;
  }
  .under:empty {
    display: none;
  }
  .row > img {
    /* The filled sign of a chosen step reaches farther than its letters at rest. */
    margin-left: var(--space-2);
    width: 12.5rem;
    height: auto;
    aspect-ratio: 3 / 2;
    object-fit: cover;
    clip-path: var(--chipped);
  }
  h3,
  h4 {
    font: var(--font-group);
  }
  /* The way to the map stands at the end of the first line. */
  .name {
    display: flex;
    justify-content: space-between;
    gap: var(--space-2);
  }
  .name > :global(button) {
    flex: none;
    margin: -0.25rem 0 -0.5rem;
  }
  .row p {
    margin-top: var(--space-1);
  }
  small {
    color: var(--ink-soft);
    font: var(--font-small);
  }
  .lettered {
    padding: 0;
    list-style: none;
  }
  .lettered > li {
    display: grid;
    grid-template-columns: auto minmax(0, 1fr);
    align-items: baseline;
  }
  .fold {
    margin-top: var(--space-1);
  }
  .fold img {
    width: min(100%, 26rem);
    height: auto;
    margin-bottom: var(--space-2);
    clip-path: var(--chipped);
  }
  .flag {
    width: fit-content;
    margin-bottom: var(--space-1);
    padding: 0.05rem var(--space-2) 0.1rem;
    background: var(--panel-raised);
    clip-path: var(--chipped);
    font: var(--font-label);
  }
  .tell {
    grid-column: 1 / -1;
    justify-self: start;
    margin-top: var(--space-2);
  }
  .decide {
    background: var(--accent);
    color: var(--ink-dark);
  }
  .mark b {
    display: inline-block;
    margin-right: var(--space-0);
    padding: 0 var(--space-2);
    background: var(--crimson);
    clip-path: var(--chipped);
  }
  .only {
    display: flex;
    flex-wrap: wrap;
    gap: 0 var(--space-2);
    color: var(--ink-soft);
    font: var(--font-small);
  }
  .body > .only {
    margin-bottom: var(--space-0);
  }
  /* The names wrap one by one behind the words in front of them. */
  .chips {
    display: contents;
  }
  .chips > span {
    display: inline-flex;
    align-items: baseline;
    gap: var(--space-1);
    color: var(--ink);
  }
  .chips > span::before {
    content: "";
    flex: none;
    width: 0.7rem;
    height: 0.7rem;
    border-radius: 50%;
    background: var(--tone);
  }
  .table {
    margin: var(--space-2) 0 0;
  }
  .table > div {
    display: grid;
    grid-template-columns: 9.5rem minmax(0, 1fr);
    gap: 0 var(--space-3);
    padding: var(--space-1) 0;
    border-top: 1px solid var(--line);
    transition: opacity var(--calm);
  }
  dt {
    font: var(--font-name);
  }
  dd {
    display: flex;
    flex-wrap: wrap;
    gap: 0 var(--space-2);
    margin: 0;
  }
  .ways {
    display: grid;
    grid-template-columns: repeat(auto-fit, minmax(min(100%, 10.5rem), 1fr));
    gap: var(--space-3);
    margin-top: var(--space-2);
  }
  .ways img {
    width: 100%;
    height: auto;
    aspect-ratio: 3 / 2;
    margin: var(--space-0) 0;
    object-fit: cover;
    clip-path: var(--chipped);
  }
  /* Below each other, with the picture beside the text as in a step. */
  .ways.long {
    grid-template-columns: minmax(0, 1fr);
  }
  .long > li {
    display: flex;
    gap: var(--space-3);
    align-items: start;
  }
  .long > li > div {
    flex: 1;
    min-width: 0;
  }
  .long > li > img {
    flex: none;
    width: 10rem;
    margin: 0;
  }
  .points {
    margin-top: var(--space-1);
    padding-left: var(--space-4);
    list-style: disc;
  }
  ol.points {
    list-style: decimal;
  }
  .points p {
    margin: 0;
  }
  .nested {
    margin-top: var(--space-3);
  }
  @media (max-width: 62rem) {
    .track {
      --w: 0.25rem;
      --gap: 0.2rem;
      --side: 0.85rem;
      --node: 1rem;
    }
    .number {
      --width: calc((var(--to) - var(--from)) * var(--pitch) + var(--w) + 0.9rem);
      left: calc(
        var(--side) + (var(--from) + var(--to)) / 2 * var(--pitch) + var(--w) / 2 -
          max(1.9rem, var(--width)) / 2
      );
      width: max(1.9rem, var(--width));
      height: 2rem;
    }
    .dotted {
      --side: 1.4rem;
    }
  }
  @media (max-width: 40rem) {
    .row {
      grid-template-columns: minmax(0, 1fr);
    }
    .row > img:has(+ .under:not(.wide)) {
      grid-area: auto;
    }
    .row > img {
      margin: var(--space-3) 0 0;
      width: 100%;
      aspect-ratio: 2 / 1;
    }
    .table > div {
      grid-template-columns: minmax(0, 1fr);
    }
    .long > li {
      flex-direction: column;
      gap: var(--space-2);
    }
    .long > li > img {
      width: 100%;
      aspect-ratio: 2 / 1;
    }
  }
</style>
