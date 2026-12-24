<script lang="ts">
  import { onMount, tick, untrack } from "svelte";
  import { fade } from "svelte/transition";
  import { replaceState } from "$app/navigation";
  import type { WorldMap } from "../../../../pipeline/src/map/world.ts";
  import MapControls from "#lib/components/MapControls.svelte";
  import type { Point, View } from "#lib/map/camera.ts";
  import type { Box } from "#lib/map/labels.ts";
  import type { Moment } from "#lib/map/stage.ts";
  import type { World, WorldMark } from "#lib/map/world.ts";
  import KindIcon from "./KindIcon.svelte";
  import MapList from "./MapList.svelte";
  import MapSearch, { type Wish } from "./MapSearch.svelte";
  import { kinds, marksOf, slug, type Mark, type MarkRow, type Region } from "./marks.ts";

  interface Props {
    map: WorldMap;
    regions: Region[];
    /** The rows that the page comes with. `marks.json` holds the others. */
    rows: MarkRow[];
    counts: { id: string; sure: number; unsure: number }[];
  }
  const { map, regions, rows, counts }: Props = $props();

  const side = $derived(map.tileSize / 2 ** map.minZoom);
  const coarse = $derived(
    map.tiles
      .filter((tile) => tile.startsWith(`${map.minZoom}/`))
      .map((tile) => {
        const [, x, y] = tile.split("/").map(Number) as [number, number, number];
        return { tile, x: x * side, y: -(y + 1) * side };
      }),
  );

  const countOf = (id: string) => counts.find((count) => count.id === id)!;
  const kindOf = (id: string) => kinds.find((kind) => kind.id === id)!;
  /** The kinds that the page can show without `marks.json`. */
  const ready = kinds.filter(({ first }) => first).map(({ id }) => id);

  let rest = $state.raw<MarkRow[]>();
  /** Marks keep their names in the address when the rest comes, because the first rows stay first. */
  const marks = $derived(marksOf([...rows, ...(rest ?? [])]));

  let shown = $state.raw<string[]>([]);
  let unsure = $state(false);
  let selected = $state.raw<Mark>();
  let beside = $state.raw<Mark[]>([]);
  /** The mark that the address names, until it is there. */
  let wanted = $state<string>();
  /** What the reader has looked for, with every spot of it. */
  let found = $state.raw<{ wish: Wish; name: string; href?: string; marks: Mark[] }>();
  /** The kinds of ways that the reader wants to see of it. Without a choice, that is all. */
  let ways = $state.raw<string[]>([]);
  /** Whether the list of the marks in view is open. */
  let listing = $state(false);

  let pane = $state<HTMLElement>()!;
  let bar = $state<HTMLElement>()!;
  let panel = $state<HTMLElement>();
  let controls = $state<HTMLElement>();
  let lister = $state<HTMLElement>();
  let legend = $state<HTMLElement>();
  let world = $state.raw<World>();
  /** The map after its last movement, for what doesn't have to follow every frame. */
  let settled = $state.raw<Moment>();
  let moment: Moment | undefined;
  let limits = $state({ canZoomIn: true, canZoomOut: false });
  let failed = $state(false);
  let unloaded = $state(false);
  let pointed = $state.raw<{ mark: Mark; at: Point }>();
  let arrow = $state.raw<{ x: number; y: number; turn: number }>();

  const isSure = ({ row }: Mark) => row.unconfirmed === undefined;
  /** The most important kind lies on top, and what is certain above what isn't. */
  const order = new Map(kinds.map(({ id }, index) => [id, index]));
  const rank = (mark: Mark) => order.get(mark.row.kind)! + (isSure(mark) ? 0 : kinds.length);
  const visible = $derived(
    marks
      .filter((mark) => shown.includes(mark.row.kind) && (unsure || isSure(mark)))
      .sort((a, b) => rank(b) - rank(a)),
  );
  const hits = $derived(
    found?.marks
      .filter((mark) => unsure || isSure(mark))
      .filter(({ row }) => ways.length === 0 || ways.includes(row.kind)),
  );
  /** What a press can mean. */
  const reachable = $derived(hits ?? visible);
  const unsureCount = $derived(
    found
      ? found.marks.filter((mark) => !isSure(mark)).length
      : shown.reduce((sum, id) => sum + countOf(id).unsure, 0),
  );
  const foundWays = $derived(
    found
      ? kinds
          .map(({ id }) => id)
          .filter((id) => found!.marks.some((m) => m.row.kind === id && (unsure || isSure(m))))
      : [],
  );

  /** The marks in view, and what a reader has looked for that lies elsewhere. */
  const [near, far] = $derived.by((): [Mark[], Mark[]] => {
    if (!settled || !(hits || listing)) return [[], []];
    const { at, size } = settled;
    const { left, right, top, bottom } = free(size, true);
    const middle = { x: (left + right) / 2, y: (top + bottom) / 2 };
    const inside: { mark: Mark; away: number }[] = [];
    const outside: Mark[] = [];
    for (const mark of reachable) {
      const { x, y } = at(mark);
      if (x > left && x < right && y > top && y < bottom)
        inside.push({ mark, away: Math.hypot(x - middle.x, y - middle.y) });
      else outside.push(mark);
    }
    // What a reader has looked for already comes with the best way first.
    if (!hits) inside.sort((a, b) => a.away - b.away);
    return [inside.map(({ mark }) => mark), hits ? outside : []];
  });

  let loading: Promise<void> | undefined;
  function load() {
    return (loading ??= fetch("/map/marks.json")
      .then(async (answer) => {
        if (!answer.ok) throw new Error(`marks.json: ${answer.status}`);
        rest = (await answer.json()) as MarkRow[];
        unloaded = false;
      })
      .catch((error: unknown) => {
        console.error(error);
        unloaded = true;
        loading = undefined;
      }));
  }
  $effect(() => {
    if (unsure || shown.some((id) => !ready.includes(id))) void load();
  });

  const worldMark = ({ id, row, x, y }: Mark): WorldMark => ({
    id,
    x,
    y,
    kind: row.kind,
    unconfirmed: row.unconfirmed !== undefined,
    ...(row.kind === "places" || row.kind === "interiors" ? { name: row.name } : {}),
    ...(row.isTown ? { isTown: true } : {}),
  });
  $effect(() => world?.show(visible.map(worldMark)));
  $effect(() => world?.find(hits?.map(worldMark)));
  $effect(() => world?.select(selected && worldMark(selected)));
  $effect(() => {
    if (!wanted) return;
    const mark = marks.find(({ id }) => id === wanted);
    if (!mark) return;
    wanted = undefined;
    // Without a view in the address, the mark decides what the map shows.
    untrack(() => (world && !moved ? void choose(mark) : select(mark)));
  });

  /** What lies over the map, in the pixels of the map. */
  function covers(): Box[] {
    const { left, top } = pane.getBoundingClientRect();
    return [...bar.children, controls, lister, legend, isOpen ? panel : undefined].flatMap(
      (element) => {
        if (!element) return [];
        const box = element.getBoundingClientRect();
        return [
          {
            left: box.left - left,
            right: box.right - left,
            top: box.top - top,
            bottom: box.bottom - top,
          },
        ];
      },
    );
  }
  const barEnd = () => bar.getBoundingClientRect().bottom - pane.getBoundingClientRect().top;
  /** The part of the map that neither the bar nor the panel covers. */
  function free(size: { width: number; height: number }, withPanel = isOpen): Box {
    const box = pane.getBoundingClientRect();
    const part = { left: 0, right: size.width, top: barEnd(), bottom: size.height };
    if (panel && withPanel) {
      const over = panel.getBoundingClientRect();
      if (over.width > size.width * 0.7) part.bottom = Math.min(over.top - box.top, size.height);
      else part.left = over.right - box.left;
    }
    return part;
  }

  function point() {
    if (!selected || !moment) return (arrow = undefined);
    const { x, y } = moment.at(selected);
    const { left, right, top, bottom } = free(moment.size);
    if (x > left && x < right && y > top && y < bottom) return (arrow = undefined);
    const inside = {
      x: Math.min(Math.max(x, left + 32), right - 32),
      y: Math.min(Math.max(y, top + 32), bottom - 32),
    };
    arrow = { ...inside, turn: Math.atan2(y - inside.y, x - inside.x) };
  }
  // The panel has its size only after it is there.
  $effect(() => {
    void selected;
    void isOpen;
    point();
    // Names make room for the panel.
    world?.refresh();
  });
  /** What stands at a place or around it. */
  const here = $derived.by(() => {
    if (!selected || found || selected.row.kind !== "places") return [];
    const { name } = selected.row;
    const around = marks.filter(
      (mark) =>
        ["quests", "shops", "travel"].includes(mark.row.kind) &&
        isSure(mark) &&
        (mark.row.where === name || mark.row.where.endsWith(` of ${name}`)),
    );
    // A quest that several people start stands there once.
    return [
      ...Map.groupBy(around, ({ row }) => `${row.where}/${row.kind}/${row.name}`).values(),
    ].map((same) => same[0]!);
  });

  /** All marks that lie so close to this one that a press can't tell them apart. */
  function stackAt(mark: Mark): Mark[] {
    if (!moment) return [];
    const at = moment.at(mark);
    return reachable
      .filter((other) => {
        const { x, y } = moment!.at(other);
        return Math.hypot(x - at.x, y - at.y) < 14;
      })
      .reverse();
  }
  function select(mark: Mark | undefined) {
    pointed = undefined;
    selected = mark;
    beside = mark ? stackAt(mark) : [];
    panel?.scrollTo(0, 0);
  }
  /** A press on the map. Another press on the same stack takes the next one of it. */
  function press(id: string | undefined) {
    const mark = reachable.find((each) => each.id === id);
    const at = selected && mark && beside.length > 1 ? beside.indexOf(selected) : -1;
    if (at >= 0 && beside.includes(mark!)) {
      const stack = beside;
      select(stack[(at + 1) % stack.length]);
      beside = stack;
    } else select(mark);
    write();
  }
  /** Chooses a mark away from the map, and brings it into view when it isn't there. */
  async function choose(mark: Mark) {
    select(mark);
    write();
    await tick();
    if (!moment) return;
    const { left, right, top, bottom } = free(moment.size, true);
    const { x, y } = moment.at(mark);
    const isNear = x > left + 24 && x < right - 24 && y > top + 24 && y < bottom - 24;
    if (!isNear) world?.reach(mark, free(moment.size, true));
  }

  async function look(wish: Wish, moves = true) {
    let next: typeof found;
    if ("item" in wish) {
      try {
        const answer = await fetch(`/map/items/${wish.item}.json`);
        if (!answer.ok) throw new Error(`${wish.item}: ${answer.status}`);
        const { name, rows: own } = (await answer.json()) as { name: string; rows: MarkRow[] };
        const href = `/items/${wish.item}`;
        const all = marksOf(own).map((mark) => ({ ...mark, id: `${wish.item}/${mark.id}` }));
        next = { wish, name, href, marks: all };
      } catch (error) {
        console.error(error);
        unloaded = true;
        return;
      }
    } else {
      await load();
      const own = marks.filter(
        ({ row }) => `${row.kind}/${row.id ?? slug(row.name)}` === wish.marks,
      );
      if (own.length === 0) return;
      // A single one needs no list.
      if (own.length === 1) {
        close();
        if (own[0]!.row.unconfirmed) unsure = true;
        if (moves) await choose(own[0]!);
        else select(own[0]);
        return write();
      }
      next = { wish, name: own[0]!.row.name, marks: own };
    }
    select(undefined);
    listing = false;
    ways = [];
    found = next;
    // The panel covers a part of the map only once it is there.
    await tick();
    if (moves && moment) {
      const { at, size } = moment;
      const { left, right, top, bottom } = free(size, true);
      const spots = next.marks.filter(isSure);
      const isThere = (mark: Mark) => {
        const { x, y } = at(mark);
        return x > left && x < right && y > top && y < bottom;
      };
      // Who has chosen a part of the map keeps it, as long as something is there.
      const isEnough = moved ? spots.some(isThere) : spots.every(isThere);
      if (!isEnough && spots.length > 0) world?.frame(spots, free(size, true));
    }
    write();
  }

  function toggle(id: string) {
    shown = shown.includes(id) ? shown.filter((other) => other !== id) : [...shown, id];
    if (selected && !found && !shown.includes(selected.row.kind)) select(undefined);
    touched = true;
    write();
  }
  /** Closes one thing after the other: the mark, then what was looked for, then the list. */
  function back() {
    if (selected) select(undefined);
    else close();
    write();
  }
  function close() {
    select(undefined);
    found = undefined;
    listing = false;
    ways = [];
  }
  const isOpen = $derived(selected !== undefined || found !== undefined || listing);

  /** Whether the reader has chosen kinds, so that the address has to name them. */
  let touched = false;
  /** Whether the reader has moved the map. */
  let moved = false;
  let writing = 0;
  /** Puts what the map shows into the address, so that a copied one shows the same. */
  function write() {
    clearTimeout(writing);
    writing = window.setTimeout(() => {
      const parts: string[] = [];
      if (touched) parts.push(`show=${shown.join(",")}`);
      if (unsure) parts.push("unconfirmed=1");
      if (found)
        parts.push("item" in found.wish ? `item=${found.wish.item}` : `find=${found.wish.marks}`);
      if (moved && world) {
        const { x, y, zoom } = world.view();
        parts.push(`at=${x.toFixed(0)},${y.toFixed(0)},${zoom.toFixed(2)}`);
      }
      // The marks of an item belong to the search and have no name of their own.
      const named = selected && !(found && "item" in found.wish) ? selected.id : wanted;
      if (named) parts.push(`mark=${named}`);
      const address = parts.length > 0 ? `?${parts.join("&")}` : location.pathname;
      // eslint-disable-next-line svelte/no-navigation-without-resolve -- the page stays the same
      replaceState(address, {});
    }, 250);
  }
  const atHome = ({ x, y, zoom }: View, home: View) =>
    Math.hypot(x - home.x, y - home.y) < 1 && Math.abs(zoom - home.zoom) < 0.01;

  onMount(() => {
    const { searchParams } = new URL(location.href);
    const isWide = matchMedia("(min-width: 60rem)").matches;
    const chosen = searchParams.get("show");
    touched = chosen !== null;
    shown =
      chosen === null
        ? kinds
            .filter(({ first }) => first === "everywhere" || (first && isWide))
            .map(({ id }) => id)
        : kinds.map(({ id }) => id).filter((id) => chosen.split(",").includes(id));
    unsure = searchParams.has("unconfirmed");
    wanted = searchParams.get("mark") ?? undefined;
    const numbers = searchParams.get("at")?.split(",").map(Number);
    const first: View | undefined =
      numbers?.length === 3 && numbers.every(Number.isFinite)
        ? { x: numbers[0]!, y: numbers[1]!, zoom: numbers[2]! }
        : undefined;
    moved = first !== undefined;
    if (wanted && !marks.some(({ id }) => id === wanted)) void load();
    const [item, name] = [searchParams.get("item"), searchParams.get("find")];
    const wish: Wish | undefined = item ? { item } : name ? { marks: name } : undefined;

    let gone = false;
    let mounted: World | undefined;
    const giveUp = (error?: unknown) => {
      if (error) console.error(error);
      if (!gone) failed = true;
    };
    const color = getComputedStyle(pane);
    const isNamed = ({ kind }: MarkRow) => kind === "places" || kind === "interiors";
    Promise.all([import("#lib/map/world.ts"), fetch("/map/names.json")])
      .then(async ([{ mountWorld }, answer]) => {
        if (!answer.ok) throw new Error(`names.json: ${answer.status}`);
        mounted = await mountWorld({
          container: pane,
          map,
          tileUrl: (tile) => `/tiles/${tile}.webp`,
          looks: kinds.map(({ id, tone, drawing }) => ({
            id,
            drawing,
            colour: color.getPropertyValue(tone).trim(),
          })),
          regions,
          names: [
            ...rows.filter(isNamed).map((row) => row.name),
            ...((await answer.json()) as string[]),
          ],
          first,
          covers,
          top: barEnd,
          onSelect: press,
          onPoint(id, at) {
            const mark = id && reachable.find((other) => other.id === id);
            pointed = mark ? { mark, at } : undefined;
          },
          onMove(next) {
            moment = next;
            if (!next.still) pointed = undefined;
            point();
            if (!next.still || !mounted || settled?.view === next.view) return;
            settled = next;
            moved = !atHome(next.view, mounted.home());
            write();
          },
          onZoom: (next) => (limits = next),
          onLost: () => giveUp(new Error("The browser took the canvas back")),
        });
        if (gone) return mounted.destroy();
        world = mounted;
        settled = moment;
        // What lies beside the mark of the address is known only now.
        if (selected) await (first ? select(selected) : choose(selected));
        if (wish) await look(wish, first === undefined);
      })
      .catch(giveUp);
    return () => {
      gone = true;
      clearTimeout(writing);
      mounted?.destroy();
    };
  });
