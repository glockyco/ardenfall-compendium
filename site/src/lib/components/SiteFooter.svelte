<script lang="ts">
  import { dataDay, gameVersion, isIndexed } from "#lib/build.ts";
  import { compendiumMark } from "#lib/pictures.ts";
  import Mark from "./Mark.svelte";
  import { aboutPath, compendiums, contactUrl, discordUrl, gameUrl, guideUrl, reportUrl, siteName, supportUrl } from "#lib/site.ts"; // prettier-ignore

  const links = [
    { name: "About", href: aboutPath },
    { name: "Report a mistake", href: isIndexed ? reportUrl : contactUrl },
    { name: "Ko-fi", href: supportUrl },
    // It is public, like the list for mistakes, so the preview doesn't lead there.
    ...(isIndexed ? [{ name: "Steam guide", href: guideUrl }] : []),
    { name: "Ardenfall on Steam", href: gameUrl },
    { name: "Ardenfall Discord", href: discordUrl },
  ];
</script>

<footer class="brushed">
  <nav aria-label="Compendiums">
    <ul>
      <li>
        <a href="/" aria-current="true">
          <span><Mark /></span>{siteName.replace(" Compendium", "")}
        </a>
      </li>
      {#each compendiums as { name, href } (href)}
        <li>
          <a {href}>
            <span>
              <img src={compendiumMark(href)} alt="" width="36" height="36" loading="lazy" />
            </span>
            {name}
          </a>
        </li>
      {/each}
    </ul>
  </nav>
  <div>
    <ul>
      {#each links as { name, href } (href)}<li><a {href}>{name}</a></li>{/each}
    </ul>
    <p>
      Data from version {gameVersion} of the game, read on {dataDay}. A fan-made project. Ardenfall
      and its artwork belong to Spellcast Studios.
    </p>
  </div>
</footer>

<style>
  footer {
    display: grid;
    gap: var(--space-2);
    padding: var(--space-4) var(--sides) var(--space-4);
    background: var(--ground-deep);
  }
  ul,
  div {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    gap: 0 var(--space-4);
  }
  div {
    justify-content: space-between;
  }
  nav ul {
    justify-content: space-between;
  }
  a {
    display: inline-flex;
    align-items: center;
    gap: var(--space-2);
    min-height: 2.75rem;
    color: var(--ink);
    text-decoration-color: var(--line-control);
  }
  a:hover {
    color: var(--beam);
    text-decoration-color: currentColor;
  }
  nav a {
    font: var(--font-tile);
    text-decoration: none;
  }
  span {
    display: grid;
    place-items: center;
    width: 2.25rem;
  }
  img {
    border-radius: 0.375rem;
  }
  p {
    color: var(--ink-soft);
    font: var(--font-small);
  }
  /* Too narrow for one line, they stand in two or three even ones. */
  @media (max-width: 68rem) {
    nav ul {
      display: grid;
      grid-template-columns: repeat(3, auto);
    }
  }
  @media (max-width: 40rem) {
    nav ul {
      grid-template-columns: 1fr 1fr;
      gap: 0 var(--space-3);
    }
    div ul {
      column-gap: var(--space-3);
    }
  }
</style>
