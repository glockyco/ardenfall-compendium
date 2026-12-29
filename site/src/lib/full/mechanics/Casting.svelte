<script lang="ts">
  import type { Drawings } from "../mechanics.server.ts";
  import Icon from "../Icon.svelte";

  const { data }: { data: Drawings["casting"] } = $props();
</script>

<ul>
  {#each data as { name, look, example, cast, uses, skill } (name)}
    <li>
      <div class="look"><Icon {look} size={104} /></div>
      <h3>{name}</h3>
      <p>{cast}</p>
      <dl>
        <div>
          <dt>Uses</dt>
          <dd>{uses}</dd>
        </div>
        <div>
          <dt>Skill</dt>
          <dd>{skill}</dd>
        </div>
        <div>
          <dt>Found in the first cave</dt>
          <dd><a href={example.href}>{example.name}</a></dd>
        </div>
      </dl>
    </li>
  {/each}
</ul>

<style>
  ul {
    display: grid;
    gap: var(--space-5);
  }
  /* Beside each other, their lines stand at one height, however long the text above them is. */
  @media (min-width: 40.01rem) {
    ul {
      grid-template-columns: repeat(3, minmax(0, 1fr));
      grid-template-rows: repeat(4, auto);
      gap: 0 var(--space-5);
    }
    li {
      display: grid;
      grid-row: span 4;
      grid-template-rows: subgrid;
    }
  }
  .look {
    display: grid;
    justify-items: center;
    padding-block: var(--space-2);
    /* A stave stands so far out of its sun that it would widen the page on a narrow phone. */
    margin-inline: calc(-1 * var(--gutter));
    overflow-x: clip;
  }
  h3 {
    margin-top: var(--space-2);
    font-size: var(--title-3);
    text-align: center;
  }
  p {
    margin-block: var(--space-1) var(--space-3);
    line-height: 1.35;
    text-align: center;
    text-wrap: balance;
  }
  dl {
    margin: 0;
    line-height: 1.3;
  }
  dl > div {
    display: grid;
    grid-template-columns: 8rem minmax(0, 1fr);
    align-items: baseline;
    padding-block: var(--space-2);
    border-top: 1px solid var(--line);
  }
  dt {
    color: var(--ink-soft);
    font-size: var(--text-small);
  }
  dd {
    margin: 0;
    font-weight: 800;
  }
  a {
    text-decoration-thickness: 1px;
    text-underline-offset: 0.2em;
  }
  /* On a tablet each value stands below its label. */
  @media (min-width: 40.01rem) and (max-width: 62rem) {
    ul {
      column-gap: var(--space-4);
    }
    dl > div {
      grid-template-columns: minmax(0, 1fr);
    }
  }
</style>
