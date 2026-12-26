<script lang="ts">
  import { hasGuide, isDemo } from "#lib/build.ts";
  import Mark from "./Mark.svelte";
  import { compendiums, demoUrl, discordUrl, gameUrl, reportUrl, rulesPath, supportUrl } from "#lib/site.ts"; // prettier-ignore

  const icons = import.meta.glob<string>("#lib/assets/compendium-*.webp", {
    eager: true,
    query: "?url",
    import: "default",
  });
  const iconOf = (href: string) => {
    const id = new URL(href).hostname.split(".")[0];
    return Object.entries(icons).find(([path]) => path.endsWith(`compendium-${id}.webp`))?.[1];
  };
  const groups = [
    {
      title: "The game",
      links: [
        { name: "Ardenfall on Steam", href: gameUrl },
        { name: "Ardenfall Demo on Steam", href: demoUrl },
        { name: "Ardenfall Discord", href: discordUrl },
      ],
    },
    {
      title: "This site",
      links: [
        ...(hasGuide ? [{ name: "How the game works", href: rulesPath }] : []),
        { name: "Factions", href: "/factions" },
        { name: "Report a mistake", href: reportUrl },
        { name: "Ko-fi", href: supportUrl },
      ],
    },
  ];

  /** Where the pictures on the page come from. */
  const { credit }: { credit?: string | undefined } = $props();
</script>

<footer class="brushed">
  <section class="others" aria-labelledby="footer-others">
    <h2 id="footer-others">Compendiums for other games</h2>
    <ul>
      {#each compendiums as link (link.href)}
        <li>
          <a href={link.href}>
            <img src={iconOf(link.href)} alt="" width="36" height="36" loading="lazy" />{link.name}
          </a>
        </li>
      {/each}
    </ul>
  </section>
  {#each groups as group (group.title)}
    <section>
      <h2>{group.title}</h2>
      <ul>
        {#each group.links as link (link.href)}
          <li><a href={link.href}>{link.name}</a></li>
        {/each}
      </ul>
    </section>
  {/each}
  <div class="about">
    <Mark />
    <p>
      This is a fan-made site. Ardenfall and its artwork belong to Spellcast Studios.
      {#if isDemo}
        The map and the pages about places, people, creatures, items and spells show the Ardenfall
        Demo.
      {/if}
      {credit}
    </p>
  </div>
</footer>

<style>
  footer {
    display: grid;
    grid-template-columns: minmax(0, 2.4fr) repeat(2, minmax(0, 1fr));
    gap: var(--space-5);
    padding: var(--space-4) var(--sides) var(--space-5);
    background: var(--ground-deep);
  }
  h2 {
    margin-bottom: var(--space-2);
    font-size: 1.375rem;
  }
  li a {
    display: inline-flex;
    align-items: center;
    gap: 0.75rem;
    min-height: 2.25rem;
    color: var(--ink);
    text-decoration-color: var(--line-control);
  }
  li a:hover {
    color: var(--beam);
    text-decoration-color: currentColor;
  }
  .others ul {
    display: grid;
    grid-template-columns: repeat(auto-fill, minmax(12rem, 1fr));
    gap: 0.375rem var(--space-4);
  }
  .others a {
    min-height: 2.75rem;
  }
  .others img {
    border-radius: 0.375rem;
  }
  .about {
    grid-column: 1 / -1;
    display: grid;
    grid-template-columns: auto 1fr;
    align-items: start;
    gap: 0.875rem;
  }
  p {
    max-width: 62rem;
    color: var(--ink-soft);
    font-size: var(--text-small);
  }
  @media (max-width: 60rem) {
    footer {
      grid-template-columns: repeat(2, minmax(0, 1fr));
      gap: var(--space-4) var(--space-3);
    }
    .others {
      grid-column: 1 / -1;
    }
    .others ul {
      grid-template-columns: repeat(auto-fill, minmax(min(11rem, 45%), 1fr));
    }
  }
</style>
