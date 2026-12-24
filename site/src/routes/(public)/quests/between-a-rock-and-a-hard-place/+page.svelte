<script lang="ts">
  import CreaturePoster from "#lib/components/CreaturePoster.svelte";
  import EndingTiles from "#lib/components/EndingTiles.svelte";
  import Fold from "#lib/components/Fold.svelte";
  import GuideLayout from "#lib/components/GuideLayout.svelte";
  import Head from "#lib/components/Head.svelte";
  import Medallion from "#lib/components/Medallion.svelte";
  import PinMark from "#lib/components/PinMark.svelte";
  import PlaceInset from "#lib/components/PlaceInset.svelte";
  import Rich from "#lib/components/Rich.svelte";
  import RouteStops from "#lib/components/RouteStops.svelte";
  import Section from "#lib/components/Section.svelte";
  import * as guide from "#lib/guide/content.ts";
  import { icons } from "#lib/guide/icons.ts";
  import { scenes } from "#lib/guide/scenes.ts";
  import { mapImage } from "#lib/map/area.ts";
  import { picture } from "#lib/pictures.ts";
  import { guidePath, reportUrl, siteName } from "#lib/site.ts";

  const map = picture("map");
  const pinOf = (id: string | undefined) => guide.pins.find((pin) => pin.id === id);
  const note =
    "Arches, treetops and cave roofs are cut away, so that you can see the ground. Dotted lines show the hidden ways.";
</script>

