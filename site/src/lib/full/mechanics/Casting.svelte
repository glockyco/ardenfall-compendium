<script lang="ts">
  import type { Drawings } from "../mechanics.server.ts";
  import Icon from "../Icon.svelte";

  const { data }: { data: Drawings["casting"] } = $props();
</script>

<ul>
  {#each data as { name, example, cast, uses, skill } (name)}
    <li>
      <div class="look"><Icon look={example.look} size={104} /></div>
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
    grid-template-columns: repeat(3, minmax(0, 1fr));
    gap: var(--space-5);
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
  @media (max-width: 62rem) {
    ul {
      grid-template-columns: minmax(0, 1fr);
    }
  }
</style>
