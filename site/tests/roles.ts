// What the styles of a page do with the roles, colours and states of `app.css`. These functions run in the page.

/** What is wrong with the look of the texts of a page: each kind of fault once, with an example. */
export function looksOff(): string[] {
  const faults = new Map<string, string>();
  const root = getComputedStyle(document.documentElement);
  const roles = [...document.styleSheets]
    .flatMap((sheet) => [...sheet.cssRules])
    .flatMap((rule) =>
      rule instanceof CSSStyleRule && rule.selectorText === ":root" ? [...rule.style] : [],
    )
    .filter((name) => name.startsWith("--font-"));
  const probe = document.createElement("span");
  /** The size, weight, height of the line and font. A slant is free, because it marks what someone else said. */
  const lookOf = ({ fontSize, fontWeight, lineHeight, fontFamily }: CSSStyleDeclaration) =>
    [parseFloat(fontSize), fontWeight, (parseFloat(lineHeight) / parseFloat(fontSize)).toFixed(2), fontFamily].join(" "); // prettier-ignore
  const paint = (name: string) => {
    probe.style.color = `var(${name})`;
    return getComputedStyle(probe).color;
  };
  /** The name of the role that a text has where it stands. Some take their size from what is around them. */
  const roleIn = (parent: Element, look: string) => {
    parent.append(probe);
    const role = roles.find((name) => {
      probe.style.font = `var(${name})`;
      return lookOf(getComputedStyle(probe)) === look;
    });
    probe.removeAttribute("style");
    probe.remove();
    return role;
  };
  document.body.append(probe);
  const [soft, beam] = [paint("--ink-soft"), paint("--beam")];
  probe.removeAttribute("style");
  probe.remove();
  const reading = parseFloat(root.getPropertyValue("--reading")) * parseFloat(root.fontSize);
  const known = new Map<string, string | undefined>();
  const isState = (one: Element) => one.closest('[aria-current], [aria-pressed="true"], [aria-selected="true"], [aria-checked="true"], .chosen, .here') !== null; // prettier-ignore
  for (const one of document.body.querySelectorAll<HTMLElement>("*")) {
    const text = [...one.childNodes].map((node) => (node.nodeType === Node.TEXT_NODE ? node.nodeValue! : "")).join("").trim(); // prettier-ignore
    if (one.matches("script, style, noscript, noscript *, title, svg *, option")) continue;
    if (!one.checkVisibility({ opacityProperty: true, visibilityProperty: true })) continue;
    const style = getComputedStyle(one);
    const add = (fault: string) => {
      const from = [...one.classList].filter((name) => !name.startsWith("svelte-")).join(".");
      const key = `${fault}: ${one.tagName.toLowerCase()}${from ? `.${from}` : ""}`;
      if (!faults.has(key)) faults.set(key, `${key} "${text.slice(0, 40)}"`);
    };
    const isRound = parseFloat(style.borderRadius) > 0 || style.clipPath !== "none";
    if (
      !isState(one) &&
      ((text && style.color === beam) || (isRound && style.backgroundColor === beam))
    )
      add("has the green of a state at rest");
    if (!text) continue;
    const own = lookOf(style);
    if (!known.has(own)) known.set(own, roleIn(one.parentElement!, own));
    // A word in bold belongs to the sentence around it.
    const role = known.get(own) ?? (one.matches("b, strong, b *, strong *") ? roleIn(one.parentElement!, own.replace(" 800 ", " 400 ")) : undefined); // prettier-ignore
    if (role === undefined) add(`has no role (${own})`);
    if (style.color === soft && /--font-(?:text|lead)/.test(role ?? "") && one.matches("p, li, dd"))
      add("is a sentence in the grey of small texts");
    const lines = document.createRange();
    lines.selectNodeContents(one);
    const boxes = [...lines.getClientRects()];
    const width = Math.max(0, ...boxes.map((box) => box.right)) - Math.min(...boxes.map((box) => box.left)); // prettier-ignore
    const height = Math.max(0, ...boxes.map((box) => box.bottom)) - Math.min(...boxes.map((box) => box.top)); // prettier-ignore
    // The lead has larger letters, so its line is longer by as much.
    const most = role === "--font-lead" ? reading * 1.1 : reading;
    if (
      one.matches("main p, main li") &&
      height > parseFloat(style.lineHeight) * 1.5 &&
      width > most + 1
    )
      add(`has lines of ${Math.round(width)} px`);
  }
  for (const one of document.querySelectorAll<HTMLElement>(
    "main summary, main button[aria-expanded]",
  )) {
    const arrow = [one, ...one.children].some((part) => getComputedStyle(part, "::after").borderBottomWidth !== "0px" && getComputedStyle(part, "::after").content !== "none"); // prettier-ignore
    if (one.checkVisibility() && !arrow && !one.querySelector("svg"))
      faults.set(`arrow ${one.className}`, `opens something and has no arrow: "${one.textContent?.trim()}"`); // prettier-ignore
  }
  return [...faults.values()];
}

