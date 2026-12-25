<script lang="ts">
  import type { Facts } from "../../../../pipeline/src/publish/document.ts";
  import { linesOf } from "./effects.ts";
  import FactList, { type Fact } from "./FactList.svelte";
  import { money } from "./sources.ts";
  import Tag from "./Tag.svelte";

  /** What the game's tooltip says, with the effect first and the numbers after it. */
  const { facts, type }: { facts: Facts; type: string } = $props();
  /** The type above the name may say it already. */
  const isQuestItem = $derived(facts.questItem && type !== "Quest item");

  const rows = $derived.by(() => {
    const list: Fact[] = [];
    const add = (label: string, value: string, note?: string) => list.push({ label, value, note });
    if (facts.spells.length > 0)
      list.push({
        label: facts.spells.length === 1 ? "Spell" : "Spells",
        value: facts.spells.flatMap(({ name, address }, at) => [
          ...(at > 0 ? [{ text: ", " }] : []),
          { text: name, href: `/spells/${address}` },
        ]),
      });
    if (facts.damage !== null)
      add(
        "Damage",
        `${facts.damage}`,
        facts.addsToBow
          ? "added to the bow's"
          : facts.heavyAttackDamage === null
            ? undefined
            : `${facts.heavyAttackDamage} heavy attack`,
      );
    if (facts.physicalArmor)
      add("Physical defense", `${facts.physicalArmor}`, facts.armorNote ?? undefined);
    if (facts.magicArmor) add("Magic defense", `${facts.magicArmor}`, facts.armorNote ?? undefined);
    if (facts.addedMana !== null) add("Maximum Mana", `+${facts.addedMana}`);
    if (facts.manaCost !== null) add("Mana usage", `${facts.manaCost}`);
    if (facts.cooldown !== null) add("Cooldown", `${facts.cooldown} s`);
    if (facts.attribute) add("Attribute", facts.attribute);
    if (facts.skill) {
      const { name, minimum, isRequired } = facts.skill;
      const asked = `${isRequired ? "needs" : "weaker below"} ${minimum}`;
      add("Skill", name, minimum > 0 ? asked : undefined);
    }
    if (facts.slot) add("Slot", facts.slot);
    for (const { label, value, note } of facts.details) add(label, value, note ?? undefined);
    if (facts.value > 0) add("Value", `${facts.value} ${money}`);
    if (facts.weight > 0) add("Weight", `${facts.weight}`);
    return list;
  });
</script>

{#if facts.effects.length > 0}
  <ul>
    {#each linesOf(facts.effects) as { when, text }, index (index)}
      <li>
        {#if when}<b>{when}:</b>{/if}
        {text}
      </li>
    {/each}
  </ul>
{/if}
{#if facts.illegal || isQuestItem}
  <p class="tags">
    {#if facts.illegal}<Tag text="Illegal, most merchants won't buy it" isCrime />{/if}
    {#if isQuestItem}<Tag text="Quest item" />{/if}
  </p>
{/if}
{#if rows.length > 0}<FactList facts={rows} isGrid />{/if}
{#if facts.description}<p class="description">{facts.description}</p>{/if}

<style>
  ul {
    display: grid;
    gap: 0.25rem;
    font-size: var(--title-3);
    line-height: 1.3;
  }
  .tags {
    display: flex;
    gap: 0.375rem;
    margin-top: var(--space-2);
  }
  .description {
    max-width: 46rem;
    margin-top: var(--space-3);
    color: var(--ink-soft);
    font-style: italic;
  }
</style>
