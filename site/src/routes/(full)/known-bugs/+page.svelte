<script lang="ts">
  import Head from "#lib/components/Head.svelte";
  import { gameVersion } from "#lib/build.ts";
  import Icon from "#lib/full/Icon.svelte";
  import More from "#lib/full/More.svelte";
  import Opening from "#lib/full/Opening.svelte";
  import Page from "#lib/full/Page.svelte";
  import Part from "#lib/full/Part.svelte";
  import Pieces from "#lib/full/Pieces.svelte";
  import Title from "#lib/full/Title.svelte";
  import type { Look } from "#lib/full/photos.ts";
  import { aboutPath, bugsPath, bugsTitle, discordUrl } from "#lib/site.ts";

  const { data } = $props();
  /** A weapon lies across its sun and stands out of it, so its sun is smaller than the round of a person. */
  const sizeOf = (look: Look) =>
    typeof look === "object" && (look.figure || look.isScene) ? 68 : 52;
  const hasOlder = $derived(data.bugs.some(({ lastSeen }) => lastSeen !== null));
</script>

<Head
  title={bugsTitle}
  description="Bugs in Ardenfall and what you can do about them."
  path={bugsPath}
/>

{#snippet picture(look: Look, size: number)}
  <div class="picture"><Icon {look} size={size / 1.5} hasShoulders /></div>
{/snippet}
{#snippet above()}
  <div>
    <Title name={bugsTitle} />
    <Opening>
      <p>
        Ardenfall is in Early Access. These bugs were seen in version {gameVersion}{hasOlder
          ? ", unless an entry names another one"
          : ""}.
      </p>
    </Opening>
  </div>
{/snippet}
<Page {above}>
  <!-- The title above says it to everyone who sees the page. -->
  <h2 class="unseen">Bugs in version {gameVersion}</h2>
  <ul>
    {#each data.bugs as { id, title, text, help, how, cause, look, lastSeen } (id)}
      <li {id}>
        {@render picture(look, sizeOf(look))}
        <div class="what">
          <h3>{title}</h3>
          <p><Pieces pieces={text} /></p>
          {#if lastSeen}
            <p class="old">
              Last seen in version {lastSeen}. Not tried in version {gameVersion} yet.
            </p>
          {/if}
        </div>
        <div class="help">
          <p class="label">What you can do</p>
          <p>
            {#if help.length > 0}<Pieces pieces={help} />{:else}Nothing helps yet.{/if}
          </p>
          <More title="Steps and cause">
            <p><Pieces pieces={how} /></p>
            <p><Pieces pieces={cause} /></p>
          </More>
        </div>
      </li>
    {/each}
  </ul>
  {#if data.fixed.length > 0}
    <Part id="fixed" title="Fixed">
      <ul>
        {#each data.fixed as { id, title, look, fixed } (id)}
          <li {id} class="done">
            {@render picture(look, 36)}
            <p class="what name">{title}</p>
            <p class="help">Fixed in version {fixed}</p>
          </li>
        {/each}
      </ul>
    </Part>
  {/if}
  <Part id="report" title="Other bugs">
    <p>
      You can tell the developers about other bugs on the <a href={discordUrl}>
        Ardenfall Discord
      </a>. If you find a mistake on this site, please <a href="{aboutPath}#mistakes">report it</a>.
    </p>
  </Part>
</Page>

<style>
  .unseen {
    position: absolute;
    width: 1px;
    height: 1px;
    overflow: hidden;
    clip-path: inset(50%);
    white-space: nowrap;
  }
  li {
    --picture: 4.25rem;
    display: grid;
    grid-template-columns: var(--picture) minmax(0, 1fr);
    gap: var(--space-1) var(--space-3);
    padding-block: var(--space-4) var(--space-3);
    border-top: 1px solid var(--line);
  }
  .picture {
    display: grid;
    place-items: start center;
  }
  h3 {
    margin-bottom: var(--space-1);
    font: var(--font-group);
  }
  .help {
    grid-column: 2;
    margin-top: var(--space-1);
  }
  .label {
    color: var(--ink-soft);
    font: var(--font-label);
  }
  .old {
    margin-top: var(--space-1);
    color: var(--ink-soft);
    font: var(--font-small);
  }
  .done {
    align-items: center;
    padding-block: var(--space-2);
  }
  .name {
    font: var(--font-name);
  }
  @media (min-width: 62.01rem) {
    li {
      grid-template-columns: repeat(12, minmax(0, 1fr));
      column-gap: var(--space-5);
    }
    .picture {
      grid-area: 1 / 1;
      width: var(--picture);
    }
    .what {
      grid-area: 1 / 1 / 2 / span 7;
      padding-left: calc(var(--picture) + var(--space-3));
    }
    .help {
      grid-area: 1 / 8 / 2 / span 5;
      margin-top: 0;
    }
  }
</style>
