<script lang="ts">
  import { onMount, tick } from "svelte";
  import { snapshot } from "$app/navigation";
  import Head from "#lib/components/Head.svelte";
  import { titled } from "#lib/build.ts";
  import { guessName as NAME, guessPath } from "#lib/site.ts";
  import {
    between,
    drawRound,
    FULL,
    metres,
    pointsAt,
    ROUND,
    invitationIn,
    invitationTo,
  } from "#lib/guess.ts";
  import type { Point } from "#lib/map/camera.ts";
  import Cards from "./Cards.svelte";
  import Facts from "./Facts.svelte";
  import type { Fact } from "./facts.ts";
  import type { Guess, GuessPageData } from "./guesses.server.ts";
  import GuessMap from "./GuessMap.svelte";
  import MainButton from "./MainButton.svelte";
  import { tieMap } from "./maptie.svelte.ts";
  import Opening from "./Opening.svelte";
  import Page from "./Page.svelte";
  import Part from "./Part.svelte";
  import PlaceMap from "./PlaceMap.svelte";
  import Scene from "./Scene.svelte";
  import TickBox from "./TickBox.svelte";
  import Title from "./Title.svelte";

  const { data }: { data: GuessPageData } = $props();
  const [SEEN, BEST, LEFT] = ["where-seen", "where-best", "where-left"];

  interface Try {
    guess: Guess;
    mark: Point;
    away: number;
    points: number;
  }
  /** `ask` waits for a mark, and `way` shows the picture travelling to its place. */
  let stage = $state<"start" | "ask" | "way" | "answer" | "end">("start");
  /** A round as the tab remembers it. */
  interface Kept {
    /** The end of the address that a friend sent. */
    friend: string | null;
    codes: string[];
    marks: Point[];
    mark?: Point;
    stage: "ask" | "answer" | "end";
    before: number;
    left: readonly string[];
    /** The player went back to the start of the game and can still go on. */
    isCancelled?: true;
  }
  let round = $state.raw<Guess[]>([]);
  let tries = $state.raw<Try[]>([]);
  let mark = $state.raw<Point>();
  /** How far the picture has travelled, from 0 to 1. */
  let share = $state(0);
  let isReady = $state(false);
  /** The end of the address that a friend sent, until the player draws a round of their own. */
  let friend = $state<string | null>(null);
  const friendIn = (search: string) => invitationIn(new URLSearchParams(search), data.guesses);
  const invitation = $derived(friend === null ? null : friendIn(friend));
  /** The round that the player left for the start of the game. */
  let cancelled = $state.raw<Kept>();
  /** What became of the link for a friend. */
  let link = $state<"copied" | "failed">();
  /** The best score, and the one before this round. */
  let best = $state(0);
  let before = $state(0);
  let map = $state<GuessMap>();
  /** The title of the page. */
  let head = $state<HTMLElement>();
  /** The button that goes on. */
  let main = $state<HTMLButtonElement>();

  /** From the start of the game outward. */
  const regions = $derived(
    [...Map.groupBy(data.guesses, ({ region }) => region)]
      .map(([region, all]) => ({ region, y: all.reduce((sum, { y }) => sum + y, 0) / all.length }))
      .toSorted((a, b) => a.y - b.y)
      .map(({ region }) => region),
  );
  let left = $state.raw<readonly string[]>([]);
  const open = $derived(data.guesses.filter(({ region }) => !left.includes(region)));

  const read = <T,>(key: string, none: T, from = localStorage): T => {
    try {
      return (JSON.parse(from.getItem(key) ?? "null") as T | null) ?? none;
    } catch {
      return none;
    }
  };
  const keep = (key: string, value: unknown, to = localStorage) => {
    try {
      to.setItem(key, JSON.stringify(value));
    } catch {
      // Without a memory, a player only sees pictures again sooner.
    }
  };
  const tryAt = (guess: Guess, spot: Point): Try => {
    const away = between(spot, guess);
    return { guess, mark: spot, away, points: pointsAt(away) };
  };
  const codesOf = (guesses: readonly Guess[]) => guesses.map(({ code }) => code);
  function goOn(kept: Kept) {
    const codes = new Map(data.guesses.map((guess) => [guess.code, guess]));
    const pictures = kept.codes.flatMap((code) => codes.get(code) ?? []);
    // A new version of the site can lack one of its pictures.
    if (pictures.length !== ROUND) return;
    friend = kept.friend;
    [round, left, before] = [pictures, kept.left, kept.before];
    tries = kept.marks.map((spot, at) => tryAt(pictures[at]!, spot));
    mark = kept.mark;
    stage = kept.stage;
    share = 1;
  }
  onMount(() => {
    best = read(BEST, 0);
    const named = friendIn(location.search);
    const kept = read<Kept | null>(LEFT, null, sessionStorage);
    if (named) friend = location.search;
    // The round of this tab goes on, unless the address names another one.
    const isSame = !named || codesOf(named.round).join() === (kept?.friend ? codesOf(friendIn(kept.friend)?.round ?? []).join() : ""); // prettier-ignore
    if (kept && isSame) {
      if (kept.isCancelled) [cancelled, left] = [kept, kept.left];
      else goOn(kept);
    }
    isReady = true;
  });
  // SvelteKit scrolls back while the shorter start of the game still stands there.
  snapshot({
    id: "guess-scroll",
    capture: () => scrollY,
    async restore(top) {
      await tick();
      scrollTo({ top, behavior: "instant" });
    },
  });
  const kept = $derived.by((): Kept | undefined =>
    stage === "start"
      ? undefined
      : {
          friend,
          codes: codesOf(round),
          marks: tries.map(({ mark }) => mark),
          ...(stage === "ask" && mark && { mark }),
          // The picture doesn't travel again.
          stage: stage === "way" ? "answer" : stage,
          before,
          left,
        },
  );
  $effect(() => {
    if (isReady && kept) keep(LEFT, kept, sessionStorage);
  });

  /** What a distance brings, while the player still looks for the place. */
  const scale: Fact[] = [25, 200, 500].map((away) => ({
    label: away === 25 ? `Within ${metres(away)}` : `${metres(away)} away`,
    value: `${pointsAt(away)} points`,
  }));
  const pointsText = (points: number) => `${points} ${points === 1 ? "point" : "points"}`;

  const isPlaying = $derived(stage === "ask" || stage === "way" || stage === "answer");
  const latest = $derived(stage === "ask" ? undefined : tries.at(-1));
  /** The picture that the page shows. */
  const now = $derived(round[Math.min(round.length, tries.length + (stage === "ask" ? 1 : 0)) - 1]);
  const isTold = $derived(stage === "answer");
  const told = $derived({ mark: latest?.mark ?? mark, truth: isTold ? latest?.guess : undefined });
  const total = $derived(tries.reduce((sum, { points }) => sum + points, 0));
  const nearest = $derived(
    latest && data.near.toSorted((a, b) => between(a, latest.mark) - between(b, latest.mark))[0],
  );
  const facts = $derived.by((): Fact[] => {
    if (!latest) return [];
    const away = latest.away * share;
    const points = share === 1 ? latest.points : pointsAt(away);
    return [
      { label: "Distance", value: metres(away) },
      { label: "Points", value: `${points} of ${FULL}` },
      {
        label: "Your mark",
        value: [{ text: "Near " }, { text: nearest!.name, href: nearest!.href }],
      },
      { label: "Total so far", value: pointsText(total - latest.points + points) },
    ];
  });

  /** The next round is one of the player's own. */
  function leaveFriend() {
    if (!friend) return;
    friend = null;
    history.replaceState(history.state, "", location.pathname);
  }
  /** Leads back to the start, which offers to go on with the round. So a press by mistake loses nothing. */
  async function cancel() {
    if (!kept) return;
    cancelled = { ...kept, isCancelled: true };
    keep(LEFT, cancelled, sessionStorage);
    leaveFriend();
    stage = "start";
    scrollTo({ top: 0, behavior: "instant" });
    await tick();
    main?.focus({ preventScroll: true });
  }
  function play() {
    if (stage === "end") leaveFriend();
    round = invitation?.round ?? drawRound(open, read<string[]>(SEEN, []));
    link = undefined;
    tries = [];
    ask();
  }
  function ask() {
    [stage, mark, share] = ["ask", undefined, 0];
    map?.clear();
    scrollTo({ top: 0, behavior: "instant" });
  }
  function setMark(spot: Point) {
    if (stage !== "ask") return;
    mark = { x: spot.x, y: spot.y };
    map?.mark(mark);
  }
  async function tell() {
    if (!mark || !now) return;
    const guess = now;
    tries = [...tries, tryAt(guess, mark)];
    keep(SEEN, [...read<string[]>(SEEN, []).filter((code) => code !== guess.code), guess.code]);
    stage = "way";
    // A narrow window shows the title, the facts and all of the map instead of the picture, which travels there.
    if (matchMedia("(max-width: 62rem)").matches) {
      await tick();
      head?.scrollIntoView({
        block: "start",
        behavior: matchMedia("(prefers-reduced-motion: reduce)").matches ? "instant" : "smooth",
      });
    }
    await map?.travel(guess, (next) => (share = next));
    share = 1;
    stage = "answer";
    // The button was gone while the picture travelled, and the focus with it.
    await tick();
    if (document.activeElement === document.body) main?.focus({ preventScroll: true });
  }
  function go() {
    if (tries.length < round.length) return ask();
    [before, best] = [best, Math.max(best, total)];
    keep(BEST, best);
    stage = "end";
    scrollTo({ top: 0, behavior: "instant" });
  }

  const address = () => `${location.origin}${guessPath}${invitationTo(round, total)}`;
  async function copy() {
    try {
      await navigator.clipboard.writeText(address());
      link = "copied";
    } catch {
      link = "failed";
    }
  }

  const shown = $derived(
    stage === "end"
      ? tries.map(({ guess, mark: { x, y }, away, points }) => ({
          id: `guess-${guess.code}`,
          kind: "places",
          name: guess.name,
          href: `/places/${guess.place}`,
          picture: guess.picture,
          line: `${metres(away)} away, ${pointsText(points)}`,
          spots: [{ x: guess.x, y: 0, z: guess.y }],
          round: [
            { x: guess.x, z: guess.y },
            { x, z: y },
          ],
        }))
      : [],
  );
  tieMap({ rows: () => shown });
  const closest = $derived(tries.toSorted((a, b) => b.points - a.points)[0]);
