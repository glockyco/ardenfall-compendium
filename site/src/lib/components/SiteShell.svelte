<script lang="ts">
  import "../../app.css";
  import { onNavigate } from "$app/navigation";
  import { page } from "$app/state";
  import display from "#lib/fonts/compendium-display.woff2";
  import regular from "#lib/fonts/alegreya-sans-regular.woff2";
  import SiteFooter from "./SiteFooter.svelte";
  import SiteHeader from "./SiteHeader.svelte";

  /** What every page has around it: the styles, the header and the footer. */
  const { children } = $props();

  // Without a full load the page changes as softly as `@view-transition` in app.css does it with one.
  onNavigate(({ from, to, complete }) => {
    if (!document.startViewTransition || from?.url.pathname === to?.url.pathname) return;
    return new Promise((ready) => {
      document.startViewTransition(async () => {
        ready();
        await complete;
      });
    });
  });
</script>

<svelte:head>
  {#each [display, regular] as font (font)}
    <link rel="preload" href={font} as="font" type="font/woff2" crossorigin="anonymous" />
  {/each}
</svelte:head>

<a class="skip" href="#main">Skip to content</a>
<SiteHeader current={page.url.pathname} />
<main id="main" tabindex="-1">{@render children()}</main>
<!-- A page that fills the window has no end to scroll to. -->
{#if !page.data.whole}<SiteFooter credit={page.data.credit} />{/if}

<style>
  main {
    min-height: 60vh;
  }
  main:focus {
    outline: none;
  }
  .skip {
    position: absolute;
    left: -100vw;
    z-index: 20;
    padding: 0.75rem 1rem;
    background: var(--ink);
    color: var(--ink-dark);
  }
  .skip:focus {
    left: 0;
  }
</style>
