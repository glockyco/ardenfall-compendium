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
  const sizeOf = (name: string) => {
    probe.style.font = `var(${name})`;
    return parseFloat(getComputedStyle(probe).fontSize);
  };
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
  const [titleSize, partSize] = [sizeOf("--font-title"), sizeOf("--font-part")];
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
    // A title with a long word gets smaller letters on a phone, but stays larger than the heading of a part.
    const isFitted = one.matches("h1") && parseFloat(style.fontSize) >= partSize && roleIn(one.parentElement!, own.replace(/^\S+/, `${titleSize}`)) !== undefined; // prettier-ignore
    if (role === undefined && !isFitted) add(`has no role (${own})`);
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

/** The space above and below the letters of a heading, and what stands above it. A space beside a picture is missing. */
interface HeadingSpace {
  heading: string;
  above?: number;
  after?: string;
  below?: number;
}
/**
 * The spaces around the headings of a page, from letter to letter. Lists, tables and sentences bring margins of their
 * own, and a heading once stood at six distances from what it names.
 */
export function headingSpaces(): HeadingSpace[] {
  const visible = (one: Element) => one.checkVisibility({ opacityProperty: true, visibilityProperty: true }); // prettier-ignore
  const holdsText = (one: Element) => [...one.childNodes].some((node) => node.nodeType === Node.TEXT_NODE && node.nodeValue!.trim()); // prettier-ignore
  /** The upper edge of the capitals and the line on which the letters stand. */
  const lettersOf = (one: Element) => {
    const range = document.createRange();
    range.selectNodeContents(one);
    const boxes = [...range.getClientRects()].filter(({ width, height }) => width > 1 && height > 1); // prettier-ignore
    if (boxes.length === 0) return undefined;
    const size = parseFloat(getComputedStyle(one).fontSize);
    const blank = (boxes[0]!.height - size * 0.66) / 2;
    return { top: boxes[0]!.top + blank, bottom: Math.max(...boxes.map(({ bottom }) => bottom)) - blank }; // prettier-ignore
  };
  // What is fixed to the window lies over any of it.
  const fixed = [...document.querySelectorAll("main *")].filter((one) => getComputedStyle(one).position === "fixed"); // prettier-ignore
  /** Where something ends for the eye. A face is larger than the circle that cuts it. */
  const endOf = (one: Element): number => {
    let { bottom } = one.getBoundingClientRect();
    for (
      let around = one.parentElement;
      around && around !== document.body;
      around = around.parentElement
    )
      if (getComputedStyle(around).overflowY !== "visible")
        bottom = Math.min(bottom, around.getBoundingClientRect().bottom);
    return bottom;
  };
  /** Whether the eye sees the lower edge of its box: a picture, a control, a panel or a line below a list. */
  const hasEdge = (one: Element) => {
    const { backgroundColor, borderBottomWidth } = getComputedStyle(one);
    return one.matches("img, canvas, input, .button") || backgroundColor !== "rgba(0, 0, 0, 0)" || borderBottomWidth !== "0px"; // prettier-ignore
  };
  const seen = [...document.querySelectorAll("main *")]
    .filter((one) => visible(one) && !fixed.some((other) => other.contains(one)))
    .flatMap((one) => {
      if (hasEdge(one)) return [{ one, bottom: endOf(one) }];
      return holdsText(one) ? [{ one, bottom: lettersOf(one)?.bottom ?? 0 }] : [];
    });
  /** From the lowest thing that a reader sees above a part in its column. */
  const aboveOf = (heading: Element, top: number): Partial<HeadingSpace> => {
    const part = heading.closest("section.h2");
    const before = part?.previousElementSibling;
    if (heading.localName !== "h2" || !before || !visible(before)) return {};
    const [last] = seen.filter(({ one }) => before.contains(one)).toSorted((a, b) => b.bottom - a.bottom); // prettier-ignore
    if (!last) return {};
    const after = `${last.one.localName} "${last.one.textContent!.trim().slice(0, 30)}"`;
    return { above: Math.round(top - last.bottom), after };
  };
  /** To the letters below it, where no picture stands between them. */
  const belowOf = (heading: Element, bottom: number): Partial<HeadingSpace> => {
    const next = (heading.closest(".heading, .marked") ?? heading).nextElementSibling;
    if (!next || !visible(next)) return {};
    const from = heading.getBoundingClientRect().bottom;
    const isDrawn = [...next.querySelectorAll("*"), next].filter(visible).some((one) => {
      const { top, height } = one.getBoundingClientRect();
      const painted = getComputedStyle(one, "::before");
      return top < from + 60 && ((height > 50 && one.matches("img, svg, canvas")) || (painted.content !== "none" && (painted.backgroundColor !== "rgba(0, 0, 0, 0)" || painted.backgroundImage !== "none"))); // prettier-ignore
    });
    if (isDrawn) return {};
    const tops = [next, ...next.querySelectorAll("*")]
      .filter((one) => visible(one) && holdsText(one))
      .flatMap((one) => lettersOf(one)?.top ?? []);
    return tops.length > 0 ? { below: Math.round(Math.min(...tops) - bottom) } : {};
  };
  // The name of a place before its picture keeps to that.
  return [
    ...document.querySelectorAll("main .flow:not(.pictured) > :is(h2, h3, .heading, .marked)"),
  ]
    .map((one) => (one.matches("h2, h3") ? one : one.querySelector("h2, h3")!))
    .filter((heading) => heading && !heading.matches(".minor") && visible(heading))
    .flatMap((heading) => {
      const own = lettersOf(heading);
      if (!own) return [];
      return [
        {
          heading: heading.textContent!.trim(),
          ...aboveOf(heading, own.top),
          ...belowOf(heading, own.bottom),
        },
      ];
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