</script>

<Head
  title={titled(NAME)}
  description="Guess where five pictures of Ardenfall were taken."
  path={guessPath}
/>

{#snippet count()}
  <span class="count">
    Picture {tries.length + (stage === "ask" ? 1 : 0)} of {round.length}
    <button type="button" class="link" onclick={() => void cancel()}>Cancel round</button>
  </span>
{/snippet}
{#snippet choice()}
  <div class="regions">
    {#each regions as region (region)}
      <TickBox
        isOn={!left.includes(region)}
        onchange={() =>
          (left = left.includes(region)
            ? left.filter((each) => each !== region)
            : [...left, region])}
        label={region}
        word={region}
        {isReady}
      />
    {/each}
  </div>
{/snippet}

{#if isPlaying && now}
  <div class="play">
    <div class="grid">
      <div class="shot">
        <Scene picture={now.picture} isBeside alt={isTold ? now.name : "The place to find"}>
          <div bind:this={head}>
            <Title name={isTold ? now.name : "Where is this?"} kind={count} />
          </div>
        </Scene>
      </div>
      <div class="told" class:scale={stage === "ask"}>
        <Facts
          facts={stage === "ask"
            ? [...scale, { label: "Total so far", value: pointsText(total) }]
            : facts}
          isWide
        />
        {#if stage === "ask"}
          <ol class="slots" aria-label="Your round">
            {#each round as { code, name, picture }, at (code)}
              {@const done = tries[at]}
              <li class:now={at === tries.length}>
                <div>
                  {#if done}<img src={picture.srcset.split(" ")[0]} alt={name} />{:else}{at +
                      1}{/if}
                </div>
                {#if done}<p>{pointsText(done.points)}</p>{/if}
              </li>
            {/each}
          </ol>
        {/if}
        <p class="heard" role="status">
          {#if isTold && latest}{now.name}, {metres(latest.away)} away, {pointsText(
              latest.points,
            )}{/if}
        </p>
      </div>
      <div class="map">
        <GuessMap
          bind:this={map}
          names={data.names}
          picture={now.picture}
          {told}
          onMark={setMark}
        />
      </div>
      {#if isTold}
        {@const { opening, met } = data.shown[now.place]!}
        <div class="more">
          <Opening pieces={opening}>
            <p><a href="/places/{now.place}">More about {now.name}</a></p>
          </Opening>
          {#if met}<Part title={met.title}><Cards items={met.cards} isSlim isBeside /></Part>{/if}
        </div>
      {/if}
      <!-- One place for what comes next. It stays in view and covers nothing of the map. -->
      <div class="next">
        {#if stage === "ask" && mark}
          <MainButton onclick={() => void tell()}>Guess</MainButton>
        {:else if stage === "ask"}<p>Mark the place on the map.</p>
        {:else if isTold}
          <MainButton bind:element={main} onclick={go}>
            {tries.length < round.length ? "Next picture" : "See your score"}
          </MainButton>
        {/if}
      </div>
    </div>
  </div>
{:else if stage === "end"}
  <Scene picture={closest?.guess.picture} isLow>
    <Title name="{total} of {ROUND * FULL} points">
      {#snippet kind()}Your score{/snippet}
    </Title>
  </Scene>
  {#snippet endMap()}
    <PlaceMap
      rows={shown}
      centre={undefined}
      name={NAME}
      names={data.names}
      whole="Show all pictures"
      worldMap={null}
    />
  {/snippet}
  {#snippet score()}
    {@const isBetter = before > 0 && total !== before}
    {@const other = invitation?.points ?? null}
    {#if isBetter || other !== null}
      <Opening>
        {#if other !== null}<p>Your friend got {pointsText(other)} with the same pictures.</p>{/if}
        {#if isBetter}
          <p>
            {total < best ? `Your best score is ${best} points.` : "This is your new best score."}
          </p>
        {/if}
      </Opening>
    {/if}
    <div class="begin"><MainButton onclick={play}>Play again</MainButton></div>
    <div class="send">
      <button type="button" class="link" onclick={() => void copy()}>
        Copy a link to this round for a friend
      </button>
      <p role="status">
        {#if link === "copied"}Copied. Whoever opens it gets the same pictures and sees your points
          at the end.
        {:else if link === "failed"}Your browser didn't copy the link. Here it is: {address()}{/if}
      </p>
    </div>
  {/snippet}
  <Page above={score} map={endMap} label="Where the pictures were taken" isMapKept>
    <Part id="guesses" title="Your guesses"><Cards items={shown} isLarge /></Part>
    <Part id="regions" title="Pictures from">{@render choice()}</Part>
  </Page>
{:else}
  <Scene picture={data.scene} position="50% {50 + 100 * (data.scene?.sky ?? 0)}%" isLow>
    <Title name={NAME} />
  </Scene>
  {#snippet above()}
    <Opening>
      {#if invitation}<p>
          A friend sent you this round. You get the same five pictures{invitation.points === null
            ? "."
            : ", and you see their points at the end."}
        </p>{/if}
      <p>
        Mark on the map where each of the five pictures was taken. The closer your mark is, the more
        points you get.
      </p>
    </Opening>
    <div class="begin" class:hidden={!isReady || (!invitation && open.length < ROUND)}>
      <MainButton bind:element={main} onclick={play}>Play</MainButton>
      {#if cancelled}
        <button type="button" class="link" onclick={() => cancelled && goOn(cancelled)}>
          Go on with your last round
        </button>
      {/if}
    </div>
  {/snippet}
  <Page {above}>
    {#if !invitation}<Part id="regions" title="Pictures from">{@render choice()}</Part>{/if}
  </Page>
{/if}

<style>
  .hidden {
    visibility: hidden;
  }
  .regions {
    display: flex;
    flex-wrap: wrap;
    gap: var(--space-2);
  }
  .begin {
    margin-top: var(--space-4);
  }
  .begin:first-child {
    margin-top: 0;
  }
  .send {
    max-width: 34rem;
    margin-top: var(--space-3);
    overflow-wrap: anywhere;
  }
  .begin > .link {
    display: block;
    min-height: 2.75rem;
    margin-top: var(--space-2);
  }
  .count > .link {
    min-height: 2.75rem;
    margin-left: var(--space-3);
  }
  /* The pictures of the round on the free ground below the facts. A narrow window has the map there. */
  .slots {
    display: grid;
    grid-template-columns: repeat(5, minmax(0, 1fr));
    gap: var(--space-2);
    margin: var(--space-4) 0 0;
    padding: 0;
    list-style: none;
  }
  .slots div {
    display: grid;
    place-items: center;
    aspect-ratio: 16 / 9;
    background: var(--panel);
    color: var(--ink-soft);
    font: var(--font-group);
  }
  .slots img {
    width: 100%;
    height: 100%;
    object-fit: cover;
  }
  .slots .now div {
    color: var(--ink);
    box-shadow: inset 0 -3px var(--beam);
  }
  .slots p {
    margin: var(--space-1) 0 0;
    color: var(--ink-soft);
    font: var(--font-small);
  }
  .play {
    container-type: inline-size;
  }
  .grid {
    --sides: max(var(--gutter), 50cqw - 45rem);
    display: grid;
    grid-template-columns: minmax(0, 1fr);
  }
  .told,
  .more {
    padding: var(--space-3) var(--sides) 0;
  }
  .more {
    padding-top: var(--space-4);
  }
  .more > :global(.opening) {
    margin-top: 0;
  }
  /* Only for screen readers, because the title and the facts say it. */
  .heard {
    position: absolute;
    width: 1px;
    height: 1px;
    overflow: hidden;
    clip-path: inset(50%);
  }
  .next {
    --strip: 4.75rem;
    position: sticky;
    bottom: 0;
    z-index: 2;
    display: grid;
    align-items: center;
    min-height: var(--strip);
    padding: var(--space-2) var(--sides);
    background: var(--ground);
    font: var(--font-lead);
  }
  .map {
    /* A phone shows all of it between the title and the strip. */
    height: clamp(17rem, 100svh - 56.25vw - 14rem, 34rem);
  }
  /* The text goes below it, as it does below the line to the map on other pages. */
  @media (max-width: 62rem) {
    .scale {
      display: none;
    }
    .next {
      border-top: 1px solid var(--line-control);
      background: var(--ground-deep);
    }
  }
  @media (max-width: 40rem) {
    .more {
      padding-bottom: var(--space-5);
    }
  }
  /* Here the title stands on the picture. */
  @media (min-width: 40.01rem) {
    .map {
      height: clamp(20rem, 100svh - 56.25vw - 9.5rem, 34rem);
    }
  }
  /* The picture ends where the map begins, and both begin below the header. */
  @media (min-width: 62.01rem) {
    .grid {
      grid-template-columns: 66cqw minmax(0, 1fr);
      grid-template-rows: auto auto 1fr;
      min-height: calc(100svh - var(--header));
    }
    .shot,
    .told,
    .more {
      grid-column: 1;
    }
    .told,
    .more {
      padding-right: var(--space-5);
    }
    .more {
      padding-bottom: var(--space-6);
    }
    .map,
    .next {
      position: sticky;
      grid-area: 1 / 2 / -1 / 3;
    }
    .map {
      top: var(--header);
      height: calc(100svh - var(--header) - 5.75rem);
    }
    .next {
      --strip: 5.75rem;
      align-self: end;
      padding: 0 var(--gutter) var(--space-3) var(--space-3);
    }
  }
</style>
