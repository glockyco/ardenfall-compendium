<script lang="ts">
  import Head from "#lib/components/Head.svelte";
  import { guidePath, siteName } from "#lib/site.ts";
</script>

<Head title="Page not found | {siteName}" description="This address has no page." />

<div>
  <h1>This page doesn't exist</h1>
  <p>
    The old pages about the Demo are gone. The full compendium opens after the game is released,
    which is planned for 25 January 2027.
  </p>
  <ul>
    <li><a href={guidePath}>Guide to "Between a rock and a hard place"</a></li>
    <li><a href="/">Home</a></li>
  </ul>
</div>

<style>
  div {
    display: grid;
    gap: 1rem;
    max-width: 44rem;
    padding: clamp(2.5rem, 12vh, 7rem) var(--gutter);
  }
  li a {
    display: inline-block;
    padding: 0.3rem 0;
  }
</style>
