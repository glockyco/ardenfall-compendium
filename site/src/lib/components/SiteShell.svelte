<script lang="ts">
  import "../../app.css";
  import { page } from "$app/state";
  import display from "#lib/fonts/compendium-display.woff2";
  import regular from "#lib/fonts/alegreya-sans-regular.woff2";
  import SiteFooter from "./SiteFooter.svelte";
  import SiteHeader from "./SiteHeader.svelte";
  import { useDraft } from "./lab/draft.svelte.ts";
  import LabHeader from "./lab/LabHeader.svelte";
  import Tips from "#lib/full/Tips.svelte";

  /** What every page has around it: the styles, the header and the footer. */
  const { children } = $props();
  const draft = useDraft();
</script>

<svelte:head>
  {#each [display, regular] as font (font)}
    <link rel="preload" href={font} as="font" type="font/woff2" crossorigin="anonymous" />
  {/each}
</svelte:head>

<a class="skip" href="#main">Skip to content</a>
{#if draft.now === "now"}<SiteHeader current={page.url.pathname} />{:else}<LabHeader
    current={page.url.pathname}
    draft={draft.now}
  />{/if}
<main id="main" tabindex="-1">{@render children()}</main>
<!-- A page that fills the window has no end to scroll to. -->
{#if !page.data.whole}<SiteFooter />{/if}
<Tips />

<style>
  main {
    flex: 1;
    min-width: 0;
  }
  main:focus {
    outline: none;
  }
  .skip {
    position: absolute;
    left: -100vw;
    z-index: 20;
    padding: var(--space-2) var(--space-3);
    background: var(--ink);
    color: var(--ink-dark);
  }
  .skip:focus {
    left: 0;
  }
</style>
