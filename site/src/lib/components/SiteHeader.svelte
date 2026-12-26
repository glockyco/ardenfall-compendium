<script lang="ts">
  import { hasQuestPages } from "#lib/build.ts";
  import { demoUrl, discordUrl, guidePath, siteName, supportUrl } from "#lib/site.ts";
  import Search from "#lib/full/Search.svelte";
  import Mark from "./Mark.svelte";

  /** The path of the page that shows the header. */
  const { current }: { current: string } = $props();

  /** The first one stands in the header of a narrow screen. That shows the others in a menu. */
  const quests = hasQuestPages
    ? { name: "Quests", href: "/quests" }
    : { name: "Quest guide", href: guidePath };
  const sections = [
    { name: "Map", href: "/map" },
    { name: "Places", href: "/places" },
    { name: "Items", href: "/items" },
    { name: "People", href: "/people" },
    { name: "Creatures", href: "/creatures" },
    { name: "Spells", href: "/spells" },
  ];

  // The icons of Steam and Discord are from Simple Icons, which are in the public domain. The cup has the
  // shapes of Ko-fi's own logo from https://more.ko-fi.com/brand-assets, filled in one colour like the others.
  const links = [
    {
      name: "Ardenfall Demo on Steam",
      href: demoUrl,
      icon: "M11.979 0C5.678 0 .511 4.86.022 11.037l6.432 2.658c.545-.371 1.203-.59 1.912-.59.063 0 .125.004.188.006l2.861-4.142V8.91c0-2.495 2.028-4.524 4.524-4.524 2.494 0 4.524 2.031 4.524 4.527s-2.03 4.525-4.524 4.525h-.105l-4.076 2.911c0 .052.004.105.004.159 0 1.875-1.515 3.396-3.39 3.396-1.635 0-3.016-1.173-3.331-2.727L.436 15.27C1.862 20.307 6.486 24 11.979 24c6.627 0 11.999-5.373 11.999-12S18.605 0 11.979 0zM7.54 18.21l-1.473-.61c.262.543.714.999 1.314 1.25 1.297.539 2.793-.076 3.332-1.375.263-.63.264-1.319.005-1.949s-.75-1.121-1.377-1.383c-.624-.26-1.29-.249-1.878-.03l1.523.63c.956.4 1.409 1.5 1.009 2.455-.397.957-1.497 1.41-2.454 1.012H7.54zm11.415-9.303c0-1.662-1.353-3.015-3.015-3.015-1.665 0-3.015 1.353-3.015 3.015 0 1.665 1.35 3.015 3.015 3.015 1.663 0 3.015-1.35 3.015-3.015zm-5.273-.005c0-1.252 1.013-2.266 2.265-2.266 1.249 0 2.266 1.014 2.266 2.266 0 1.251-1.017 2.265-2.266 2.265-1.253 0-2.265-1.014-2.265-2.265z",
    },
    {
      name: "Ardenfall Discord",
      href: discordUrl,
      icon: "M20.317 4.3698a19.7913 19.7913 0 00-4.8851-1.5152.0741.0741 0 00-.0785.0371c-.211.3753-.4447.8648-.6083 1.2495-1.8447-.2762-3.68-.2762-5.4868 0-.1636-.3933-.4058-.8742-.6177-1.2495a.077.077 0 00-.0785-.037 19.7363 19.7363 0 00-4.8852 1.515.0699.0699 0 00-.0321.0277C.5334 9.0458-.319 13.5799.0992 18.0578a.0824.0824 0 00.0312.0561c2.0528 1.5076 4.0413 2.4228 5.9929 3.0294a.0777.0777 0 00.0842-.0276c.4616-.6304.8731-1.2952 1.226-1.9942a.076.076 0 00-.0416-.1057c-.6528-.2476-1.2743-.5495-1.8722-.8923a.077.077 0 01-.0076-.1277c.1258-.0943.2517-.1923.3718-.2914a.0743.0743 0 01.0776-.0105c3.9278 1.7933 8.18 1.7933 12.0614 0a.0739.0739 0 01.0785.0095c.1202.099.246.1981.3728.2924a.077.077 0 01-.0066.1276 12.2986 12.2986 0 01-1.873.8914.0766.0766 0 00-.0407.1067c.3604.698.7719 1.3628 1.225 1.9932a.076.076 0 00.0842.0286c1.961-.6067 3.9495-1.5219 6.0023-3.0294a.077.077 0 00.0313-.0552c.5004-5.177-.8382-9.6739-3.5485-13.6604a.061.061 0 00-.0312-.0286zM8.02 15.3312c-1.1825 0-2.1569-1.0857-2.1569-2.419 0-1.3332.9555-2.4189 2.157-2.4189 1.2108 0 2.1757 1.0952 2.1568 2.419 0 1.3332-.9555 2.4189-2.1569 2.4189zm7.9748 0c-1.1825 0-2.1569-1.0857-2.1569-2.419 0-1.3332.9554-2.4189 2.1569-2.4189 1.2108 0 2.1757 1.0952 2.1568 2.419 0 1.3332-.946 2.4189-2.1568 2.4189Z",
    },
    {
      name: "Support this site on Ko-fi",
      href: supportUrl,
      icon: "M18.05 3.15C16.53 3 15.47 2.95 11.37 2.95C8.73 2.95 6.51 2.97 4.71 3.2C2.33 3.5 0.3 5.33 0.3 8.69C0.3 12.06 0.48 14.67 1.85 16.98C3.39 19.61 5.97 21.05 9.32 21.05H10.13C14.23 21.05 16.46 18.88 17.57 17.15C18.05 16.39 18.41 15.63 18.64 14.87C21.55 14.62 23.7 12.21 23.7 9.28V8.87C23.7 5.71 21.63 3.5 18.05 3.15H18.05ZM16.85 10.75C16.85 11.12 17.13 11.39 17.61 11.39C19.16 11.39 20.01 10.51 20.01 9.05C20.01 7.59 19.16 6.68 17.61 6.68C17.13 6.68 16.85 6.96 16.85 7.32V10.76V10.75ZM4.68 10.32C4.68 11.81 5.52 13.1 6.58 14.12C7.29 14.8 8.4 15.51 9.16 15.96C9.39 16.09 9.62 16.17 9.87 16.17C10.18 16.17 10.43 16.09 10.63 15.96C11.39 15.51 12.51 14.8 13.19 14.12C14.28 13.1 15.12 11.81 15.12 10.32C15.12 8.69 13.9 7.25 12.15 7.25C11.11 7.25 10.41 7.78 9.87 8.52C9.39 7.78 8.66 7.25 7.62 7.25C5.85 7.25 4.68 8.69 4.68 10.32",
    },
  ];
