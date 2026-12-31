<script lang="ts">
  import { onMount, tick } from "svelte";
  import Head from "#lib/components/Head.svelte";
  import { titled } from "#lib/build.ts";
  import { between, drawRound, FULL, metres, pointsAt, ROUND } from "#lib/guess.ts";
  import type { Point } from "#lib/map/camera.ts";
  import Cards from "./Cards.svelte";
  import Facts from "./Facts.svelte";
  import type { Fact } from "./facts.ts";
  import type { Guess, GuessPageData } from "./guesses.server.ts";
  import GuessMap from "./GuessMap.svelte";
  import { tieMap } from "./maptie.svelte.ts";
  import Opening from "./Opening.svelte";
  import Page from "./Page.svelte";
  import Part from "./Part.svelte";
  import PlaceMap from "./PlaceMap.svelte";
  import Scene from "./Scene.svelte";
  import TickBox from "./TickBox.svelte";
  import Title from "./Title.svelte";

  const { data }: { data: GuessPageData } = $props();
  const NAME = "Where is this?";
  const [SEEN, BEST] = ["where-seen", "where-best"];

  interface Try {
    guess: Guess;
    mark: Point;
    away: number;
    points: number;
  }
  /** `ask` waits for a mark, and `way` shows the picture travelling to its place. */
  let stage = $state<"start" | "ask" | "way" | "answer" | "end">("start");
  let round = $state.raw<Guess[]>([]);
  let tries = $state.raw<Try[]>([]);
  let mark = $state.raw<Point>();
  /** How far the picture has travelled, from 0 to 1. */
  let share = $state(0);
  let isReady = $state(false);
  /** The best score, and the one before this round. */
  let best = $state(0);
  let before = $state(0);
  let map = $state<GuessMap>();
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

  const read = <T,>(key: string, none: T): T => {
    try {
      return (JSON.parse(localStorage.getItem(key) ?? "null") as T | null) ?? none;
    } catch {
      return none;
    }
  };
  const keep = (key: string, value: unknown) => {
    try {
      localStorage.setItem(key, JSON.stringify(value));
    } catch {
      // Without a memory, a player only sees pictures again sooner.
    }
  };
  onMount(() => {
    best = read(BEST, 0);
    isReady = true;
  });

  const pointsText = (points: number) => `${points} ${points === 1 ? "point" : "points"}`;

  const isPlaying = $derived(stage === "ask" || stage === "way" || stage === "answer");
  const latest = $derived(stage === "ask" ? undefined : tries.at(-1));
  /** The picture that the page shows. */
  const now = $derived(round[Math.min(round.length, tries.length + (stage === "ask" ? 1 : 0)) - 1]);
  const isTold = $derived(stage === "answer");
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

  function play() {
    const asked = new URLSearchParams(location.search).get("round")?.split(".") ?? [];
    const known = asked.flatMap((code) => data.guesses.find((guess) => guess.code === code) ?? []);
    round = known.length === ROUND ? known : drawRound(open, read<string[]>(SEEN, []));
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
    const away = between(mark, guess);
    tries = [...tries, { guess, mark, away, points: pointsAt(away) }];
    keep(SEEN, [...read<string[]>(SEEN, []).filter((code) => code !== guess.code), guess.code]);
    stage = "way";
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

<Head title={titled(NAME)} description="Guess where five pictures of Ardenfall were taken." />

{#snippet count()}Picture {tries.length + (stage === "ask" ? 1 : 0)} of {round.length}{/snippet}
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
{#snippet button(text: string, onclick: () => void, isShown = true)}
  <button type="button" class="button quiet" class:hidden={!isShown} bind:this={main} {onclick}>
    {text}
  </button>
{/snippet}

{#if isPlaying && now}
  <div class="play">
    <div class="grid">
      <div class="shot">
        <Scene picture={now.picture} isBeside alt={isTold ? now.name : "The place to find"}>
          <div class="named">
            <div><Title name={isTold ? now.name : NAME} kind={count} /></div>
            {#if stage === "ask"}{@render button("Guess", () => void tell(), mark !== undefined)}
            {:else if isTold}
              {@render button(tries.length < round.length ? "Next picture" : "See your score", go)}
            {/if}
          </div>
        </Scene>
      </div>
      <div class="told">
        {#if stage === "ask"}
          <Opening>
            <p>Mark the place on the map.</p>
          </Opening>
        {:else}
          <Facts {facts} isWide />
          <p class="heard" role="status">
            {#if isTold && latest}{now.name}, {metres(latest.away)} away, {pointsText(
                latest.points,
              )}{/if}
          </p>
        {/if}
      </div>
      <div class="map">
        <GuessMap bind:this={map} names={data.names} picture={now.picture} onMark={setMark} />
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
    </div>
  </div>
{:else if stage === "end"}
  <Scene picture={closest?.guess.picture}>
    <div class="named">
      <div>
        <Title name="{total} of {ROUND * FULL} points">
          {#snippet kind()}{NAME}{/snippet}
        </Title>
      </div>
      {@render button("Play again", play)}
    </div>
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
    <Opening>
      <p>{total < best ? `Your best score is ${best} points.` : "This is your new best score."}</p>
    </Opening>
  {/snippet}
  <Page
    above={before > 0 && total !== before ? score : undefined}
    map={endMap}
    label="Where the pictures were taken"
    isMapKept
  >
    <Part id="guesses" title="Your guesses"><Cards items={shown} isLarge /></Part>
    <Part id="regions" title="Pictures from">{@render choice()}</Part>
  </Page>
{:else}
  <Scene picture={data.scene} position="50% {50 + 100 * (data.scene?.sky ?? 0)}%">
    <div class="named">
      <div><Title name={NAME} /></div>
      {@render button("Play", play, isReady && open.length >= ROUND)}
    </div>
  </Scene>
  {#snippet above()}
    <Opening>
      <p>
        Mark on the map where each of the five pictures was taken. The closer your mark is, the more
        points you get.
      </p>
    </Opening>
  {/snippet}
  <Page {above}>
    <Part id="regions" title="Pictures from">{@render choice()}</Part>
  </Page>
{/if}

<style>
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
  .hidden {
    visibility: hidden;
  }
  .regions {
    display: flex;
    flex-wrap: wrap;
    gap: var(--space-2);
  }
  .play {
    container-type: inline-size;
  }
  .grid {
    --sides: max(var(--gutter), 50cqw - 45rem);
    display: grid;
    grid-template-columns: minmax(0, 1fr);
    padding-bottom: var(--space-6);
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
  .map {
    /* Low enough that a phone shows all of it below the picture and the facts. */
    height: clamp(19rem, 100svh - 56.25vw - 19.5rem, 34rem);
  }
  /* Here the title stands on the picture. */
  @media (min-width: 40.01rem) {
    .map {
      height: clamp(20rem, 100svh - 56.25vw - 12rem, 34rem);
    }
  }
  @media (max-width: 62rem) {
    .told :global(.opening) {
      margin-top: 0;
    }
  }
  /* The picture ends where the map begins, and both begin below the header. */
  @media (min-width: 62.01rem) {
    .grid {
      grid-template-columns: 66cqw minmax(0, 1fr);
      grid-template-rows: auto auto 1fr;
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
    .map {
      position: sticky;
      top: var(--header);
      grid-area: 1 / 2 / -1 / 3;
      height: calc(100svh - var(--header));
    }
  }
</style>
