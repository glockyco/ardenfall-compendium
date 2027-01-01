<script lang="ts">
  import { onMount } from "svelte";
  import { anchorOf } from "./tipanchor.ts";
  import { placeCard } from "./tipplace.ts";
  import { loadTips, tipAt, tipIn, type TipData } from "./tips.ts";

  /**
   * Shows a card beside a link while the mouse rests on it or the keyboard is there. One set of listeners serves the
   * whole page, and everything else loads with the first card. A finger opens none, and its tap follows the link.
   */
  const ID = "tip";
  /** How long the mouse has to rest on a link, in milliseconds. Whoever crosses it on the way asks for nothing. */
  const REST = 150;
  /** The same in a table, where a reader goes down the rows with the mouse on their names. */
  const ROWS = 300;
  /** Outside a table, while a card is open or has just gone, for a reader who compares the things of a list. */
  const NEXT = 50;
  /** So far the mouse may move and still counts as resting, in pixels. */
  const STILL = 3;
  /** How long the way from the link to the card may take. */
  const AWAY = 200;
  /** How long after a card the next one comes sooner. */
  const WARM = 300;

  let panel = $state<HTMLElement>();
  let Card = $state.raw<typeof import("./Tip.svelte").default>();
  let shown = $state.raw<TipData>();
  let said = $state("");

  onMount(() => {
    if (!("popover" in HTMLElement.prototype)) return;
    /** The link of the open card, and the one on which the mouse is. */
    let open: HTMLAnchorElement | undefined;
    let under: HTMLAnchorElement | undefined;
    /** Where the mouse is, or was when it came to rest. */
    let at = { x: 0, y: 0 };
    /** The link whose card comes next. */
    let next: HTMLAnchorElement | undefined;
    let resting: ReturnType<typeof setTimeout> | undefined;
    let leaving: ReturnType<typeof setTimeout> | undefined;
    let closed = -WARM;
    /** The link whose card the reader has closed. It opens again once the mouse comes back. */
    let refused: HTMLAnchorElement | undefined;
    /** The result of the search that the arrow keys have reached. The field keeps the focus. */
    let led: HTMLAnchorElement | undefined;

    /** Whether the keyboard is on a link. Its card then doesn't depend on the mouse. */
    const isHeld = (link: HTMLAnchorElement) => link === led || link.matches(":focus-visible");

    function stay() {
      clearTimeout(leaving);
      leaving = undefined;
    }

    /** The link with a card at an element. Those to the page itself have none, nor those in a `data-no-card`, which already show it all. */
    function linkAt(target: EventTarget | null): HTMLAnchorElement | undefined {
      const link = target instanceof Element ? target.closest<HTMLAnchorElement>("a[href]") : null;
      if (!link || link.origin !== location.origin || link.pathname === location.pathname)
        return undefined;
      if (link.closest("[data-no-card]")) return undefined;
      return tipAt(new URL(link.href)) ? link : undefined;
    }

    function place() {
      if (!open || !panel) return;
      // The header stays in view, and in the window of the search the field in which the reader types.
      const field = open.closest("dialog")?.querySelector("input");
      const kept = field ?? document.querySelector("header");
      const top = Math.max(0, kept?.getBoundingClientRect().bottom ?? 0);
      const free = {
        left: 0,
        top,
        right: document.documentElement.clientWidth,
        bottom: innerHeight,
      };
      // Not the rounded size, with which a card above a row would lie on its edge.
      const size = panel.getBoundingClientRect();
      const spot = placeCard(
        anchorOf(open, open === under ? at : undefined),
        size,
        free,
        field ? free : { ...free, top: 0 },
      );
      panel.style.left = `${spot.left}px`;
      panel.style.top = `${spot.top}px`;
    }

    async function show(link: HTMLAnchorElement) {
      if (open === link) return stay();
      const { file, part } = tipAt(new URL(link.href))!;
      const [tips, card] = await Promise.all([
        loadTips(file),
        import("./Tip.svelte").catch(() => undefined),
      ]);
      const data = tips && tipIn(tips, part);
      // The reader can be elsewhere by now.
      const isWanted = link.isConnected && (link === under || isHeld(link));
      if (!isWanted || !panel || !data || !card) return;
      hide();
      open = link;
      Card = card.default;
      shown = data;
      said = link.getAttribute("aria-label") ?? link.textContent;
      link.setAttribute("aria-describedby", [link.getAttribute("aria-describedby"), ID].filter(Boolean).join(" ")); // prettier-ignore
      // Behind an open window nothing can be pointed at, so the card belongs into it.
      (link.closest("dialog[open]") ?? document.body).append(panel);
      panel.showPopover();
      requestAnimationFrame(place);
    }
    function hide() {
      stay();
      if (!open) return;
      const others = (open.getAttribute("aria-describedby") ?? "").split(" ").filter((id) => id && id !== ID); // prettier-ignore
      if (others.length > 0) open.setAttribute("aria-describedby", others.join(" "));
      else open.removeAttribute("aria-describedby");
      open = undefined;
      closed = performance.now();
      panel?.hidePopover();
    }
    function rest(link: HTMLAnchorElement) {
      clearTimeout(resting);
      next = link;
      const isNext = open !== undefined || performance.now() - closed < WARM;
      resting = setTimeout(() => void show(link), link.closest("tr") ? ROWS : isNext ? NEXT : REST);
    }

    function move({ target, clientX: x, clientY: y, pointerType }: PointerEvent) {
      if (pointerType === "touch") return;
      const isOnCard = target instanceof Node && panel?.contains(target);
      const link = linkAt(target);
      if (link !== under) {
        under = link;
        refused = undefined;
        if (link) led = undefined;
        clearTimeout(resting);
        if (link) void loadTips(tipAt(new URL(link.href))!.file);
        if (link && link !== open) rest(link);
        at = { x, y };
      } else if (
        link &&
        link !== open &&
        link !== refused &&
        Math.hypot(x - at.x, y - at.y) > STILL
      ) {
        at = { x, y };
        rest(link);
      }
      if (!open || isHeld(open)) return;
      if (link === open || isOnCard) stay();
      else leaving ??= setTimeout(hide, AWAY);
    }
    function out({ relatedTarget }: PointerEvent) {
      // The mouse has left the window.
      if (relatedTarget !== null) return;
      under = undefined;
      clearTimeout(resting);
      if (!open || !isHeld(open)) hide();
    }
    /**
     * A page that moves under a resting mouse sends no event of the mouse. The keyboard moves the page itself to bring
     * its link into view, so the card of that link still comes.
     */
    function scroll({ target }: Event) {
      if (target instanceof Node && panel?.contains(target)) return;
      if (!next || !isHeld(next)) clearTimeout(resting);
      if (open && isHeld(open)) place();
      else hide();
    }
    function focus({ target }: FocusEvent) {
      const link = linkAt(target);
      if (link?.matches(":focus-visible")) rest(link);
    }
    function blur() {
      clearTimeout(resting);
      led = undefined;
      if (open !== under) hide();
    }
    function press() {
      clearTimeout(resting);
      led = undefined;
      hide();
    }
    /** Typing changes the results, and nobody who types asks for a card. */
    function type() {
      under = undefined;
      press();
    }
    /** The arrow keys go through the results of the search. */
    function lead() {
      const id = document.activeElement?.getAttribute("aria-activedescendant");
      const link = id ? linkAt(document.getElementById(id)) : undefined;
      if (!link) return;
      if (link !== open) hide();
      led = link;
      rest(link);
    }
    function key(event: KeyboardEvent) {
      // The list marks its result in the same moment, and scrolls to it.
      if (event.key === "ArrowDown" || event.key === "ArrowUp") requestAnimationFrame(lead);
      if (event.key === "Enter") press();
      if (event.key !== "Escape" || !open) return;
      // One press closes the card alone, and not a window or the panel of the map as well.
      event.preventDefault();
      event.stopPropagation();
      press();
      refused = under;
    }
    const watch = { passive: true } as const;
    document.addEventListener("pointermove", move, watch);
    document.addEventListener("pointerout", out, watch);
    document.addEventListener("pointerdown", press, watch);
    document.addEventListener("focusin", focus);
    document.addEventListener("focusout", blur);
    document.addEventListener("keydown", key, true);
    document.addEventListener("input", type);
    window.addEventListener("scroll", scroll, { capture: true, passive: true });
    window.addEventListener("pagehide", press);
    // Someone with a keyboard can be on a link before the page listens. A mouse that lies on one by chance stays without.
    const first = linkAt(document.activeElement);
    if (first?.matches(":focus-visible")) rest(first);
    return () => {
      press();
      document.removeEventListener("pointermove", move);
      document.removeEventListener("pointerout", out);
      document.removeEventListener("pointerdown", press);
      document.removeEventListener("focusin", focus);
      document.removeEventListener("focusout", blur);
      document.removeEventListener("keydown", key, true);
      document.removeEventListener("input", type);
      window.removeEventListener("scroll", scroll, true);
      window.removeEventListener("pagehide", press);
    };
  });
</script>

<!-- The browser of Steam's overlay is years behind. It has this kind of popover, but neither "hint" nor anchors in CSS. -->
<div bind:this={panel} id={ID} role="tooltip" popover="manual">
  {#if Card && shown}<Card data={shown} link={said} />{/if}
</div>

<style>
  div {
    position: fixed;
    inset: 0 auto auto 0;
    width: 20rem;
    max-width: calc(100vw - 1rem);
    max-height: calc(100vh - 1rem);
    margin: 0;
    padding: 0;
    overflow: auto;
    border: 1px solid var(--line-control);
    background: var(--ground-deep);
    color: var(--ink);
    font: var(--font-small);
  }
  div:popover-open {
    animation: appear var(--quick) var(--ease);
  }
  @keyframes appear {
    from {
      opacity: 0;
    }
  }
</style>
