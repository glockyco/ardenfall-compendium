<script lang="ts">
  import { spanOf } from "../../../../../pipeline/src/publish/numbers.ts";
  import ListRow from "../ListRow.svelte";
  import Rows from "../Rows.svelte";
  import type { RewardRow } from "./creation.server.ts";

  /** What the replies of a trait or a race bring. */
  const { rewards }: { rewards: readonly RewardRow[] } = $props();
</script>

<Rows>
  {#each rewards as { id, name, href, look, lines, experience } (id)}
    <ListRow
      {name}
      {href}
      {look}
      {lines}
      value={experience && `+${spanOf(experience)}`}
      unit={experience ? "XP" : undefined}
    />
  {/each}
</Rows>
