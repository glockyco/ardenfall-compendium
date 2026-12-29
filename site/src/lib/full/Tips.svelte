<script lang="ts">
  import { onMount } from "svelte";
  import { type Box, placeCard } from "./tipplace.ts";
  import { loadTips, tipAt, tipIn, type TipData } from "./tips.ts";

  /**
   * Shows a card beside a link while the mouse rests on it or the keyboard is there. One set of listeners serves the
   * whole page, and everything else loads with the first card. A finger opens none, and its tap follows the link.
   */
  const ID = "tip";
  /** How long the mouse has to rest on a link, in milliseconds. Whoever crosses it on the way asks for nothing. */
  const REST = 150;
  /** The same while a card is open or has just gone, for a reader who compares the things of a list. */
  const NEXT = 50;
  /** So far the mouse may move and still counts as resting, in pixels. */
  const STILL = 3;
  /** How long the way from the link to the card may take. */
  const AWAY = 120;
  /** How long after a card the next one comes sooner. */
  const WARM = 300;

  let panel = $state<HTMLElement>();
  let Card = $state.raw<typeof import("./Tip.svelte").default>();
  let shown = $state.raw<TipData>();

  onMount(() => {
    if (!("popover" in HTMLElement.prototype)) return;
    /** The link of the open card, and the one on which the mouse is. */
    let open: HTMLAnchorElement | undefined;
    let under: HTMLAnchorElement | undefined;
    /** Where the mouse is, or was when it came to rest. */
    let at = { x: 0, y: 0 };
    let resting: ReturnType<typeof setTimeout> | undefined;
    let leaving: ReturnType<typeof setTimeout> | undefined;
    let closed = -WARM;
    /** The link whose card the reader has closed. It opens again once the mouse comes back. */
    let refused: HTMLAnchorElement | undefined;

    function stay() {
      clearTimeout(leaving);
      leaving = undefined;
    }

    /** The link with a card at an element. Those to the page itself, and those whose place says it all, have none. */
    function linkAt(target: EventTarget | null): HTMLAnchorElement | undefined {
      const link = target instanceof Element ? target.closest<HTMLAnchorElement>("main a[href]") : null; // prettier-ignore
      if (!link || link.closest("[data-tip=none]")) return undefined;
      if (link.origin !== location.origin || link.pathname === location.pathname) return undefined;
      return tipAt(new URL(link.href)) ? link : undefined;
    }

    /** What the card must not cover: the line of the link that is pointed at. A card in a list is a link as a whole. */
    function boxOf(link: HTMLAnchorElement): Box {
      const lines = [...link.getClientRects()];
      const line = lines.find(({ top, bottom }) => at.y >= top - 2 && at.y <= bottom + 2);
      if (link !== under) return lines[0] ?? link.getBoundingClientRect();
      return line ?? (link.closest("li") ?? link).getBoundingClientRect();
    }
    /**
     * Whether the link stands in a text. A card above it hides only what the reader has read already, and one beside it
     * the rest of the sentence. In a list or a table it would hide the names around the link.
     */
    function isInText(link: HTMLAnchorElement): boolean {
      const block = link.closest("p, h1, h2, h3, h4, li, dd, td, th, blockquote");
      return block !== null && !block.matches("td, th") && block.textContent.length - link.textContent.length > 40; // prettier-ignore
    }
    function place() {
      if (!open || !panel) return;
      const { bottom } = document.querySelector("header")?.getBoundingClientRect() ?? { bottom: 0 };
      const free = { left: 0, top: Math.max(0, bottom), right: document.documentElement.clientWidth, bottom: innerHeight }; // prettier-ignore
      const { left, top } = placeCard(
        boxOf(open),
        { width: panel.offsetWidth, height: panel.offsetHeight },
        free,
        isInText(open) ? ["above", "below", "right", "left"] : ["right", "left", "below", "above"],
      );
      panel.style.left = `${left}px`;
      panel.style.top = `${top}px`;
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
      const isWanted = link.isConnected && (link === under || link.matches(":focus-visible"));
      if (!isWanted || !panel || !data || !card) return;
      hide();
      open = link;
      Card = card.default;
      shown = data;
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
      const isNext = open !== undefined || performance.now() - closed < WARM;
      resting = setTimeout(() => void show(link), isNext ? NEXT : REST);
    }

    function move({ target, clientX: x, clientY: y, pointerType }: PointerEvent) {
      if (pointerType === "touch") return;
      const isOnCard = target instanceof Node && panel?.contains(target);
      const link = linkAt(target);
      if (link !== under) {
        under = link;
        refused = undefined;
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
      if (!open || open.matches(":focus-visible")) return;
      if (link === open || isOnCard) stay();
      else leaving ??= setTimeout(hide, AWAY);
    }
    function out({ relatedTarget }: PointerEvent) {
      // The mouse has left the window.
      if (relatedTarget !== null) return;
      under = undefined;
      clearTimeout(resting);
      if (!open?.matches(":focus-visible")) hide();
    }
    /** A page that moves under a resting mouse sends no event of the mouse. */
    function scroll({ target }: Event) {
      if (target instanceof Node && panel?.contains(target)) return;
      clearTimeout(resting);
      if (open?.matches(":focus-visible")) place();
      else hide();
    }
    function focus({ target }: FocusEvent) {
      const link = linkAt(target);
      if (link?.matches(":focus-visible")) rest(link);
    }
    function blur() {
      clearTimeout(resting);
      if (open !== under) hide();
    }
    function press() {
      clearTimeout(resting);
      hide();
    }
    function key(event: KeyboardEvent) {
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
      window.removeEventListener("scroll", scroll, true);
      window.removeEventListener("pagehide", press);
    };
  });
</script>

<div bind:this={panel} id={ID} role="tooltip" popover="manual">
  {#if Card && shown}<Card data={shown} />{/if}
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
    font-size: var(--text-small);
    line-height: 1.35;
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
