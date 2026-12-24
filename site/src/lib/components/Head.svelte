<script lang="ts">
  import { full } from "#lib/build.ts";
  import { siteName, origin } from "#lib/site.ts";
  import preview from "#lib/assets/preview.jpg";

  interface Props {
    title: string;
    description: string;
    /** The address of the page. A page without one stays out of search engines. */
    path?: string;
  }
  const { title, description, path }: Props = $props();
</script>

<svelte:head>
  <title>{title}</title>
  <meta name="description" content={description} />
  {#if path}
    <link rel="canonical" href="{origin}{path}" />
    <meta property="og:type" content="website" />
    <meta property="og:site_name" content={siteName} />
    <meta property="og:title" content={title} />
    <meta property="og:description" content={description} />
    <meta property="og:url" content="{origin}{path}" />
    <meta property="og:image" content="{origin}{preview}" />
    <meta property="og:image:width" content="1200" />
    <meta property="og:image:height" content="630" />
    <meta
      property="og:image:alt"
      content="Ardenfall Compendium, beside a lighthouse whose green light crosses a bay at sunset"
    />
    <meta name="twitter:card" content="summary_large_image" />
  {/if}
  {#if !path || full}
    <meta name="robots" content="noindex" />
  {/if}
</svelte:head>
