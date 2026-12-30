<script lang="ts">
  import type { Piece } from "../links.ts";
  import Pieces from "../Pieces.svelte";
  import Shot from "./Shot.svelte";

  interface Props {
    data: {
      lock: number;
      assault: number;
      theftTimes: number;
      kill: number;
      stopAt: number;
      bountyForDay: number;
      below: readonly Piece[];
      /** What happens to someone who neither pays nor goes to jail. */
      refused: string;
    };
    shots?: readonly { name: string; alt: string }[];
  }
  const { data, shots = [] }: Props = $props();
  const crimes = $derived([
    { at: data.lock, name: "Picking someone's lock, each try", value: `${data.lock}` },
    { at: data.assault, name: "Hurting someone", value: `${data.assault}` },
    { at: null, name: "Stealing or failing to pickpocket", value: `${data.theftTimes}x the value` },
    { at: data.kill, name: "Killing someone", value: data.kill.toLocaleString("en-US") },
  ]);
  const line = $derived(data.stopAt / data.kill);
</script>

{#if shots.length > 0}
  <div class="shots">
    {#each shots as shot (shot.name)}
      <Shot {...shot} width={1000} height={800} sizes="(max-width: 40rem) 100vw, 24rem" />
    {/each}
  </div>
{/if}
<ul class="crimes">
  {#each crimes as { name, value } (name)}
    <li><strong>{value}</strong> {name}</li>
  {/each}
</ul>
<div class="scale" style:--line={line} aria-hidden="true">
  <span class="low">Bounty 0</span><span class="guard">{data.stopAt}</span>
</div>
<ul class="sides">
  <li>
    <h3>Below {data.stopAt}</h3>
    <p>
      <Pieces pieces={data.below} />
    </p>
  </li>
  <li>
    <h3>{data.stopAt} or more</h3>
    <p>The guards come to arrest you, and you can choose:</p>
    <dl>
      <div>
        <dt>Pay</dt>
        <dd>Costs as much Diyuul as your bounty.</dd>
      </div>
      <div>
        <dt>Go to jail</dt>
        <dd>
          One day for every {data.bountyForDay} bounty. You also lose your XP toward the next level.
        </dd>
      </div>
      <div>
        <dt>Fight or run</dt>
        <dd>{data.refused}</dd>
      </div>
    </dl>
  </li>
</ul>

<style>
  .shots {
    display: grid;
    grid-template-columns: repeat(auto-fit, minmax(min(16rem, 100%), 1fr));
    max-width: 49rem;
    gap: var(--space-3);
    margin-bottom: var(--space-4);
  }
  .crimes {
    display: grid;
    grid-template-columns: repeat(4, minmax(0, 1fr));
    gap: var(--space-3) var(--space-5);
  }
  .crimes li {
    line-height: 1.3;
  }
  strong {
    display: block;
    font: 700 var(--title-3) / 1.15 var(--display);
  }
  /* The bounty grows from left to right, and from the line on the guards come. */
  .scale {
    position: relative;
    height: 2.25rem;
    margin-top: var(--space-4);
    background: linear-gradient(
      to right,
      var(--panel-raised) calc(var(--line) * 100%),
      var(--bar) calc(var(--line) * 100%)
    );
    clip-path: var(--chipped);
    font-weight: 800;
  }
  .scale span {
    position: absolute;
    top: 50%;
    padding-inline: var(--space-3);
    translate: 0 -50%;
  }
  .guard {
    left: calc(var(--line) * 100%);
    color: var(--ink-dark);
  }
  .sides {
    display: grid;
    grid-template-columns: 1fr 1fr;
    gap: var(--space-4);
    margin-top: var(--space-3);
  }
  .sides > li {
    padding-right: var(--space-4);
  }
  .sides > li > :global(*) {
    max-width: 32rem;
  }
  h3 {
    margin-bottom: var(--space-3);
    font-size: var(--title-4);
  }
  dl {
    margin: var(--space-1) 0 0;
    line-height: 1.35;
  }
  dl > div {
    display: grid;
    grid-template-columns: 7.5rem minmax(0, 1fr);
    padding-block: var(--space-1);
  }
  dt {
    font-weight: 800;
  }
  dd {
    margin: 0;
  }
  @media (max-width: 62rem) {
    .crimes {
      grid-template-columns: 1fr 1fr;
    }
  }
  @media (max-width: 40rem) {
    .sides {
      grid-template-columns: minmax(0, 1fr);
    }
    .sides > li {
      padding-right: 0;
    }
  }
</style>
