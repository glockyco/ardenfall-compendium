<script lang="ts">
  import ListRow from "./ListRow.svelte";
  import type { Loss } from "./questlist.server.ts";
  import Rows from "./Rows.svelte";

  /** Quests, each beside what a player loses with it, because they act before a quest and not at someone's shop. */
  const { quests }: { quests: readonly { name: string; href: string; losses: readonly Loss[] }[] } = $props(); // prettier-ignore
</script>

<ul>
  {#each quests as { name, href, losses } (href)}
    <li>
      <h3><a {href}>{name}</a></h3>
      <Rows>
        {#each losses as loss (`${loss.href} ${loss.what}`)}
          <ListRow
            name={loss.name}
            href={loss.href}
            look={loss.look ?? ""}
            value={loss.what}
            lines={[loss.line]}
          />
        {/each}
      </Rows>
    </li>
  {/each}
</ul>

<style>
  li {
    display: grid;
    gap: var(--space-1) var(--space-5);
    padding-block: var(--space-3);
    border-top: 1px solid var(--line);
  }
  h3 {
    font: var(--font-group);
    text-wrap: balance;
  }
  @media (min-width: 40.01rem) {
    li {
      grid-template-columns: 5fr 7fr;
    }
    h3 {
      padding-top: var(--space-1);
    }
  }
</style>
