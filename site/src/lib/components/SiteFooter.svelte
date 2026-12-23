<script lang="ts">
  import { compendiums, gameLinks, reportUrl } from "#lib/site.ts";

  /** Where the pictures on the page come from. */
  const { credit }: { credit?: string | undefined } = $props();
</script>

<footer>
  <section aria-labelledby="footer-game">
    <h2 id="footer-game">The game</h2>
    <ul>
      {#each gameLinks as link (link.href)}
        <li><a href={link.href}>{link.name}</a></li>
      {/each}
    </ul>
  </section>
  <section aria-labelledby="footer-others">
    <h2 id="footer-others">Other compendiums</h2>
    <ul>
      {#each compendiums as link (link.href)}
        <li><a href={link.href}>{link.name}</a></li>
      {/each}
    </ul>
  </section>
  <section aria-labelledby="footer-report">
    <h2 id="footer-report">Found a mistake?</h2>
    <ul>
      <li><a href={reportUrl}>Report it on GitHub</a></li>
    </ul>
  </section>
  <p>
    Unofficial fan site. Ardenfall is made by Spellcast Studios, who neither make nor endorse this
    site. {credit}
  </p>
</footer>

<style>
  footer {
    display: grid;
    grid-template-columns: repeat(auto-fit, minmax(min(15rem, 100%), 1fr));
    gap: 1.5rem 3rem;
    padding: 2rem var(--gutter) 2.5rem;
    background: var(--ground-deep);
    font-size: 1.0625rem;
  }
  h2 {
    margin-bottom: 0.35rem;
    font-size: 1.0625rem;
  }
  ul {
    display: flex;
    flex-wrap: wrap;
    gap: 0 1.25rem;
  }
  li a {
    display: inline-block;
    padding: 0.2rem 0;
  }
  p {
    grid-column: 1 / -1;
    max-width: 60rem;
    color: var(--ink-soft);
  }
</style>
