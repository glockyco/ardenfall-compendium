<script lang="ts">
  import { page } from "$app/state";
  import { isIndexed } from "#lib/build.ts";
  import { siteName, origin } from "#lib/site.ts";
  import preview from "#lib/assets/preview.jpg";

  interface Props {
    /** What the page is called. The tab and search engines also name the site, and a chat app shows it above. */
    title: string;
    /** The title names the site itself. */
    isWhole?: boolean;
    description: string;
    /** The address of the page. A page without one stays out of search engines. */
    path?: string;
  }
  const { title, isWhole = false, description, path }: Props = $props();
  const picture = $derived(
    page.data.preview ?? {
      src: preview,
      alt: "Ardenfall Compendium, with a green book, over a harbor in the evening",
    },
  );
</script>

<svelte:head>
  <title>{isWhole ? title : `${title} - ${siteName}`}</title>
  <meta name="description" content={description} />
  {#if path}
    <link rel="canonical" href="{origin}{path}" />
    <meta property="og:type" content="website" />
    <meta property="og:site_name" content={siteName} />
    <meta property="og:title" content={title} />
    <meta property="og:description" content={description} />
    <meta property="og:url" content="{origin}{path}" />
    <meta property="og:image" content="{origin}{picture.src}" />
    <meta property="og:image:width" content="1200" />
    <meta property="og:image:height" content="630" />
    <meta property="og:image:alt" content={picture.alt} />
    <meta name="twitter:card" content="summary_large_image" />
  {/if}
  {#if !path || !isIndexed}
    <meta name="robots" content="noindex" />
  {/if}
</svelte:head>
