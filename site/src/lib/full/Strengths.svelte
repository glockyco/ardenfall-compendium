<script lang="ts">
  import Compared, { type ComparedRow } from "./Compared.svelte";
  import Pieces from "./Pieces.svelte";
  import type { Row } from "./rows.ts";
  import Show from "./Show.svelte";
  import type { Strength } from "./spells.server.ts";
  import Tag from "./Tag.svelte";

  interface Props {
    list: readonly Strength[];
    /** What the skill is called, such as `Elemental Magic`. */
    skill: string | null;
    /** The marks on the map, by the id of the strength. */
    marks: ReadonlyMap<string, Row>;
    chosen: string | undefined;
    onShow: ((id: string) => void) | undefined;
  }
  const { list, skill, marks, chosen, onShow }: Props = $props();
  const hasCooldown = $derived(new Set(list.map(({ cooldown }) => cooldown)).size > 1);
  const isShort = $derived(list.every(({ name, short }) => name !== short));
  /** The numbers of a strength in the order of the columns. */
  const numbersOf = ({ measures, mana, cooldown, skill: needed }: Strength) => [
    ...measures,
    { label: "Mana", value: mana },
    ...(hasCooldown ? [{ label: "Cooldown", value: cooldown ?? "None" }] : []),
    ...(list.some((each) => each.skill) ? [{ label: skill ?? "Skill", value: needed ?? "None" }] : []), // prettier-ignore
  ];
  const rows = $derived(
    list.map((strength): ComparedRow => {
      const { id, name, short, href, effects, summons } = strength;
      const texts = [
        ...effects.map(({ attack, text }) => ({ label: attack || null, text })),
        ...(summons ? [{ label: null, text: summons }] : []),
      ];
      return { id, name, short, href, texts, numbers: numbersOf(strength) };
    }),
  );
</script>

<Compared title={isShort ? "Tier" : "Name"} list={rows} {chosen}>
  {#snippet from(id)}
    {@const { name, source, way } = list.find((each) => each.id === id)!}
    {@const mark = marks.get(id)}
    <div>
      {#if mark && onShow}
        <Show kind={mark.kind} {name} isChosen={id === chosen} onShow={() => onShow(id)} />
      {/if}
      {#if source}
        <div class="source">
          <p class="giver">
            <b>
              {#if source.href}<a href={source.href}>
                  {source.name}
                </a>{:else}{source.name}{/if}
            </b>
            {#if source.value}
              <span>
                <b>{source.value}</b>{#if source.unit}&nbsp;{source.unit}{/if}
              </span>
            {/if}
          </p>
          {#each source.lines as pieces, at (at)}<p><Pieces {pieces} /></p>{/each}
          {#if source.isTheft}<p><Tag text="Theft" isCrime /></p>{/if}
        </div>
      {:else if way.length > 0}<p class="way"><Pieces pieces={way} /></p>
      {:else}<p class="way">No known source.</p>{/if}
    </div>
  {/snippet}
</Compared>

<style>
  p {
    font-size: var(--text-small);
  }
  .source p:not(.giver) {
    color: var(--ink-soft);
  }
  div {
    display: flex;
    gap: 0.25rem;
  }
  div > :global(button) {
    flex: none;
    margin-block: -0.75rem;
  }
  .source {
    flex: 1;
    display: block;
  }
  .giver {
    display: flex;
    justify-content: space-between;
    gap: var(--space-2);
    font-size: inherit;
  }
  .giver span {
    white-space: nowrap;
  }
</style>
