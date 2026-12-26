<script lang="ts">
  import { endsOfValue } from "./effects.ts";
  import type { Strength } from "./spells.server.ts";

  interface Props {
    list: readonly Strength[];
    attribute: string;
    skill: string;
  }
  /** The same numbers at the end of the way. */
  const { list, attribute, skill }: Props = $props();
</script>

<table>
  <thead>
    <tr>
      <th scope="col">Version</th>
      {#each list[0]!.measures as { label } (label)}<th scope="col">{label}</th>{/each}
    </tr>
  </thead>
  <tbody>
    {#each list as { id, name, measures } (id)}
      <tr>
        <th scope="row">{name}</th>
        {#each measures as { label, value } (label)}<td>{endsOfValue(value)[1]}</td>{/each}
      </tr>
    {/each}
  </tbody>
</table>
<p>With {attribute} 10 and {skill} 100.</p>

<style>
  table {
    width: 100%;
    border-collapse: collapse;
    text-align: left;
  }
  :is(th, td) {
    padding: 0.4rem var(--space-3) 0.4rem 0;
    border-bottom: 1px solid var(--line);
  }
  thead th {
    color: var(--ink-soft);
    font-size: var(--text-small);
    font-weight: 400;
  }
  td {
    font-weight: 800;
  }
  p {
    margin-top: var(--space-1);
    color: var(--ink-soft);
    font-size: var(--text-small);
  }
</style>