{#snippet inset(id: string | undefined)}
  {@const pin = pinOf(id)}
  {#if pin}<PlaceInset image={map} imageArea={mapImage} {pin} />{/if}
{/snippet}

{#snippet request(item: guide.Request)}
  <li>
    <p class="say">"{item.say}"</p>
    <p class="soft">Needs: {item.needs}</p>
    {#if item.replies}
      <ul>
        {#each item.replies as reply (reply.say)}{@render request(reply)}{/each}
      </ul>
    {/if}
  </li>
{/snippet}

<Head
  title="{guide.title}: all five endings | {siteName}"
  description="Walkthrough for all five endings of the Ardenfall Demo quest: how to reach the floating island, where the Vine of Chaos, the Mysterious Flower and the Food Store Key are, and how to get Iago's gold."
  path={guidePath}
/>

<div class="opening"><CreaturePoster level="h1" opening /></div>

<GuideLayout
  {note}
  map={{
    label: "Map of the quest",
    image: map,
    imageArea: mapImage,
    view: guide.questArea,
    pins: guide.pins,
    places: guide.places,
    lines: guide.lines,
  }}
>
  {#snippet intro()}
    <p class="lead">{guide.intro}</p>
    <nav aria-label="Endings"><EndingTiles endings={guide.endings} {icons} /></nav>
    <p class="advice"><Rich text={guide.advice} /></p>
    <nav class="jump" aria-label="More on this page">
      <a href="#steps">Quest walkthrough</a>
      <a href="#vent">Way to the floating island</a>
      <a href="#gold">Iago's reward</a>
      <a href="#hermit-dead">If Hermit Yogek is dead</a>
    </nav>
  {/snippet}

  <h2 id="steps">Quest walkthrough</h2>
  {#each guide.steps as step, index (step.id)}
    {#snippet corner()}{@render inset(step.pin)}{/snippet}
    <Section
      id={step.id}
      title={step.title}
      pin={step.pin}
      scene={scenes[step.id]}
      inset={corner}
      plain
    >
      {#snippet mark()}<PinMark label={String(index + 1)} tone="step" large />{/snippet}
      {#each step.body as text, line (line)}<p><Rich {text} /></p>{/each}
      {#if step.id === "plant"}
        <ul class="plants">
          {#each guide.plants as plant (plant.ending)}
            <li>
              <a href="#{plant.ending}">
                <img
                  {...picture(plant.picture)}
                  sizes="(max-width: 56rem) 30vw, 12rem"
                  width="720"
                  height="480"
                  alt=""
                  loading="lazy"
                />
                <strong>{plant.name}</strong>
                <span>{plant.where}</span>
              </a>
            </li>
          {/each}
        </ul>
      {/if}
      {#if step.folds.length > 0}
        <div class="folds">
          {#each step.folds as fold (fold.title)}<Fold {fold} />{/each}
        </div>
      {/if}
    </Section>
  {/each}

  <h2 id="endings">All five endings</h2>
  {#each guide.endings as ending (ending.id)}
    {@const tone = guide.toneOf(ending.pin)}
    {#snippet corner()}{@render inset(ending.pin)}{/snippet}
    <div class="ending">
      <Section
        id={ending.id}
        title={ending.achievement}
        pin={ending.pin}
        scene={scenes[ending.id]}
        inset={corner}
      >
        {#snippet mark()}<Medallion icon={icons[ending.id] ?? ""} {tone} />{/snippet}
        <p class="action">{ending.action}</p>
        {#each ending.body as text, line (line)}<p><Rich {text} /></p>{/each}
        {#if ending.route}<RouteStops route={ending.route} {tone} />{/if}
        {#if ending.finish}<p><Rich text={ending.finish} /></p>{/if}
        {#if ending.folds.length > 0}
          <div class="folds">
            {#each ending.folds as fold (fold.title)}<Fold {fold} />{/each}
          </div>
        {/if}
        <details class="outcome">
          <summary>
            <svg viewBox="0 0 40 24" aria-hidden="true">
              <path class="light" d="M14 12 40 0v24z" />
              <path d="M7 1l1.5 3 5 3v2h-1v6h1l-3 3 1 6h-9l1-6-3-3h1V9h-1V7l5-3z" />
            </svg>
            Show the outcome
          </summary>
          <div>
            <img
              {...picture(ending.picture.name)}
              sizes="(max-width: 56.2475rem) 90vw, 36rem"
              width="1280"
              height="640"
              alt={ending.picture.alt}
              loading="lazy"
            />
            <p><strong>{ending.outcome}</strong></p>
            {#each ending.after as text (text)}<p>{text}</p>{/each}
          </div>
        </details>
      </Section>
    </div>
  {/each}

  <h2 id="gold">Iago's reward of 200 gold</h2>
  <div class="paragraphs">
    {#each guide.goldIntro as text, line (line)}<p><Rich {text} /></p>{/each}
  </div>
  <ul class="requests">
    {#each guide.requests as item (item.say)}{@render request(item)}{/each}
  </ul>

  <h2 id="hermit-dead">If Hermit Yogek is dead</h2>
  <div class="paragraphs">
    {#each guide.hermitDead as text, line (line)}<p><Rich {text} /></p>{/each}
  </div>

  <h2 id="achievements">Achievements along the way</h2>
  <dl>
    {#each guide.achievements as [name, how] (name)}
      <div>
        <dt>{name}</dt>
        <dd>{how}</dd>
      </div>
    {/each}
  </dl>

  <p class="basis">{guide.basis} <a href={reportUrl}>Report a mistake</a></p>
</GuideLayout>

<style>
  .opening {
    background: var(--crimson);
  }
  .lead {
    margin-bottom: var(--space-4);
    font-size: var(--text-lead);
    line-height: 1.4;
  }
  .advice {
    margin-top: var(--space-3);
  }
  .plants {
    display: grid;
    grid-template-columns: repeat(3, minmax(0, 1fr));
    gap: var(--space-3);
    margin-top: var(--space-1);
  }
  .plants a {
    display: block;
    color: var(--ink);
    text-decoration: none;
  }
  .plants a:hover strong {
    color: var(--beam);
  }
  .plants img {
    width: 100%;
    height: auto;
    aspect-ratio: 1;
    object-fit: cover;
    clip-path: var(--chipped);
  }
  .plants strong {
    display: block;
    margin-top: 0.5rem;
    line-height: 1.15;
  }
  .plants span {
    display: block;
    margin-top: 0.2rem;
    color: var(--ink-soft);
    font-size: var(--text-small);
    line-height: 1.25;
  }
  .folds {
    margin-top: var(--space-1);
  }
  .outcome img {
    width: 100%;
    height: auto;
    clip-path: var(--chipped);
  }
  dl {
    display: grid;
    gap: var(--space-2);
    margin: 0;
  }
  dt {
    font-weight: 800;
  }
  dd {
    margin: 0;
    color: var(--ink-soft);
  }
  .jump {
    display: flex;
    flex-wrap: wrap;
    gap: 0 var(--space-4);
    margin-top: var(--space-3);
  }
  .jump a {
    padding: 0.25rem 0;
  }
  h2 {
    margin: var(--space-6) 0 var(--space-4);
  }
  .soft {
    color: var(--ink-soft);
  }
  .action {
    font-size: 1.3125rem;
    font-weight: 800;
  }
  .ending {
    --medallion: 7rem;
    --mark: 7rem;
  }
  .ending + .ending {
    margin-top: var(--space-3);
  }
  .ending :global(h3) {
    padding-bottom: 0.45rem;
    font-size: var(--title-2);
    line-height: 1;
  }

  /* What an ending does stays in the dark until the reader turns the light on. */
  .outcome {
    position: relative;
    isolation: isolate;
    margin-top: var(--space-1);
  }
  .outcome::before {
    content: "";
    position: absolute;
    inset: 0;
    z-index: -1;
    background: var(--panel);
    clip-path: var(--chipped);
  }
  summary {
    display: flex;
    align-items: center;
    gap: 0.75rem;
    padding: 0.75rem 1.125rem 0.8rem;
    font-weight: 800;
    list-style: none;
    cursor: pointer;
  }
  summary::-webkit-details-marker {
    display: none;
  }
  summary svg {
    width: 2.5rem;
    height: 1.5rem;
    fill: var(--accent);
  }
  .light {
    fill: var(--beam);
    opacity: 0;
    scale: 0.2 0.6;
    transform-origin: 35% 50%;
    transition:
      opacity 0.2s,
      scale 0.3s;
  }
  summary:hover {
    color: var(--beam);
  }
  summary:hover .light {
    opacity: 0.45;
    scale: 0.6 0.8;
  }
  [open] .light {
    opacity: 1;
    scale: 1;
  }
  .outcome > div {
    display: grid;
    gap: var(--space-2);
    padding: 0.125rem 1.125rem 1.25rem;
  }
  @media (prefers-reduced-motion: no-preference) {
    .outcome {
      interpolate-size: allow-keywords;
    }
    .outcome::details-content {
      height: 0;
      overflow: clip;
      transition:
        height 0.3s,
        content-visibility 0.3s allow-discrete;
    }
    .outcome[open]::details-content {
      height: auto;
    }
  }

  .requests {
    margin-top: var(--space-3);
  }
  .requests ul {
    margin: 0.75rem 0 0 0.25rem;
    padding-left: 1.25rem;
    border-left: 3px solid var(--line);
  }
  .requests li {
    padding: 0.85rem 0;
    border-top: 1px solid var(--line);
  }
  .requests li li:first-child {
    border-top: 0;
    padding-top: 0;
  }
  .paragraphs {
    display: grid;
    gap: var(--space-2);
  }
  .basis {
    margin-top: var(--space-5);
    padding-top: var(--space-3);
    border-top: 1px solid var(--line);
    color: var(--ink-soft);
  }
  @media (max-width: 56.2475rem) {
    .ending {
      --medallion: 5rem;
      --mark: 5rem;
    }
    /* One line, so that the name stands on the ground and not on the picture. */
    .ending :global(h3) {
      font-size: clamp(1.25rem, 7vw, var(--title-2));
      white-space: nowrap;
    }
  }
</style>