/**
 * The space from the letters of each heading to the next text below it, where no picture stands between them. Lists,
 * tables and sentences bring margins of their own, and a heading once stood at six distances from what it names.
 */
export function headingSpaces(): { heading: string; space: number }[] {
  /** The upper edge of the capitals and the line on which the letters stand. */
  const lettersOf = (one: Element) => {
    const range = document.createRange();
    range.selectNodeContents(one);
    const boxes = [...range.getClientRects()].filter(
      ({ width, height }) => width > 1 && height > 1,
    );
    if (boxes.length === 0) return undefined;
    const size = parseFloat(getComputedStyle(one).fontSize);
    const blank = (boxes[0]!.height - size * 0.66) / 2;
    return { top: boxes[0]!.top + blank, bottom: boxes.at(-1)!.bottom - blank };
  };
  const visible = (one: Element) => one.checkVisibility({ opacityProperty: true, visibilityProperty: true }); // prettier-ignore
  return [...document.querySelectorAll("main .flow > :is(h2, h3)")]
    .filter(visible)
    .flatMap((heading) => {
      const next = heading.nextElementSibling;
      if (!next || !visible(next)) return [];
      const from = heading.getBoundingClientRect().bottom;
      const isDrawn = [...next.querySelectorAll("*"), next].filter(visible).some((one) => {
        const { top, height } = one.getBoundingClientRect();
        const painted = getComputedStyle(one, "::before");
        return top < from + 60 && ((height > 50 && one.matches("img, svg, canvas")) || (painted.content !== "none" && (painted.backgroundColor !== "rgba(0, 0, 0, 0)" || painted.backgroundImage !== "none"))); // prettier-ignore
      });
      if (isDrawn) return [];
      const texts = [next, ...next.querySelectorAll("*")].filter(
        (one) => visible(one) && [...one.childNodes].some((node) => node.nodeType === Node.TEXT_NODE && node.nodeValue!.trim()), // prettier-ignore
      );
      const tops = texts.flatMap((one) => lettersOf(one)?.top ?? []);
      const own = lettersOf(heading);
      return own && tops.length > 0
        ? [
            {
              heading: heading.textContent!.trim(),
              space: Math.round(Math.min(...tops) - own.bottom),
            },
          ]
        : [];
    });
}

/** The controls whose ring of focus something cuts off, one of each kind. */
export function cutRings(): string[] {
  const cut = new Map<string, string>();
  for (const one of document.querySelectorAll<HTMLElement>("a, button, summary, input, select")) {
    const kind = `${one.parentElement?.className} ${one.tagName} ${one.className}`;
    if (cut.has(kind) || one.matches(".skip") || !one.checkVisibility()) continue;
    one.scrollIntoView({ block: "center", behavior: "instant" });
    one.focus({ focusVisible: true, preventScroll: true } as FocusOptions);
    const { outlineStyle, outlineWidth, outlineOffset } = getComputedStyle(one);
    if (outlineStyle === "none" || document.activeElement !== one) continue;
    const reach = parseFloat(outlineWidth) + parseFloat(outlineOffset);
    const ring = one.getBoundingClientRect();
    let isCut = ring.top - reach < 0;
    for (
      let around = one.parentElement;
      around && around !== document.body && !isCut;
      around = around.parentElement
    ) {
      const { overflowX, overflowY, clipPath, overflowClipMargin } = getComputedStyle(around);
      // What is clipped can leave some room for the rings within it.
      const room = overflowX === "clip" ? parseFloat(overflowClipMargin) || 0 : 0;
      const { left, right, top, bottom } = around.getBoundingClientRect();
      const box = {
        left: left - room,
        right: right + room,
        top: top - room,
        bottom: bottom + room,
      };
      if (overflowX !== "visible" || clipPath !== "none") isCut ||= ring.left - reach < box.left - 0.5 || ring.right + reach > box.right + 0.5; // prettier-ignore
      if (overflowY !== "visible" || clipPath !== "none") isCut ||= ring.top - reach < box.top - 0.5 || ring.bottom + reach > box.bottom + 0.5; // prettier-ignore
      // What can scroll brings the ring into view by itself.
      if (/auto|scroll/.test(overflowX + overflowY)) break;
    }
    if (isCut) cut.set(kind, `the ring around "${one.textContent?.trim() || one.getAttribute("aria-label")}" (${one.className.replace(/svelte-\w+/g, "").trim()}) is cut off`); // prettier-ignore
  }
  (document.activeElement as HTMLElement | null)?.blur();
  return [...cut.values()];
}