</script>

<header>
  <a class="brand" href="/" aria-label="{siteName}, home">
    <Mark />
    <span class="name"><b>Ardenfall</b> <i>Compendium</i></span>
  </a>
  <nav aria-label="Site">
    <a
      class="page"
      href={quests.href}
      aria-current={current.startsWith(quests.href) ? "page" : undefined}
    >
      {quests.name}
    </a>
    {#each sections as { name, href } (href)}
      <a class="page" {href} aria-current={current.startsWith(href) ? "page" : undefined}>
        {name}
      </a>
    {/each}
    <details class="menu">
      <summary>Menu</summary>
      <ul>
        {#each [quests, ...sections] as { name, href } (href)}
          <li>
            <a {href} aria-current={current.startsWith(href) ? "page" : undefined}>{name}</a>
          </li>
        {/each}
      </ul>
    </details>
    <Search />
    {#each links as link (link.href)}
      <a class="icon" href={link.href} aria-label={link.name} title={link.name}>
        <svg viewBox="0 0 24 24" aria-hidden="true"><path d={link.icon} /></svg>
      </a>
    {/each}
  </nav>
</header>

<style>
  header {
    position: sticky;
    top: 0;
    z-index: 10;
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: var(--space-3);
    height: var(--header);
    padding: 0 var(--sides);
    view-transition-name: header;
  }
  header::before {
    content: "";
    position: absolute;
    inset: 0;
    z-index: -1;
    background: var(--ground-deep);
  }
  a {
    color: var(--ink);
    text-decoration: none;
    white-space: nowrap;
  }
  .brand {
    display: flex;
    align-items: center;
    gap: 0.625rem;
  }
  .name {
    display: grid;
    font-family: var(--display);
    line-height: 1;
  }
  b {
    font-size: 1.375rem;
  }
  i {
    color: var(--accent);
    font-size: 1.06rem;
    font-style: normal;
  }
  .brand:hover :is(b, i) {
    color: var(--beam);
  }
  nav {
    display: flex;
    align-items: center;
    height: 100%;
    margin-right: -0.625rem;
  }
  .page {
    position: relative;
    display: flex;
    align-items: center;
    height: 100%;
    margin-right: 0.625rem;
    font-weight: 800;
  }
  .page + .page {
    margin-left: 1rem;
  }
  .page::after {
    content: "";
    position: absolute;
    inset: auto -0.375rem 0.75rem;
    height: 0.375rem;
    background: var(--beam);
    clip-path: polygon(0 60%, 30% 25%, 72% 10%, 100% 35%, 66% 62%, 25% 100%);
    opacity: 0;
    transform-origin: 0 50%;
    transition: opacity var(--quick);
  }
  .page:hover {
    color: var(--ink);
  }
  .page:hover::after,
  .page[aria-current]::after {
    opacity: 1;
  }
  @media (prefers-reduced-motion: no-preference) {
    .page::after {
      scale: 0 1;
      transition:
        opacity var(--quick),
        scale var(--calm) var(--ease);
    }
    .page:hover::after,
    .page[aria-current]::after {
      scale: 1;
    }
  }
  .icon {
    display: grid;
    place-items: center;
    width: 2.75rem;
    height: 2.75rem;
    color: var(--ink-soft);
  }
  .icon:hover {
    color: var(--beam);
  }
  svg {
    width: 1.375rem;
    height: 1.375rem;
    fill: currentColor;
    fill-rule: evenodd;
  }
  .menu {
    display: none;
    position: relative;
    margin-right: 0.625rem;
  }
  summary {
    display: flex;
    align-items: center;
    gap: 0.5rem;
    min-height: 2.75rem;
    font-weight: 800;
    list-style: none;
    cursor: pointer;
  }
  summary::-webkit-details-marker {
    display: none;
  }
  /* The same arrow as in the folds. */
  summary::after {
    content: "";
    width: 0.6rem;
    height: 0.6rem;
    border: solid currentColor;
    border-width: 0 2.5px 2.5px 0;
    rotate: 45deg;
    translate: 0 -0.15rem;
  }
  [open] > summary::after {
    rotate: 225deg;
    translate: 0 0.15rem;
  }
  .menu ul {
    position: absolute;
    top: 100%;
    right: 0;
    min-width: 12rem;
    padding: var(--space-2) 0;
    background: var(--ground-deep);
    box-shadow: 0 0.5rem 1.5rem #0008;
  }
  .menu a {
    display: flex;
    align-items: center;
    min-height: 2.75rem;
    padding: 0 var(--space-3);
    font-weight: 800;
  }
  .menu a:is(:hover, [aria-current]) {
    color: var(--beam);
  }
  @media (max-width: 73rem) {
    .page {
      display: none;
    }
    .menu {
      display: block;
    }
  }
  /* The footer repeats these links, so a phone keeps room for the name. */
  @media (max-width: 34rem) {
    .icon {
      display: none;
    }
    nav {
      margin-right: 0;
    }
    .page {
      margin-right: 0;
    }
  }
  @media (max-width: 22rem) {
    header {
      gap: 0.5rem;
    }
    .brand {
      gap: 0.375rem;
    }
  }
</style>
