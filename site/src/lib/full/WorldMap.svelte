<script lang="ts">
  import { onMount, tick, untrack } from "svelte";
  import { pushState, replaceState } from "$app/navigation";
  import { page } from "$app/state";
  import type { WorldMap } from "../../../../pipeline/src/map/world.ts";
  import MapArrow from "#lib/components/MapArrow.svelte";
  import MapControls from "#lib/components/MapControls.svelte";
  import type { Point, View } from "#lib/map/camera.ts";
  import { edgeToward, type Edge } from "#lib/map/edge.ts";
  import type { Height } from "#lib/map/atlas.ts";
  import type { Box } from "#lib/map/labels.ts";
  import type { Moment } from "#lib/map/stage.ts";
  import type { World, WorldMark } from "#lib/map/world.ts";
  import Floors from "./Floors.svelte";
  import MapInside from "./MapInside.svelte";
  import MapKinds from "./MapKinds.svelte";
  import MapPanel from "./MapPanel.svelte";
  import MapText from "./MapText.svelte";
  import MapSearch from "./MapSearch.svelte";
  import { tieMap } from "./maptie.svelte.ts";
  import MapTip from "./MapTip.svelte";
  import { addressOf, askedFor, readAddress, type Wish } from "./mapaddress.ts";
  import type { Look } from "./photos.ts";
  import { isAllUnsure, sceneOf } from "./mapscene.ts";
  import { isSamePlace, isSameSpot, onceEach } from "./person.ts";
  import { looks } from "./acts.ts";
  import { tracesOf } from "./traces.ts";
  import { floorAt, floorNames, legendOf, liftedFor, nextFloor } from "./scenes.ts";
  import {
    kinds,
    marksOf,
    sharedBy,
    slug,
    type Ground,
    type Inside,
    type ItemSpots,
    type Lead,
    type Mark,
    type MarkRow,
    type Region,
  } from "./marks.ts";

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

  /**
   * The spots by which the map finds each region: those of its places. Two regions have no centre, and one without
   * places has only that.
   */
  const spotsOf = $derived(
    new Map<string, readonly Point[]>([
      ...regions.map(({ name, x, y }) => [name, [{ x, y }]] as const),
      // A floating island says there what it is above, and has no page of its own.
      ...Map.groupBy(rows.filter(({ kind, id, where, unconfirmed }) => kind === "places" && id && where && !unconfirmed), ({ where }) => where)
        .entries()
        .map(([name, own]) => [name, own.flatMap(({ spots }) => spots.map(([x, y]) => ({ x, y })))] as const), // prettier-ignore
    ]),
  );

  /** The kinds that the page can show without `marks.json`. */
  const ready = kinds.filter(({ first }) => first).map(({ id }) => id);

  let rest = $state.raw<MarkRow[]>();
  /** Marks keep their names in the address when the rest comes, because the first rows stay first. */
  const worldMarks = $derived(marksOf([...rows, ...(rest ?? [])]));
  let insides = $state.raw<Inside[]>();
  /** Whether the unconfirmed marks show. */
  let unsure = $state(false);
  /** The interior that the map shows in place of the world. */
  let inside = $state.raw<Inside>();
  /** The way by which the reader came into it. Undefined for who opened it by its name. */
  let entry = $state.raw<Mark>();
  /** How many of its highest layers are gone. */
  let lifted = $state(0);
  const marks = $derived(inside ? marksOf(inside.rows) : worldMarks);
  /** The ground without a known way shows and hides with what stands on it. */
  const ground = $derived<Ground>(unsure && inside?.drawings.all ? "all" : "sure");
  /** The floors that a reader can choose, each as the number of layers that it takes away. */
  const floors = $derived(inside?.drawings[ground]?.floors ?? [0]);
  const heightOf = ({ ranges }: Mark): Height | undefined => {
    const range = ranges?.[ground];
    return !range
      ? undefined
      : lifted < range[0]
        ? "below"
        : lifted > range[1]
          ? "above"
          : undefined;
  };
  /** Shows the ground of a mark. Without floors to choose, what lies over it goes only as long as it is chosen. */
  const lift = (mark: Mark | undefined) => {
    if (mark) lifted = liftedFor(mark.ranges?.[ground], lifted, floors);
    else if (floors.length === 1) lifted = 0;
  };

  const isSure = ({ row }: Mark) => row.unconfirmed === undefined;
  const shownCounts = $derived(
    inside
      ? kinds.map(({ id }) => {
          const own = marks.filter(({ row }) => row.kind === id);
          const sure = own.filter(isSure).length;
          return { id, sure, unsure: own.length - sure };
        })
      : counts,
  );
  const countOf = (id: string) => shownCounts.find((count) => count.id === id)!;

  let shown = $state.raw<string[]>([]);
  let selected = $state.raw<Mark>();
  let beside = $state.raw<Mark[]>([]);
  /** The mark that the address names, until it is there. */
  let wanted = $state<string>();
  /** What the reader has looked for, with every spot of it. */
  let found = $state.raw<{ wish: Wish; name: string; href?: string; look?: Look; marks: Mark[] }>();
  /** The kinds of ways that the reader wants to see of it. Without a choice, that is all. */
  let ways = $state.raw<string[]>([]);
  /** Whether the list of the marks in view is open. */
  let listing = $state(false);

  let pane = $state<HTMLElement>()!;
  let bar = $state<HTMLElement>()!;
  let panel = $state<HTMLElement>();
  let details = $state<ReturnType<typeof MapPanel>>();
  let controls = $state<HTMLElement>();
  let lister = $state<HTMLElement>();
  let stairs = $state<HTMLElement>();
  let legend = $state<HTMLElement>();
  let world = $state.raw<World>();
  /** The map after its last movement, for what doesn't have to follow every frame. */
  let settled = $state.raw<Moment>();
  let moment: Moment | undefined;
  /** The map shows what the address asks for. */
  let isReady = $state(false);
  let startsInside = $state(false);
  /** The first view that the address asks for is complete, so that the movable map can take its place. */
  let isShown = $state(false);
  let limits = $state({ canZoomIn: true, canZoomOut: false });
  let failed = $state(false);
  /** What stopped the map. */
  let reason = $state.raw<unknown>();
  let unloaded = $state(false);
  let pointed = $state.raw<{ name: string; at: Point }>();
  let arrow = $state.raw<Edge>();

  /** The most important kind lies on top, and what is certain above what isn't. Other floors lie below. */
  const order = new Map(kinds.map(({ id }, index) => [id, index]));
  const rank = (mark: Mark) =>
    order.get(mark.row.kind)! +
    (isSure(mark) ? 0 : kinds.length) +
    (heightOf(mark) ? 2 * kinds.length : 0);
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
  /** Each person has one mark in a place: the chosen one, or else that of the most important kind. */
  const drawn = $derived(
    onceEach(
      [
        ...(selected && reachable.includes(selected) ? [selected] : []),
        ...reachable
          .filter((mark) => mark !== selected)
          .toSorted((a, b) => rank(a) - rank(b) || a.row.lines.length - b.row.lines.length),
      ].map((mark) => ({ mark, who: mark.row.who, x: mark.x, y: mark.y })),
    ).map(({ mark }) => mark),
  );
  const drawnOf = (some: readonly Mark[]) => {
    const own = new Set(drawn);
    return some.filter((mark) => own.has(mark)).map(worldMark);
  };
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

  /** The marks in view, and those elsewhere that a reader has looked for or that lie in the same interior. */
  const [near, far] = $derived.by((): [Mark[], Mark[]] => {
    if (!settled || !(hits || listing)) return [[], []];
    const { at, size } = settled;
    const { left, right, top, bottom } = free(size, true);
    const middle = { x: (left + right) / 2, y: (top + bottom) / 2 };
    const seen: { mark: Mark; away: number }[] = [];
    const beyond: Mark[] = [];
    for (const mark of reachable) {
      const { x, y } = at(mark);
      if (x > left && x < right && y > top && y < bottom)
        seen.push({ mark, away: Math.hypot(x - middle.x, y - middle.y) });
      else beyond.push(mark);
    }
    // What a reader has looked for already comes with the best way first.
    if (!hits) seen.sort((a, b) => a.away - b.away);
    // A place at the edge of the view has one row, with all that is there.
    const isByPlace = hits !== undefined;
    const rows = new Set(seen.map(({ mark }) => sharedBy(mark, isByPlace)));
    const [cut, far] = [true, false].map((isCut) =>
      beyond.filter((mark) => rows.has(sharedBy(mark, isByPlace)) === isCut),
    ) as [Mark[], Mark[]];
    return [[...seen.map(({ mark }) => mark), ...cut], hits || inside ? far : []];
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
  let loadingInsides: Promise<void> | undefined;
  function loadInsides() {
    return (loadingInsides ??= fetch("/map/interiors.json")
      .then(async (answer) => {
        if (!answer.ok) throw new Error(`interiors.json: ${answer.status}`);
        insides = (await answer.json()) as Inside[];
        unloaded = false;
      })
      .catch((error: unknown) => {
        console.error(error);
        unloaded = true;
        loadingInsides = undefined;
      }));
  }
  $effect(() => {
    if (!inside && (unsure || shown.some((id) => !ready.includes(id)))) void load();
  });

  const worldMark = (mark: Mark): WorldMark => {
    const { id, row, x, y } = mark;
    const height = heightOf(mark);
    return {
      id,
      x,
      y,
      kind: row.kind,
      unconfirmed: row.unconfirmed !== undefined,
      ...(["places", "interiors", "ways"].includes(row.kind) ? { name: row.name } : {}),
      ...(row.isNotable ? { label: row.name } : {}),
      ...(row.number ? { number: row.number } : {}),
      ...(row.crime ? { isCrime: true } : {}),
      ...(height ? { height } : {}),
    };
  };
  $effect(() => world?.stand(ground, lifted));
  $effect(() => world?.show(hits ? visible.map(worldMark) : drawnOf(visible)));
  $effect(() => world?.find(hits && drawnOf(hits)));
  $effect(() => world?.select(selected && worldMark(selected)));
  /** The part of the day that the reader looks at. */
  let hour = $state<string>();
  /** What someone does at the hours that this map can show. */
  const hours = $derived(
    selected?.row.hours?.filter(({ spots }) => spots.some((spot) => spot.inside === inside?.address)) ?? [], // prettier-ignore
  );
  $effect(() => {
    if (!selected) return world?.trace([], []);
    const { x, y, row } = selected;
    const { kind, radius } = row;
    world?.trace(
      [
        ...(radius ? tracesOf({ kind, reaches: [{ x, z: y, radius, corners: [] }] }, false) : []),
        ...hours
          .toSorted((a, b) => Number(a.id === hour) - Number(b.id === hour))
          .flatMap((each) => tracesOf(each, each.id === hour)),
      ],
      hours.flatMap(({ id, kind, spots }) => spots.map(({ x, z }) => ({ x, y: z, kind, isPicked: id === hour }))), // prettier-ignore
    );
  });
  function showHour(id: string) {
    hour = hour === id ? undefined : id;
    const spots = hours.find((each) => each.id === hour)?.spots.map(({ x, z }) => ({ x, y: z }));
    if (!spots || !moment || !world) return;
    const { left, right, top, bottom } = free(moment.size, true);
    const isThere = spots.every((spot) => {
      const { x, y } = moment!.at(spot);
      return x > left + 24 && x < right - 24 && y > top + 24 && y < bottom - 24;
    });
    if (!isThere) world.reach(spots[0]!, free(moment.size, true));
  }
  $effect(() => {
    if (!wanted) return;
    const mark = marks.find(({ id }) => id === wanted);
    if (!mark) return;
    wanted = undefined;
    // Without a view in the address, the mark decides what the map shows.
    untrack(() => (world && !moved ? void choose(mark, true) : select(mark)));
  });

  /** What the reader asked for last. Everything that still waits for an older wish gives up. */
  let wish = new AbortController();
  function newWish() {
    wish.abort();
    wish = new AbortController();
    wanted = undefined;
    return wish.signal;
  }
  /** Runs until the map shows what the address asks for. */
  let arrival: Promise<void> | undefined;
  /** The address asks for another interior than the one that still shows. Nothing of this one counts any longer. */
  let isPast = false;

  /** What lies over the map, in the pixels of the map. */
  function covers(): Box[] {
    const { left, top } = pane.getBoundingClientRect();
    return [...bar.children, controls, lister, stairs, legend, isOpen ? panel : undefined].flatMap(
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
  /** The empty part below the bar, and in an interior also the one beside its name. */
  function rooms(): Box[] {
    const { left, right, bottom, top } = pane.getBoundingClientRect();
    const all = { left: 0, right: right - left, top: barEnd(), bottom: bottom - top };
    const buttons = stairs ?? controls;
    if (!inside || !buttons) return [all];
    all.right = buttons.getBoundingClientRect().left - left;
    const [name, chips] = [...bar.children].map((part) => part.getBoundingClientRect());
    return [all, { ...all, left: name!.right - left, top: chips!.bottom - top }];
  }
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

  /** The part where a mark can come to stand, which leaves out the buttons too. */
  function clearing(size: { width: number; height: number }, withPanel = isOpen): Box {
    const part = free(size, withPanel);
    if (!controls) return part;
    const { left } = controls.getBoundingClientRect();
    return { ...part, right: Math.min(part.right, left - pane.getBoundingClientRect().left) };
  }

  function point() {
    arrow = selected && moment && edgeToward(moment.at(selected), free(moment.size));
  }
  // The panel has its size only after it is there.
  $effect(() => {
    void selected;
    void isOpen;
    point();
    // Names make room for the panel.
    world?.refresh();
  });
  /** The floor of a mark that another one hides. */
  const levelOf = (mark: Mark | undefined) => {
    const range = mark?.ranges?.[ground];
    if (!range || floors.length === 1) return undefined;
    return floorNames(floors.length)[floorAt(range[1], floors)];
  };
  /** What stands at a place or around it. */
  const here = $derived.by(() => {
    if (!selected) return [];
    const { row } = selected;
    // The other ways to get an item in the same place, each once.
    if (found && "item" in found.wish)
      return [
        ...Map.groupBy(
          reachable.filter((mark) => mark.row !== row && row.where && mark.row.where === row.where),
          (mark) => mark.row,
        ).values(),
      ].map((same) => same[0]!);
    if (found || row.kind !== "places") return [];
    const { name } = row;
    const around = marks.filter(
      (mark) =>
        (mark.row.isServing ||
          ["quests", "shops", "travel", "interiors"].includes(mark.row.kind)) &&
        isSure(mark) &&
        (mark.row.where === name || mark.row.where.endsWith(` of ${name}`)),
    );
    // What is in the place itself comes first, because it has no heading. A quest that several people start stands
    // there once.
    return [
      ...Map.groupBy(
        around.toSorted((a, b) => Number(a.row.where !== name) - Number(b.row.where !== name)),
        ({ row }) => `${row.where}/${row.kind}/${row.name}`,
      ).values(),
    ].map((same) => same[0]!);
  });

  /** All marks that lie so close to this one that a press can't tell them apart, and what else the same person has there. */
  function stackAt(mark: Mark): Mark[] {
    if (!moment) return [];
    const at = moment.at(mark);
    return reachable
      .filter((other) => {
        const { x, y } = moment!.at(other);
        const isThem = mark.row.who !== undefined && mark.row.who === other.row.who;
        return (isThem && isSamePlace(mark, other)) || Math.hypot(x - at.x, y - at.y) < 14;
      })
      .reverse();
  }
  function select(mark: Mark | undefined) {
    pointed = undefined;
    // The mark of a person stands where they are at one of their hours.
    hour = mark?.row.hours?.find(({ spots }) =>
      spots.some(({ x, z, inside: at }) => at === inside?.address && isSameSpot(mark, { x, y: z })),
    )?.id;
    lift(mark);
    selected = mark;
    // Whoever heals or rents a bed there stands among the marks that come later.
    if (mark?.row.kind === "places" && !inside) void load();
    beside = mark ? stackAt(mark) : [];
    panel?.scrollTo(0, 0);
  }
  /** A press on the map. Another press on the same stack takes the next one of it. */
  function press(id: string | undefined) {
    if (isPast) return;
    newWish();
    const mark = reachable.find((each) => each.id === id);
    const at = selected && mark && beside.length > 1 ? beside.indexOf(selected) : -1;
    if (at >= 0 && beside.includes(mark!)) {
      const stack = beside;
      select(stack[(at + 1) % stack.length]);
      beside = stack;
    } else select(mark);
    write();
    if (selected) void clear(selected);
  }
  /** A press leaves the map where it is, unless the panel or the bar would cover the mark. */
  async function clear(mark: Mark) {
    await tick();
    if (!moment || !world) return;
    const part = clearing(moment.size);
    const { x, y } = moment.at(mark);
    // Half of the chosen mark with its ring.
    const edge = 26;
    if (
      x < part.left + edge ||
      x > part.right - edge ||
      y < part.top + edge ||
      y > part.bottom - edge
    )
      world.clear(mark, part);
  }
  /**
   * Chooses a mark away from the map, and brings it into view when it isn't there. The map `jumps` there when
   * the address asks for the mark, because the reader hasn't seen another view yet. A mark that the reader `asked` for
   * by its name comes close, because on the map of the whole world nobody finds it.
   */
  async function choose(mark: Mark, jumps = false, isAsked = false) {
    select(mark);
    write();
    await tick();
    if (!moment || selected !== mark) return;
    const part = clearing(moment.size, true);
    const { left, right, top, bottom } = part;
    const { x, y } = moment.at(mark);
    const isNear = x > left + 24 && x < right - 24 && y > top + 24 && y < bottom - 24;
    if (!isNear || isAsked) world?.reach(mark, part, jumps);
  }

  /**
   * Chooses a row of the panel. The row goes, so the focus moves to what comes in its place. What a press on the map
   * couldn't tell apart stays together, and the map doesn't move for it.
   */
  async function pick(mark: Mark) {
    newWish();
    if (selected && beside.includes(mark)) {
      const all = beside;
      select(mark);
      beside = all;
      write();
      await tick();
    } else await choose(mark);
    details?.focus();
  }
  const tie = tieMap({
    rows: () => marks.concat(found?.marks ?? []),
    onShow: (mark) => void pick(mark),
  });
  $effect(() => world?.point(tie.pointed.flatMap((id) => tie.find(id) ?? []).map(worldMark)));
  /** Shows what the reader has looked for, and takes the focus out of the search. */
  async function search(wish: Wish) {
    await arrival;
    const signal = newWish();
    await look(wish, signal);
    if (signal.aborted) return;
    if (isOpen) details?.focus();
    else pane.focus({ preventScroll: true });
  }

  async function look(wish: Wish, signal: AbortSignal, moves = true, jumps = false) {
    let next: typeof found;
    if ("region" in wish) {
      if (inside) await go("");
      close();
      await tick();
      const spots = spotsOf.get(wish.region)!;
      if (moment) world?.frame(spots, clearing(moment.size), jumps);
      return write();
    }
    const asked = askedFor(wish);
    if (asked) {
      const { list, address, query } = asked;
      let spots: ItemSpots;
      try {
        const answer = await fetch(`/map/${list}/${address}.json`, { signal });
        if (!answer.ok) throw new Error(`${address}: ${answer.status}`);
        spots = (await answer.json()) as ItemSpots;
      } catch (error) {
        if (signal.aborted) return;
        console.error(error);
        unloaded = true;
        return;
      }
      const own = inside ? spots.inside[inside.address] : spots.rows;
      if (!own) return go(query);
      const [only] = own.length === 0 ? Object.keys(spots.inside) : [];
      if (only) return go(`inside=${only}&${query}`);
      const all = marksOf(own).map((mark) => ({ ...mark, id: `${address}/${mark.id}` }));
      const { name, look } = spots;
      // The page of the item shows them too, and "No known place." would contradict it.
      if (all.length > 0 && all.every((mark) => !isSure(mark))) unsure = true;
      next = { wish, name, href: `/${list}/${address}`, ...(look ? { look } : {}), marks: all };
    } else if ("inside" in wish) {
      if (wish.inside !== inside?.address) return go(`inside=${wish.inside}`);
      close();
      world?.reset();
      return write();
    } else if ("marks" in wish) {
      if (wish.within !== inside?.address)
        return go(`${wish.within ? `inside=${wish.within}&` : ""}find=${wish.marks}`);
      if (!inside) await load();
      if (signal.aborted) return;
      const own = marks.filter(
        ({ row }) => `${row.kind}/${row.id ?? slug(row.name)}` === wish.marks,
      );
      if (own.length === 0) return;
      // A single one needs no list.
      if (own.length === 1) {
        close();
        if (own[0]!.row.unconfirmed) unsure = true;
        if (moves) await choose(own[0]!, jumps, true);
        else select(own[0]);
        return write();
      }
      if (own.every(({ row }) => row.unconfirmed)) unsure = true;
      next = { wish, name: own[0]!.row.name, marks: own };
    } else return;
    select(undefined);
    listing = false;
    ways = "item" in wish ? surest(next.marks) : [];
    found = next;
    // The panel covers a part of the map only once it is there.
    await tick();
    if (signal.aborted) return;
    if (moves && moment) {
      const { at, size } = moment;
      const part = clearing(size, true);
      const { left, right, top, bottom } = part;
      const spots = (hits ?? next.marks).filter(isSure);
      const isThere = (mark: Mark) => {
        const { x, y } = at(mark);
        return x > left && x < right && y > top && y < bottom;
      };
      // Who has chosen a part of the map keeps it, as long as something is there.
      const isEnough = moved ? spots.some(isThere) : "item" in wish && spots.every(isThere);
      if (!isEnough && spots.length > 0) world?.frame(spots, part, jumps);
    }
    write();
  }

  /** Without the containers, when something else gives an item each time. Most of them hold it by luck. */
  function surest(marks: readonly Mark[]): string[] {
    const sure = marks.filter(isSure);
    if (!sure.some(({ row }) => row.kind !== "containers" && row.isSteady)) return [];
    return [...new Set(sure.map(({ row }) => row.kind))].filter((id) => id !== "containers");
  }

  /** What the map shows before a reader chooses. An interior has room for everything, and a phone for the least. */
  function atFirst(): string[] {
    const isWide = matchMedia("(min-width: 60rem)").matches;
    return kinds
      .filter(({ first }) => inside || first === "everywhere" || (first && isWide))
      .map(({ id }) => id);
  }
  /**
   * Before the first press no kind is chosen and the map shows a few by itself. A press then always chooses a kind or
   * takes back the choice, and without any choice the map shows what it began with.
   */
  function toggle(id: string) {
    const next = !touched ? [id] : shown.includes(id) ? shown.filter((other) => other !== id) : [...shown, id]; // prettier-ignore
    touched = next.length > 0;
    shown = touched ? next : atFirst();
    if (selected && !found && !shown.includes(selected.row.kind)) select(undefined);
    write();
  }
  /** Shows or hides what is unconfirmed. */
  function doubt() {
    unsure = !unsure;
    // The other ground can have other floors.
    if (selected?.row.unconfirmed) select(undefined);
    lifted = floors[Math.max(0, floorAt(lifted, floors))]!;
    lift(selected);
    write();
  }
  function climb(at: number) {
    lifted = floors[at]!;
    if (selected && heightOf(selected)) select(undefined);
    write();
  }
  /**
   * Closes one thing after the other: the mark, then what was looked for, then the list. The focus goes to what
   * shows then, because the button that had it goes too.
   */
  async function back() {
    newWish();
    if (selected) select(undefined);
    else close();
    write();
    await tick();
    if (isOpen) details?.focus();
    else pane.focus({ preventScroll: true });
  }
  function close() {
    select(undefined);
    found = undefined;
    listing = false;
    ways = [];
  }
  const isOpen = $derived(selected !== undefined || found !== undefined || listing);

  /** Whether the reader has chosen kinds, so that the address has to name them. */
  let touched = $state(false);
  /** Whether the reader has moved the map. */
  let moved = false;
  let writing = 0;
  /** Puts what the reader has chosen into the address, at once, because they can reload or copy it right away. */
  function write() {
    void put();
  }
  /** Puts a new view there. It waits for the map to rest, because a browser takes only so many addresses in a row. */
  function writeSoon() {
    clearTimeout(writing);
    writing = window.setTimeout(write, 250);
  }
  async function put() {
    clearTimeout(writing);
    if (isPast) return;
    // The marks of an item belong to the search and have no name of their own.
    const named = selected && !askedFor(found?.wish) ? selected.id : wanted;
    const query = addressOf({
      within: inside?.address,
      floor: floors.length > 1 ? Math.max(0, floorAt(lifted, floors)) : undefined,
      shown: touched ? shown : undefined,
      unsure: unsure === isAllUnsure(inside) ? undefined : unsure,
      wish: found?.wish,
      view: moved ? world?.view() : undefined,
      mark: named,
      from: entry?.id,
    });
    // eslint-disable-next-line svelte/no-navigation-without-resolve -- the page stays the same
    await replaceState(query || location.pathname, page.state);
  }
  const atHome = ({ x, y, zoom }: View, home: View) =>
    Math.hypot(x - home.x, y - home.y) < 1 && Math.abs(zoom - home.zoom) < 0.01;

  const read = () => readAddress(location.href);
  /** Shows what the address asks for. */
  function open(stage: World) {
    clearTimeout(writing);
    isPast = true;
    const own = arrive(stage, newWish()).finally(() => {
      if (arrival === own) arrival = undefined;
    });
    return (arrival = own);
  }
  /** The reader has gone back or forward, and SvelteKit doesn't know the entry of the history yet. */
  let hasStepped = false;
  // Before `page.state` is that of the new entry, writing the address would give this one the state of the old one.
  $effect(() => {
    void page.state;
    if (!world || !hasStepped) return;
    hasStepped = false;
    untrack(() => world && void open(world));
  });
  async function arrive(stage: World, signal: AbortSignal) {
    const { within, shown: chosen, view, ...asked } = read();
    if (within) await loadInsides();
    if (signal.aborted) return;
    const next = insides?.find(({ address }) => address === within);
    // An interior without a map of its own still has its mark.
    const mark = asked.mark ?? (within && !next ? `interiors/${within}` : undefined);
    try {
      if (!(await stage.enter(next && sceneOf(next)))) return;
    } catch (error) {
      console.error(error);
      unloaded = true;
      isPast = signal.aborted;
      return;
    }
    if (signal.aborted) return;
    isPast = false;
    close();
    inside = next;
    const arrival = marks.find(({ id, row }) => id === asked.from && row.kind === "ways");
    entry = next && arrival;
    touched = chosen !== undefined;
    const isThere = (id: string) => countOf(id).sure + countOf(id).unsure > 0;
    shown = chosen
      ? kinds.map(({ id }) => id).filter((id) => chosen.includes(id) && isThere(id))
      : atFirst();
    unsure = asked.unsure ?? (isAllUnsure(next) || entry?.row.unconfirmed !== undefined);
    lifted = floors[asked.floor ?? 0] ?? 0;
    if (entry && asked.floor === undefined) lift(entry);
    moved = view !== undefined;
    // The first view keeps clear of the name of the interior and of the buttons.
    isReady = true;
    await tick();
    if (view) stage.jump(view);
    else stage.start();
    stage.arrive(entry && worldMark(entry));
    // What lies beside the mark is known only in this view.
    wanted = mark;
    if (mark && !next && !marks.some(({ id }) => id === mark)) await load();
    await tick();
    if (asked.wish && !signal.aborted) await look(asked.wish, signal, !moved, true);
  }
  /** Goes to an interior or to the world. The way back leads to what the map shows now. */
  async function go(query: string) {
    if (!world) return;
    // Who came to an interior by its address has no world map behind them.
    const steps = inside ? page.state.fromWorld : 0;
    await put();
    const url = query ? `?${query}` : location.pathname;
    const isInside = readAddress(new URL(url, location.href).href).within !== undefined;
    // eslint-disable-next-line svelte/no-navigation-without-resolve -- the page stays the same
    await pushState(url, isInside && steps !== undefined ? { fromWorld: steps + 1 } : {});
    await open(world);
  }
  async function leave() {
    const { fromWorld } = page.state;
    if (fromWorld) return history.go(-fromWorld);
    const lead = entry?.row.leads;
    await go(entranceOf(inside!.address, lead?.to === "world" ? lead.spot : undefined));
  }
  /** The other end of the chosen way into an interior, by the id of its mark in there. */
  async function endOf(address: string, spot: readonly [number, number] | undefined) {
    if (!selected) return "";
    await loadInsides();
    const { x, y } = selected;
    const ends = marksOf(insides?.find((each) => each.address === address)?.rows ?? []).flatMap(
      (mark): { id: string; away: number }[] => {
        const { leads, kind } = mark.row;
        if (kind !== "ways") return [];
        if (spot) return [{ id: mark.id, away: Math.hypot(mark.x - spot[0], mark.y - spot[1]) }];
        return leads?.to === "world" ? [{ id: mark.id, away: Math.hypot(leads.spot[0] - x, leads.spot[1] - y) }] : []; // prettier-ignore
      },
    );
    const [first] = ends.toSorted((a, b) => a.away - b.away);
    // Farther away it is another way, and a wrong one is worse than none.
    return first && first.away < 1 ? `&from=${first.id}` : "";
  }
  /** The mark of an interior on the world map, the closest one to a spot. */
  function entranceOf(address: string, [x, y]: readonly [number, number] = [0, 0]) {
    const [first] = worldMarks
      .filter(({ row }) => row.kind === "interiors" && row.id === address)
      .sort((a, b) => Math.hypot(a.x - x, a.y - y) - Math.hypot(b.x - x, b.y - y));
    return first ? `mark=${first.id}` : "";
  }
  async function follow(lead: Lead) {
    if (lead.to === "inside") {
      const from = await endOf(lead.address, lead.spot);
      // What the reader looks for is what they want to see inside.
      const asked = askedFor(found?.wish);
      await go(`inside=${lead.address}${from}${asked ? `&${asked.query}` : ""}`);
      // The button is gone, and the name of the map says where the reader is.
      return pane.focus({ preventScroll: true });
    }
    if (lead.to === "world") return go(entranceOf(inside!.address, lead.spot));
    // One end can lie right above the other.
    const other = marks.find(
      ({ id, row, x, y }) =>
        id !== selected?.id && row.kind === "ways" && x === lead.spot[0] && y === lead.spot[1],
    );
    if (other) await pick(other);
  }

  onMount(() => {
    const { within, view: first } = read();
    startsInside = within !== undefined;
    let gone = false;
    let mounted: World | undefined;
    const giveUp = (error?: unknown) => {
      if (error) console.error(error);
      if (gone) return;
      reason = error;
      failed = true;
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
          looks: looks.map(({ id, title, tone, drawing }) => ({
            id,
            title,
            drawing,
            colour: color.getPropertyValue(tone).trim(),
          })),
          regions,
          towns: rows.flatMap(({ name, isTown, spots: [spot] }) =>
            isTown && spot ? [{ name, x: spot[0], y: spot[1] }] : [],
          ),
          names: [
            ...rows.filter(isNamed).map((row) => row.name),
            ...((await answer.json()) as string[]),
          ],
          first: within ? undefined : first,
          covers,
          rooms,
          onSelect: press,
          onStack: () => climb(floors.indexOf(nextFloor(lifted, floors))),
          onPoint(own, at, heap) {
            const mark = reachable.find(({ id }) => id === own?.id);
            const name = heap ?? (mark === selected ? undefined : mark?.row.name);
            pointed = name ? { name, at } : undefined;
            tie.point(own ? (own.heap ?? [own]).map(({ id }) => id) : []);
          },
          onMove(next) {
            moment = next;
            if (!next.still) pointed = undefined;
            point();
            if (!next.still || !mounted || settled?.view === next.view) return;
            settled = next;
            moved = !atHome(next.view, mounted.home());
            writeSoon();
          },
          onZoom: (next) => (limits = next),
          onLost: () => giveUp(new Error("The browser took the canvas back")),
        });
        if (gone) return mounted.destroy();
        world = mounted;
        settled = moment;
        await open(mounted);
        isReady = isShown = true;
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
    if (event.key === "Escape" && isOpen) void back();
  }}
  onpopstate={({ state }) => {
    // A link to a part of the page has no state of its own, and the map stays as it is.
    if (!state || location.pathname !== "/map") return;
    clearTimeout(writing);
    isPast = hasStepped = true;
  }}
/>

{#if failed}
  <MapText {rows} {reason} />
{:else}
  <div class="world" class:open={isOpen} class:within={inside}>
    <!-- svelte-ignore a11y_no_noninteractive_tabindex -->
    <div
      class="pane"
      class:ready={isShown}
      bind:this={pane}
      tabindex="0"
      role="application"
      aria-label="Map of {inside?.name ?? 'Ardenfall'}.{entry
        ? ` You enter here: ${entry.row.name}.`
        : ''} The arrow keys move it, plus and minus zoom."
    ></div>

    {#if !isShown && !startsInside}
      <!-- The land shows at once, and the movable map takes its place. -->
      <svg
        class="still"
        viewBox="{map.west} {-map.north} {map.east - map.west} {map.north - map.south}"
        aria-hidden="true"
      >
        {#each coarse as { tile, x, y } (tile)}
          <image href="/tiles/{tile}.webp" {x} {y} width={side} height={side} />
        {/each}
      </svg>
    {/if}

    <div class="bar" bind:this={bar}>
      <div class="lead">
        <MapSearch
          marks={worldMarks}
          regions={[...spotsOf.keys()]}
          {insides}
          load={async () => void (await Promise.all([load(), loadInsides()]))}
          onpick={(wish) => void search(wish)}
        />
        {#if inside}
          <MapInside name={inside.name} address={inside.address} onLeave={() => void leave()} />
        {/if}
      </div>
      <MapKinds
        kinds={kinds.filter(({ id }) => countOf(id).sure + countOf(id).unsure > 0)}
        {shown}
        isChosen={touched}
        doubts={unsureCount}
        {unsure}
        onToggle={toggle}
        onDoubt={doubt}
        onWhole={() => {
          if (!moved && !isOpen) world?.reset();
        }}
      />
    </div>

    {#if isReady && world}
      <MapControls
        bind:element={controls}
        map={world}
        {limits}
        whole={inside ? `Show all of ${inside.name}` : "Show the whole map"}
      />
      <button
        type="button"
        class="lister"
        bind:this={lister}
        aria-label="List of the marks in view"
        aria-pressed={listing}
        onclick={() => {
          newWish();
          const next = !listing;
          close();
          listing = next;
          write();
        }}
      >
        <svg viewBox="0 0 20 20" aria-hidden="true"><path d="M3 5h14M3 10h14M3 15h14" /></svg>
      </button>
      {#if floors.length > 1}
        <Floors
          bind:element={stairs}
          count={floors.length}
          floor={floorAt(lifted, floors)}
          onChoose={climb}
        />
      {/if}
    {/if}

    {#if pointed}<MapTip {...pointed} />{/if}

    {#if arrow && selected && world}
      <MapArrow
        name={selected.row.name}
        edge={arrow}
        onclick={() => moment && selected && world?.reach(selected, clearing(moment.size))}
      />
    {/if}

    <MapPanel
      bind:this={details}
      {hour}
      onHour={showHour}
      bind:element={panel}
      {selected}
      {found}
      {listing}
      {inside}
      {entry}
      floor={levelOf(selected)}
      {here}
      {beside}
      {foundWays}
      {ways}
      {near}
      {far}
      onFollow={(lead) => void follow(lead)}
      onWay={(id) => (ways = ways.includes(id) ? ways.filter((way) => way !== id) : [...ways, id])}
      onBack={() => void back()}
    />

    {#if unloaded || !inside}
      <p class="legend" bind:this={legend}>
        {#if unloaded}<span role="status">Some marks didn't load.</span>{/if}
        {inside ? legendOf(floors.length, ground === "all") : "Map: Spellcast Studios"}
      </p>
    {/if}
  </div>
  <noscript>
    <style>
      .world {
        display: none !important;
      }
    </style>
    <MapText {rows} reason={undefined} />
  </noscript>
{/if}

<style>
  .world {
    --edge: 0.625rem;
    /* Where the search and the panel start. */
    --start: var(--edge);
    /* Below the bar, and below the name of an interior. */
    --panel-top: 4.5rem;
    --buttons-top: 1rem;
    --button: calc(2.75rem + 2px);
    position: relative;
    height: calc(100svh - var(--header));
    min-height: 20rem;
    overflow: hidden;
    background: var(--ground-deep);
  }
  .within {
    --panel-top: 7.75rem;
  }
  .pane {
    position: absolute;
    inset: 0;
    overflow: hidden;
    cursor: grab;
    touch-action: none;
    user-select: none;
  }
  .pane:not(.ready) {
    opacity: 0;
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
    inset: calc(var(--panel-top) + 0.125rem) 0.75rem 0.75rem;
    width: calc(100% - 1.5rem);
    height: calc(100% - var(--panel-top) - 0.875rem);
    pointer-events: none;
  }

  /* Between its buttons the bar lets the map have the mouse. */
  .bar {
    position: absolute;
    /* The painted edge of the header lies over the first strip of the map. */
    top: 1.125rem;
    left: var(--start);
    z-index: 4;
    display: flex;
    align-items: start;
    gap: var(--space-2);
    max-width: calc(100% - var(--start) - 4.375rem);
    pointer-events: none;
  }
  .bar > :global(*) {
    pointer-events: auto;
  }
  .lead {
    flex: none;
    width: 21rem;
  }
  .lead > :global(.search) {
    width: 100%;
  }

  .world :global(.controls) {
    top: var(--buttons-top);
  }
  /* It continues the column of MapControls. */
  .lister {
    position: absolute;
    top: calc(var(--buttons-top) + 3 * var(--button));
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
  .lister svg {
    width: 1.25rem;
    height: 1.25rem;
    fill: none;
    stroke: currentColor;
    stroke-width: 2.5;
  }
  /* Below the buttons of the map, because the panel covers the lower edge of a phone. */
  .world :global(.floors) {
    bottom: auto;
    left: auto;
    right: 1rem;
    display: grid;
    top: calc(var(--buttons-top) + 4 * var(--button) + 0.5rem);
  }

  .legend {
    position: absolute;
    right: 0;
    bottom: 0;
    z-index: 1;
    margin: 0;
    padding: 0.125rem var(--space-2) var(--space-0);
    background: var(--ground-deep);
    color: var(--ink-soft);
    font: var(--font-small);
  }

  /* On the same line as the name of the site in the header. */
  @media (min-width: 80rem) {
    .world {
      --start: var(--sides);
    }
  }
  @media (max-width: 60rem) {
    .world {
      --panel-top: 7.75rem;
      --buttons-top: 7.75rem;
    }
    .within {
      --panel-top: 11rem;
      --buttons-top: 11rem;
    }
    .bar {
      right: 0;
      left: 0;
      flex-direction: column;
      align-items: stretch;
      gap: var(--space-2);
      max-width: none;
    }
    .lead {
      width: auto;
      max-width: 24rem;
      margin: 0 var(--edge);
    }
    .lister,
    .world :global(:is(.controls, .floors)) {
      right: var(--edge);
    }
  }
  @media (max-width: 40rem) {
    .lead {
      max-width: none;
    }
    .open .legend {
      display: none;
    }
    .legend {
      right: auto;
      left: 0;
    }
  }
</style>
