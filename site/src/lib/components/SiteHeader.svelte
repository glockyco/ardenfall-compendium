<script lang="ts">
  import { full } from "#lib/build.ts";
  import { demoUrl, discordUrl, guidePath, siteName, supportUrl } from "#lib/site.ts";
  import Mark from "./Mark.svelte";

  /** The path of the page that shows the header. */
  const { current }: { current: string } = $props();
  const home = $derived(current === "/");

  // The icons are from Simple Icons, which are in the public domain.
  const links = [
    {
      name: "Free Demo on Steam",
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
      icon: "M11.351 2.715c-2.7 0-4.986.025-6.83.26C2.078 3.285 0 5.154 0 8.61c0 3.506.182 6.13 1.585 8.493 1.584 2.701 4.233 4.182 7.662 4.182h.83c4.209 0 6.494-2.234 7.637-4a9.5 9.5 0 0 0 1.091-2.338C21.792 14.688 24 12.22 24 9.208v-.415c0-3.247-2.13-5.507-5.792-5.87-1.558-.156-2.65-.208-6.857-.208m0 1.947c4.208 0 5.09.052 6.571.182 2.624.311 4.13 1.584 4.13 4v.39c0 2.156-1.792 3.844-3.87 3.844h-.935l-.156.649c-.208 1.013-.597 1.818-1.039 2.546-.909 1.428-2.545 3.064-5.922 3.064h-.805c-2.571 0-4.831-.883-6.078-3.195-1.09-2-1.298-4.155-1.298-7.506 0-2.181.857-3.402 3.012-3.714 1.533-.233 3.559-.26 6.39-.26m6.547 2.287c-.416 0-.65.234-.65.546v2.935c0 .311.234.545.65.545 1.324 0 2.051-.754 2.051-2s-.727-2.026-2.052-2.026m-10.39.182c-1.818 0-3.013 1.48-3.013 3.142 0 1.533.858 2.857 1.949 3.897.727.701 1.87 1.429 2.649 1.896a1.47 1.47 0 0 0 1.507 0c.78-.467 1.922-1.195 2.623-1.896 1.117-1.039 1.974-2.364 1.974-3.897 0-1.662-1.247-3.142-3.039-3.142-1.065 0-1.792.545-2.338 1.298-.493-.753-1.246-1.298-2.312-1.298",
    },
  ];
</script>

<header class:home class:full={current === guidePath}>
  <a class="brand" href="/" aria-label="{siteName}, home">
    <span class="mark"><Mark /></span>
    <span class="name"><b>Ardenfall</b> <i>Compendium</i></span>
  </a>
  <nav aria-label="Site">
    <a class="page" href={guidePath} aria-current={current === guidePath ? "page" : undefined}>
      Quest guide
    </a>
    {#if full}
      <a class="page" href="/items" aria-current={current === "/items" ? "page" : undefined}>
        Items
      </a>
    {/if}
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
    background: var(--ground-deep);
  }
  /* The guide's map runs to the edge of the window. */
  .full {
    padding-inline: var(--gutter);
  }
  /* On home the picture reaches up to the edge of the window. */
  .home {
    position: absolute;
    inset: 0 0 auto;
    height: calc(var(--header) + 2.5rem);
    padding-bottom: 1.75rem;
    padding-top: 0.25rem;
    background: linear-gradient(rgb(24 7 10 / 88%) 20%, rgb(24 7 10 / 60%) 65%, rgb(24 7 10 / 0%));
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
  .mark {
    width: 2.5rem;
    height: 2.5rem;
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
  .home i {
    color: var(--ink);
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
  .page::after {
    content: "";
    position: absolute;
    inset: auto -0.375rem 0.75rem;
    height: 0.375rem;
    background: var(--beam);
    clip-path: polygon(0 60%, 30% 25%, 72% 10%, 100% 35%, 66% 62%, 25% 100%);
    scale: 0 1;
    transform-origin: 0 50%;
    transition: scale 0.2s;
  }
  .page + .page {
    margin-left: 1rem;
  }
  .page:hover {
    color: var(--ink);
  }
  .page:hover::after,
  .page[aria-current]::after {
    scale: 1;
  }
  .icon {
    display: grid;
    place-items: center;
    width: 2.75rem;
    height: 2.75rem;
    color: var(--ink-soft);
  }
  .home .icon {
    color: var(--ink);
  }
  .icon:hover {
    color: var(--beam);
  }
  svg {
    width: 1.375rem;
    height: 1.375rem;
    fill: currentColor;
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
  /* Two pages and the name need the whole width of a small phone. */
  @media (max-width: 22rem) {
    header:has(.page + .page) .mark {
      display: none;
    }
  }
</style>