</script>

<svelte:window
  onkeydown={(event) => {
    if (event.key === "Escape" && isOpen) back();
  }}
/>

{#snippet list()}
  <div class="list">
    {#each kinds.filter(({ first }) => first) as { id, title } (id)}
      <h2>{title}</h2>
      <ul>
        {#each rows.filter(({ kind }) => kind === id) as row, index (index)}
          <li>{row.name}{row.where && row.where !== row.name ? `, ${row.where}` : ""}</li>
        {/each}
      </ul>
    {/each}
  </div>
{/snippet}

{#if failed}
  {@render list()}
{:else}
  <div class="world" class:open={isOpen}>
    <!-- svelte-ignore a11y_no_noninteractive_tabindex -->
    <div
      class="pane"
      bind:this={pane}
      tabindex="0"
      role="application"
      aria-label="Map of Ardenfall. The arrow keys move it, plus and minus zoom."
    ></div>

    {#if !world}
      <!-- The land shows at once, and the movable map takes its place. -->
      <svg
        class="still"
        viewBox="{map.west} {-map.north} {map.east - map.west} {map.north - map.south}"
        aria-hidden="true"
        out:fade={{ duration: 320 }}
      >
        {#each coarse as { tile, x, y } (tile)}
          <image href="/tiles/{tile}.webp" {x} {y} width={side} height={side} />
        {/each}
      </svg>
    {/if}

    <div class="bar" bind:this={bar}>
      <MapSearch {marks} {load} onpick={(wish) => void look(wish)} />
      <div class="kinds" role="group" aria-label="Shown on the map">
        {#each kinds as { id, title } (id)}
          {#if countOf(id).sure + countOf(id).unsure > 0}
            <button type="button" aria-pressed={shown.includes(id)} onclick={() => toggle(id)}>
              <KindIcon {id} />{title}
            </button>
          {/if}
        {/each}
        {#if unsureCount > 0}
          <button
            type="button"
            aria-pressed={unsure}
            onclick={() => {
              unsure = !unsure;
              if (selected?.row.unconfirmed) select(undefined);
              write();
            }}
          >
            <span class="question" aria-hidden="true">?</span>{unsureCount} unconfirmed
          </button>
        {/if}
      </div>
    </div>

    {#if world}
      <MapControls
        bind:element={controls}
        map={world}
        {limits}
        hint={null}
        whole="Show the whole map"
      />
      <button
        type="button"
        class="lister"
        bind:this={lister}
        aria-label="List of the marks in view"
        aria-pressed={listing}
        onclick={() => {
          const next = !listing;
          close();
          listing = next;
          write();
        }}
      >
        <svg viewBox="0 0 20 20" aria-hidden="true"><path d="M3 5h14M3 10h14M3 15h14" /></svg>
      </button>
    {/if}

    {#if pointed && pointed.mark !== selected}
      <p class="tip" style:left="{pointed.at.x}px" style:top="{pointed.at.y}px">
        {pointed.mark.row.name}
      </p>
    {/if}

    {#if arrow && selected && world}
      <button
        type="button"
        class="arrow"
        style:left="{arrow.x}px"
        style:top="{arrow.y}px"
        aria-label="Show {selected.row.name} on the map"
        onclick={() => moment && selected && world?.reach(selected, free(moment.size))}
      >
        <svg viewBox="0 0 24 24" aria-hidden="true" style:rotate="{arrow.turn}rad">
          <path d="M3 12h16M13 5l7 7-7 7" />
        </svg>
      </button>
    {/if}

    <section class="panel" class:open={isOpen} aria-label="Details" bind:this={panel}>
      {#if isOpen}
        <button
          type="button"
          class="close"
          aria-label={selected && (found || listing) ? "Back to the list" : "Close"}
          onclick={() => {
            back();
            pane.focus({ preventScroll: true });
          }}
        >
          <svg viewBox="0 0 20 20" aria-hidden="true"><path d="M5 5l10 10M15 5L5 15" /></svg>
        </button>
      {/if}
      {#if selected}
        {@const { row } = selected}
        <div aria-live="polite">
          <p class="kind" style:--tone="var({kindOf(row.kind).tone})">
            <KindIcon id={row.kind} unconfirmed={row.unconfirmed !== undefined} />
            {found?.name ?? kindOf(row.kind).title}
          </p>
          <h2>
            {#if row.href}<a href={row.href}>{row.name}</a>{:else}{row.name}{/if}
          </h2>
          {#if row.where && row.where !== row.name}<p class="where">{row.where}</p>{/if}
          {#each row.lines as line, index (index)}<p>{line}</p>{/each}
          {#if row.unconfirmed}
            <p class="doubt"><b>Unconfirmed.</b> {row.unconfirmed}</p>
          {/if}
        </div>
        <MapList
          marks={here}
          within={row.name}
          onselect={(mark) => void choose(mark)}
          onpoint={(mark) => world?.point(mark && worldMark(mark))}
        />
        {#if beside.length > 1}
          <h3>Also here</h3>
          <ul>
            {#each beside.filter((mark) => mark !== selected) as mark (mark.id)}
              <li>
                <button
                  type="button"
                  onclick={() => {
                    const all = beside;
                    select(mark);
                    beside = all;
                    write();
                  }}
                >
                  <KindIcon id={mark.row.kind} unconfirmed={mark.row.unconfirmed !== undefined} />
                  <span>
                    {mark.row.name}
                    {#if mark.row.lines[0]}<small>{mark.row.lines[0]}</small>{/if}
                  </span>
                </button>
              </li>
            {/each}
          </ul>
        {/if}
      {:else if found}
        <h2>
          {#if found.href}<a href={found.href}>{found.name}</a>{:else}{found.name}{/if}
        </h2>
        {#if foundWays.length > 1}
          <div class="ways" role="group" aria-label="Ways">
            {#each foundWays as id (id)}
              <button
                type="button"
                aria-pressed={ways.includes(id)}
                onclick={() =>
                  (ways = ways.includes(id) ? ways.filter((way) => way !== id) : [...ways, id])}
              >
                <KindIcon {id} />{kindOf(id).title}
              </button>
            {/each}
          </div>
        {/if}
        {#if near.length + far.length === 0}<p class="where">No known place.</p>{/if}
        <MapList
          marks={near}
          onselect={(mark) => void choose(mark)}
          onpoint={(mark) => world?.point(mark && worldMark(mark))}
        />
        {#if far.length > 0}
          {#if near.length > 0}<p class="elsewhere">Out of view</p>{/if}
          <MapList
            marks={far}
            onselect={(mark) => void choose(mark)}
            onpoint={(mark) => world?.point(mark && worldMark(mark))}
          />
        {/if}
      {:else if listing}
        <h2>In view</h2>
        {#if near.length === 0}<p class="where">No marks here.</p>{/if}
        <MapList
          marks={near}
          onselect={(mark) => void choose(mark)}
          onpoint={(mark) => world?.point(mark && worldMark(mark))}
        />
      {/if}
    </section>

    <p class="legend" bind:this={legend}>
      {#if unloaded}<span role="status">Some marks didn't load.</span>{/if}
      Map: Spellcast Studios
    </p>
  </div>
  <noscript>
    <style>
      .world {
        display: none !important;
      }
    </style>
    {@render list()}
  </noscript>
{/if}

<style>
  .world {
    --edge: 0.625rem;
    position: relative;
    height: calc(100svh - var(--header));
    min-height: 20rem;
    overflow: hidden;
    background: var(--ground-deep);
  }
  .pane {
    position: absolute;
    inset: 0;
    overflow: hidden;
    cursor: grab;
    touch-action: none;
    user-select: none;
  }
  .pane:active {
    cursor: grabbing;
  }
  .pane:focus-visible {
    outline-offset: -4px;
  }

  /* The same place as the first view of the movable map. */
  .still {
    position: absolute;
    inset: 7.25rem 0.75rem 0.75rem;
    width: calc(100% - 1.5rem);
    height: calc(100% - 8rem);
    pointer-events: none;
  }
  @media (min-width: 95rem) {
    .still {
      top: 4.125rem;
      height: calc(100% - 4.875rem);
    }
  }

  /* Between its buttons the bar lets the map have the mouse. */
  .bar {
    position: absolute;
    top: var(--edge);
    left: var(--edge);
    z-index: 4;
    display: flex;
    align-items: start;
    gap: 0.625rem;
    max-width: calc(100% - 5rem);
    pointer-events: none;
  }
  .bar > :global(*) {
    pointer-events: auto;
  }
  .kinds,
  .ways {
    display: flex;
    flex-wrap: wrap;
    gap: 0.375rem;
  }
  .kinds button,
  .ways button {
    display: flex;
    flex: none;
    align-items: center;
    gap: 0.375rem;
    height: 2.75rem;
    padding: 0 0.875rem 0 0.5rem;
    border: 0;
    background: var(--ground-deep);
    clip-path: var(--chipped);
    color: var(--ink-soft);
    font: inherit;
    font-size: var(--text-small);
    white-space: nowrap;
    cursor: pointer;
    transition:
      background var(--quick),
      color var(--quick);
  }
  .kinds button[aria-pressed="true"],
  .ways button[aria-pressed="true"] {
    background: var(--panel-raised);
    color: var(--ink);
    font-weight: 800;
  }
  .kinds button[aria-pressed="false"] :global(svg) {
    opacity: 0.45;
  }
  .kinds button:hover,
  .ways button:hover {
    color: var(--beam);
  }
  .kinds button:focus-visible,
  .ways button:focus-visible {
    outline-offset: -4px;
  }
  .question {
    display: grid;
    place-items: center;
    width: 1.5rem;
    height: 1.5rem;
    border: 2px dashed currentColor;
    border-radius: 50%;
    font-weight: 800;
    line-height: 1;
  }

  .bar > :global(.search) {
    width: 21rem;
  }

  .panel {
    position: absolute;
    top: 4rem;
    left: var(--edge);
    z-index: 3;
    width: 21rem;
    max-height: calc(100% - 4.625rem);
    overflow-y: auto;
    overscroll-behavior: contain;
    padding: var(--space-3) var(--space-3) var(--space-4) 1.25rem;
    background: var(--panel);
    opacity: 0;
    visibility: hidden;
    transition:
      opacity var(--quick),
      visibility var(--quick);
  }
  .panel.open {
    opacity: 1;
    visibility: visible;
  }
  .panel p {
    margin: 0 0 0.375rem;
  }
  .panel h2 {
    margin: 0 0 0.25rem;
    padding-right: 2.25rem;
    font: 700 var(--title-3) / 1.1 var(--display);
    overflow-wrap: anywhere;
  }
  .panel h3 {
    margin: var(--space-3) 0 0.25rem;
    font: 700 1.25rem/1.1 var(--display);
  }
  .panel .kind {
    display: flex;
    align-items: center;
    gap: 0.375rem;
    padding-right: 2.5rem;
    color: var(--ink-soft);
  }
  .panel .where {
    margin-bottom: 0.625rem;
    color: var(--ink-soft);
  }
  .panel .elsewhere {
    margin: var(--space-4) 0 0;
    padding-top: var(--space-2);
    border-top: 1px solid var(--line);
    color: var(--ink-soft);
  }
  .panel .doubt {
    margin-top: 0.625rem;
    color: var(--ink-soft);
  }
  .doubt b {
    color: var(--ink);
  }
  .ways {
    margin: 0.625rem 0 0;
  }
  .panel ul {
    margin: 0;
    padding: 0;
    list-style: none;
  }
  .panel li button {
    display: flex;
    align-items: center;
    gap: 0.625rem;
    width: 100%;
    min-height: 2.75rem;
    padding: 0;
    border: 0;
    background: none;
    color: var(--ink);
    font: inherit;
    line-height: 1.2;
    text-align: left;
    cursor: pointer;
  }
  .panel li button:hover {
    color: var(--beam);
  }
  small {
    display: block;
    color: var(--ink-soft);
    font-size: var(--text-small);
  }
  .close {
    position: sticky;
    top: -0.75rem;
    z-index: 1;
    float: right;
    display: grid;
    place-items: center;
    width: 2.75rem;
    height: 2.75rem;
    margin: -0.75rem -0.75rem 0 0;
    padding: 0;
    border: 0;
    background: var(--panel);
    color: var(--ink-soft);
    cursor: pointer;
  }
  .close:hover {
    color: var(--beam);
  }
  .lister svg,
  .close svg,
  .arrow svg {
    width: 1.25rem;
    height: 1.25rem;
    fill: none;
    stroke: currentColor;
    stroke-width: 2.5;
  }

  .tip {
    position: absolute;
    z-index: 2;
    margin: 0;
    padding: 0.125rem 0.625rem 0.25rem;
    background: var(--ground-deep);
    translate: -50% calc(-100% - 1.5rem);
    white-space: nowrap;
    pointer-events: none;
  }
  .arrow {
    position: absolute;
    z-index: 2;
    display: grid;
    place-items: center;
    width: 2.75rem;
    height: 2.75rem;
    padding: 0;
    border: 0;
    border-radius: 50%;
    background: var(--beam);
    color: var(--ink-dark);
    translate: -50% -50%;
    cursor: pointer;
  }

  /* It continues the column of MapControls. */
  .lister {
    position: absolute;
    top: calc(1rem + 3 * (2.75rem + 2px));
    right: 1rem;
    z-index: 1;
    display: grid;
    place-items: center;
    width: 2.75rem;
    height: 2.75rem;
    padding: 0;
    border: 0;
    background: var(--panel-raised);
    clip-path: polygon(2px 3px, 100% 0, calc(100% - 2px) calc(100% - 2px), 0 100%);
    color: var(--ink);
    cursor: pointer;
  }
  .lister[aria-pressed="true"] {
    background: var(--ink);
    color: var(--ink-dark);
  }
  .lister:hover {
    background: var(--beam);
    color: var(--ink-dark);
  }
  .lister:focus-visible {
    outline-offset: -4px;
  }

  .legend {
    position: absolute;
    right: 0;
    bottom: 0;
    z-index: 1;
    margin: 0;
    padding: 0.125rem 0.625rem 0.25rem;
    background: var(--ground-deep);
    color: var(--ink-soft);
    font-size: var(--text-small);
    line-height: 1.3;
  }
  .list {
    padding: var(--space-5) var(--sides);
  }

  @media (max-width: 60rem) {
    .bar {
      right: 0;
      left: 0;
      flex-direction: column;
      align-items: stretch;
      gap: 0.5rem;
      max-width: none;
    }
    .bar > :global(.search) {
      width: auto;
      max-width: 24rem;
      margin: 0 var(--edge);
    }
    .kinds {
      flex-wrap: nowrap;
      padding: 0 var(--edge);
      overflow-x: auto;
      scrollbar-width: none;
    }
    .panel {
      top: 7.25rem;
      max-height: calc(100% - 7.875rem);
    }
    .world :global(.controls) {
      top: 7.25rem;
      right: var(--edge);
    }
    .lister {
      top: calc(7.25rem + 3 * (2.75rem + 2px));
      right: var(--edge);
    }
  }
  @media (max-width: 40rem) {
    .ways {
      flex-wrap: nowrap;
      margin-inline: -1.25rem calc(-1 * var(--space-3));
      padding-inline: 1.25rem var(--space-3);
      overflow-x: auto;
      scrollbar-width: none;
    }
    .bar > :global(.search) {
      max-width: none;
    }
    .panel {
      top: auto;
      right: 0;
      bottom: 0;
      left: 0;
      width: auto;
      max-height: 42%;
    }
    .open .legend {
      display: none;
    }
    .legend {
      right: auto;
      left: 0;
    }
  }
  @media (prefers-reduced-motion: no-preference) {
    .panel {
      translate: -0.75rem 0;
      transition:
        opacity var(--quick),
        translate var(--calm) var(--ease),
        visibility var(--quick);
    }
    .panel.open {
      translate: 0;
    }
  }
  @media (prefers-reduced-motion: no-preference) and (max-width: 40rem) {
    .panel {
      translate: 0 2rem;
    }
  }
</style>
