<script lang="ts">
  import { guidePath } from "#lib/site.ts";

  /** The path of the page that shows the header. */
  const { current }: { current: string } = $props();
</script>

<header>
  <a class="brand" href="/" aria-label="Ardenfall Compendium, home">
    Ardenfall <span>Compendium</span>
  </a>
  <nav aria-label="Site">
    <a href={guidePath} aria-current={current === guidePath ? "page" : undefined}>Quest guide</a>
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
    gap: 1rem;
    height: var(--header);
    padding: 0 var(--gutter);
    background: var(--ground-deep);
  }
  a {
    display: flex;
    align-items: center;
    height: 100%;
    color: var(--ink);
    text-decoration: none;
    white-space: nowrap;
  }
  .brand {
    gap: 0.3em;
    font-size: clamp(1.0625rem, 5.3vw, 1.25rem);
    font-weight: 800;
  }
  .brand span {
    color: var(--accent);
  }
  nav {
    height: 100%;
  }
  nav a {
    border-block: 3px solid transparent;
  }
  nav a:hover,
  nav a[aria-current] {
    border-bottom-color: var(--accent);
  }
</style>
