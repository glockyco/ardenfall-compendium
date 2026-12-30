<script lang="ts">
  import { effectShots } from "#lib/guide/effects.ts";
  import { crimeShots, keys } from "#lib/guide/mechanics.ts";
  import type { Drawings } from "../mechanics.server.ts";
  import Armor from "./Armor.svelte";
  import Bounty from "./Bounty.svelte";
  import Casting from "./Casting.svelte";
  import Controls from "./Controls.svelte";
  import Doses from "./Doses.svelte";
  import Effects from "./Effects.svelte";
  import Healing from "./Healing.svelte";
  import Hits from "./Hits.svelte";
  import Levels from "./Levels.svelte";
  import Locks from "./Locks.svelte";
  import Night from "./Night.svelte";
  import Prices from "./Prices.svelte";
  import Sneaking from "./Sneaking.svelte";
  import Tables from "./Tables.svelte";

  /** The numbers of a topic in the Demo. */
  const { id, data }: { id: string; data: Drawings } = $props();
</script>

{#if id === "controls"}<Controls {keys} />
{:else if id === "healing"}<Healing data={data.healing} />
{:else if id === "fighting"}<Hits data={data.hits} />
{:else if id === "weapons"}<Tables tables={[data.weapons]} />
{:else if id === "moving"}<Tables tables={data.moving} isShort />
{:else if id === "effects"}<Effects groups={data.effects} shots={effectShots} />
{:else if id === "armor"}<Armor data={data.armor} />
{:else if id === "spells"}<Casting data={data.casting} />
{:else if id === "potions"}<Doses data={data.doses} />
{:else if id === "lockpicking"}<Locks data={data.locks} />
{:else if id === "bounty"}<Bounty data={data.bounty} shots={crimeShots} />
{:else if id === "money"}<Prices />
{:else if id === "sneaking"}<Sneaking />
{:else if id === "night"}<Night />
{:else}<Levels data={data.levels} />{/if}
