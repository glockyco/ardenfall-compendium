<script lang="ts">
  import map from "#lib/assets/map.avif";
  import EndingTiles from "#lib/components/EndingTiles.svelte";
  import GuideLayout from "#lib/components/GuideLayout.svelte";
  import Head from "#lib/components/Head.svelte";
  import PinMark from "#lib/components/PinMark.svelte";
  import PlaceStrip from "#lib/components/PlaceStrip.svelte";
  import Rich from "#lib/components/Rich.svelte";
  import Section from "#lib/components/Section.svelte";
  import * as guide from "#lib/guide/content.ts";
  import { icons } from "#lib/guide/icons.ts";
  import { mapImage } from "#lib/map/area.ts";
  import { guidePath, reportUrl, siteName } from "#lib/site.ts";

  const pinOf = (id: string | undefined) => guide.pins.find((pin) => pin.id === id);
</script>

{#snippet strip(id: string | undefined)}
  {@const pin = pinOf(id)}
  {#if pin}
    <div class="strip"><PlaceStrip image={map} imageArea={mapImage} {pin} /></div>
  {/if}
{/snippet}

{#snippet request(item: guide.Request)}
  <li>
    <p class="say">"{item.say}"</p>
    <p class="soft">{item.needs}</p>
    {#if item.gold}<p class="gold">{item.gold} gold</p>{/if}
    {#if item.replies}
      <ul>
        {#each item.replies as reply (reply.say)}{@render request(reply)}{/each}
      </ul>
    {/if}
  </li>
{/snippet}

<Head
  title="{guide.title}: all five endings | {siteName}"
  description="All five endings of the Ardenfall Demo quest, with a map of the Vine of Chaos, the Mysterious Flower and the Blossom of Serenity, and what to do when the hermit is dead."
  path={guidePath}
/>

<GuideLayout
  map={{
    label: "Map of the quest",
    image: map,
    imageArea: mapImage,
    view: guide.questArea,
    pins: guide.pins,
    places: guide.places,
  }}
>
  {#snippet intro()}
    <h1>{guide.title}</h1>
    <p class="lead">{guide.intro}</p>
    <nav aria-label="Endings"><EndingTiles endings={guide.endings} {icons} /></nav>
    <nav class="jump" aria-label="More on this page">
      <a href="#steps">Steps from the start</a>
      <a href="#gold">Iago's gold</a>
      <a href="#hermit-dead">The hermit is dead</a>
    </nav>
  {/snippet}

  <h2 id="steps">Steps</h2>
  {#each guide.steps as step, index (step.id)}
    <Section id={step.id} title={step.title} pin={step.pin}>
      {#snippet mark()}<PinMark label={String(index + 1)} tone="step" large />{/snippet}
      {@render strip(step.pin)}
      {#if step.objective}<p class="soft">Objective: {step.objective}</p>{/if}
      {#each step.body as text, line (line)}<p><Rich {text} /></p>{/each}
      <div class="journal">
        <p>{step.journalLabel}:</p>
        {#each step.journal as entry (entry)}<blockquote>{entry}</blockquote>{/each}
      </div>
    </Section>
  {/each}

  <h2 id="endings">The five endings</h2>
  {#each guide.endings as ending (ending.id)}
    {@const pin = pinOf(ending.pin)}
    <Section id={ending.id} title={ending.achievement} pin={ending.pin}>
      {#snippet mark()}
        <img src={icons[ending.id]} alt="" width="48" height="48" />
      {/snippet}
      {#if pin}
        <p class="action"><PinMark label={pin.label} tone={pin.tone} />{ending.action}</p>
      {/if}
      <!-- The last step already shows the creature. -->
      {#if ending.pin !== "creature"}{@render strip(ending.pin)}{/if}
      {#each ending.body as text, line (line)}<p><Rich {text} /></p>{/each}
      <details>
        <summary>Show what happens</summary>
        <div>
          <p><strong>{ending.outcome}</strong></p>
          <p>{ending.after}</p>
          <blockquote>{ending.journal}</blockquote>
        </div>
      </details>
    </Section>
  {/each}

  <h2 id="gold">The gold Iago pays</h2>
  <p>{guide.goldIntro}</p>
  <ul class="requests">
    {#each guide.requests as item (item.say)}{@render request(item)}{/each}
  </ul>

  <h2 id="hermit-dead">The hermit is dead</h2>
  <div class="paragraphs">
    {#each guide.hermitDead as text, line (line)}<p><Rich {text} /></p>{/each}
  </div>

  <p class="basis">{guide.basis} <a href={reportUrl}>Report a mistake</a></p>
</GuideLayout>

<style>
  .lead {
    margin: 0.9rem 0 1.4rem;
  }
  .jump {
    display: flex;
    flex-wrap: wrap;
    gap: 0 1.25rem;
    margin-top: 0.9rem;
  }
  .jump a {
    padding: 0.25rem 0;
  }
  h2 {
    margin: 3.25rem 0 1rem;
  }
  .soft,
  .journal,
  blockquote {
    color: var(--ink-soft);
  }
  .journal {
    display: grid;
    gap: 0.4rem;
  }
  blockquote {
    padding-left: 0.875rem;
    border-left: 3px solid var(--line-control);
    font-style: italic;
  }
  img {
    border-radius: 5px;
  }
  .action {
    display: flex;
    align-items: center;
    gap: 0.6rem;
    font-weight: 800;
  }
  .strip {
    display: none;
  }
  details {
    margin-top: 0.35rem;
    border-radius: var(--radius);
    background: var(--panel);
  }
  summary {
    padding: 0.65rem 1rem;
    color: var(--link);
    font-weight: 800;
    cursor: pointer;
  }
  summary:hover {
    color: #fff;
  }
  details div {
    display: grid;
    gap: 0.6rem;
    padding: 0.25rem 1rem 1.1rem;
  }
  .requests {
    margin-top: 1rem;
  }
  .requests ul {
    grid-column: 1 / -1;
    margin: 0.75rem 0 0 0.25rem;
    padding-left: 1.25rem;
    border-left: 3px solid var(--line);
  }
  .requests li {
    display: grid;
    grid-template-columns: minmax(0, 1fr) auto;
    column-gap: 1.5rem;
    padding: 0.85rem 0;
    border-top: 1px solid var(--line);
  }
  .requests li li:first-child {
    border-top: 0;
    padding-top: 0;
  }
  .requests .soft {
    grid-column: 1;
  }
  .gold {
    grid-area: 1 / 2 / span 2;
    font-size: 1.25rem;
    font-weight: 800;
    white-space: nowrap;
  }
  .paragraphs {
    display: grid;
    gap: 0.75rem;
  }
  .basis {
    margin-top: 3rem;
    padding-top: 1rem;
    border-top: 1px solid var(--line);
    color: var(--ink-soft);
  }
  @media (max-width: 56.2475rem) {
    .strip {
      display: block;
    }
  }
</style>
