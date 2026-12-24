<script lang="ts">
  import type { Facts } from "../../../../pipeline/src/publish/document.ts";

  import { money } from "./sources.ts";

  /** What the game's tooltip says, with the effect first and the numbers after it. */
  const { facts }: { facts: Facts } = $props();

  const rows = $derived.by(() => {
    const list: [name: string, value: string, more?: string | undefined][] = [];
    if (facts.damage !== null)
      list.push([
        "Damage",
        `${facts.damage}`,
        facts.heavyAttackDamage === null ? undefined : `${facts.heavyAttackDamage} heavy attack`,
      ]);
    if (facts.physicalThreshold)
      list.push(["Physical protection", `${facts.physicalThreshold}`, "less from each hit"]);
    if (facts.magicThreshold)
      list.push(["Magic protection", `${facts.magicThreshold}`, "less from each hit"]);
    if (facts.addedMana !== null) list.push(["Extra mana", `${facts.addedMana}`]);
    if (facts.manaCost !== null) list.push(["Costs", `${facts.manaCost} mana`]);
    if (facts.cooldown !== null) list.push(["Cooldown", `${facts.cooldown} s`]);
    if (facts.skill)
      list.push(["Skill", facts.skill.name, facts.skill.minimum > 0 ? `asks for ${facts.skill.minimum}` : undefined]); // prettier-ignore
    if (facts.slot) list.push(["Worn or held", facts.slot]);
    for (const { label, value } of facts.details) list.push([label, value]);
    if (facts.value > 0) list.push(["Value", `${facts.value} ${money}`]);
    if (facts.weight > 0) list.push(["Weight", `${facts.weight}`]);
    return list;
  });
</script>

{#if facts.effects.length > 0}
  <ul class="effects">
    {#each facts.effects as { when, text }, index (index)}
      <li>
        {#if when}<b>{when}:</b>{/if}
        {text}
      </li>
    {/each}
  </ul>
{/if}
{#if facts.illegal || facts.questItem}
  <p class="flags">
    {#if facts.illegal}<span>Illegal to carry</span>{/if}
    {#if facts.questItem}<span>Quest item</span>{/if}
  </p>
{/if}
{#if facts.description}<p class="description">{facts.description}</p>{/if}
{#if rows.length > 0}
  <dl>
    {#each rows as [name, value, more] (name)}
      <div>
        <dt>{name}</dt>
        <dd>
          {value}{#if more}<small>{more}</small>{/if}
        </dd>
      </div>
    {/each}
  </dl>
{/if}

<style>
  .effects {
    display: grid;
    gap: 0.25rem;
    font-size: var(--text-lead);
    line-height: 1.35;
  }
  b {
    color: var(--tint);
  }
  .description {
    margin-top: var(--space-2);
    color: var(--ink-soft);
    font-style: italic;
  }
  .flags {
    display: flex;
    gap: 0.5rem;
    margin-top: var(--space-2);
  }
  .flags span {
    padding: 0.05rem 0.6rem 0.15rem;
    background: var(--panel-raised);
    font-weight: 800;
  }
  dl {
    display: grid;
    grid-template-columns: repeat(auto-fill, minmax(9.5rem, 1fr));
    gap: var(--space-2) var(--space-3);
    margin: var(--space-3) 0 0;
  }
  dt {
    color: var(--ink-soft);
    font-size: 1rem;
  }
  dd {
    margin: 0;
    font-weight: 800;
    line-height: 1.25;
  }
  small {
    display: block;
    font-size: 1rem;
    font-weight: 400;
  }
</style>
