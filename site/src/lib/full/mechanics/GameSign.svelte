<script lang="ts">
  import type { ShownSign } from "../topics.server.ts";

  /** What the game itself shows of a rule: a few replies of a conversation, or a symbol. */
  const { sign }: { sign: ShownSign } = $props();
</script>

{#if sign.kind === "replies"}
  <ul>
    {#each sign.replies as { look, check, says } (check)}
      <li>
        <img class="white" src={look} alt="" width="24" height="24" loading="lazy" />
        <p>({check}) {says}</p>
      </li>
    {/each}
  </ul>
{:else}
  <div>
    <img src={sign.look} alt={sign.alt} width="36" height="36" loading="lazy" />
    <p>{sign.text}</p>
  </div>
{/if}

<style>
  ul {
    display: grid;
    gap: 2px;
  }
  li,
  div {
    display: flex;
    align-items: center;
    gap: var(--space-2);
  }
  li {
    padding: var(--space-1) var(--space-2);
    background: var(--ground-deep);
  }
  img {
    flex: none;
    object-fit: contain;
  }
  /* The game draws the symbol of a check in white. */
  .white {
    filter: brightness(0) invert(1);
  }
  p {
    font: var(--font-small);
  }
  div p {
    color: var(--ink-soft);
  }
</style>
