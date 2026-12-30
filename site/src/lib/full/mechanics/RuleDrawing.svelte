<script lang="ts">
  import { ruleKeys } from "#lib/guide/rules.ts";
  import type { RuleDrawings } from "../gamerules.server.ts";
  import Standings from "../Standings.svelte";
  import Table from "../Table.svelte";
  import Bars from "./Bars.svelte";
  import Bounty from "./Bounty.svelte";
  import Controls from "./Controls.svelte";
  import Cures from "./Cures.svelte";
  import Effects from "./Effects.svelte";
  import LevelTable from "./LevelTable.svelte";
  import Locks from "./Locks.svelte";
  import Prices from "./Prices.svelte";
  import Tables from "./Tables.svelte";

  /** The numbers of a topic in the full game. Some topics have none. */
  const { id, data }: { id: string; data: RuleDrawings } = $props();
</script>

{#if id === "healing"}<Cures cures={data.cures} />
{:else if id === "resting"}<Tables tables={[data.beds]} isShort />
{:else if id === "levels"}<LevelTable levels={data.levels} />
{:else if id === "weapons"}<Table {...data.weapons} />
{:else if id === "armor"}<Tables tables={[data.armor]} isShort />
{:else if id === "durability"}<Table {...data.repair} />
{:else if id === "spells"}<Table {...data.casting} />
{:else if id === "effects"}<Effects groups={data.effects} />
{:else if id === "moving"}<Tables tables={data.moving} isShort />
{:else if id === "sneaking"}
  <p>How far away enemies hear your steps, compared with walking upright:</p>
  <Bars bars={data.hearing} />
{:else if id === "lockpicking"}<Locks data={data.locks} />
{:else if id === "bounty"}<Bounty data={data.bounty} />
{:else if id === "money"}<Prices />
{:else if id === "brewing"}<Table {...data.benches} />
{:else if id === "reputation"}<Standings {...data.reputation} />
{:else if id === "travel"}<Table {...data.rides} />
{:else if id === "controls"}<Controls keys={ruleKeys} />{/if}

<style>
  p {
    margin-bottom: var(--space-3);
    color: var(--ink-soft);
  }
</style>
