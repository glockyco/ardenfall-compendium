<script lang="ts">
  import type { Point } from "#lib/map/camera.ts";

  /** The name of the mark under the pointer, above it and inside the edge of the map. */
  const { name, at }: { name: string; at: Point } = $props();
  let tip = $state<HTMLElement>();
  let width = $state(0);
  let height = $state(0);
  /** It keeps so far from the edge, and from the middle of its mark, in pixels. */
  const [EDGE, AWAY] = [4, 24];
  const left = $derived.by(() => {
    const room = tip?.offsetParent?.clientWidth ?? 0;
    return Math.max(EDGE + width / 2, Math.min(at.x, room - EDGE - width / 2));
  });
  const isBelow = $derived(at.y - AWAY - height < EDGE);
</script>

<p
  bind:this={tip}
  bind:offsetWidth={width}
  bind:offsetHeight={height}
  class:below={isBelow}
  style:left="{left}px"
  style:top="{isBelow ? at.y + AWAY : at.y - AWAY}px"
>
  {name}
</p>

<style>
  p {
    position: absolute;
    z-index: 2;
    width: max-content;
    max-width: calc(100% - 0.5rem);
    margin: 0;
    padding: 0.125rem var(--space-2) var(--space-0);
    background: var(--ground-deep);
    translate: -50% -100%;
    pointer-events: none;
  }
  .below {
    translate: -50% 0;
  }
</style>
