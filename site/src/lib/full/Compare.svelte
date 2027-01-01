<script lang="ts">
  import { reached } from "./character/steps.ts";
  import { lackOf, ownSkill, shareFor } from "./character/learned.svelte.ts";
  import type { Rival, Rivals } from "./compare.server.ts";
  import More from "./More.svelte";
  import { PER_SECOND } from "./facts.ts";
  import { strengthFor } from "./shots.ts";
  import Table from "./Table.svelte";
  import type { TableRow } from "./table.ts";

  interface Props {
    rivals: Rivals;
    /** The item of the page, which stands among the others. */
    address: string;
  }
  /** What else a player could take, each in its best version for the reader's character, and the best of them first. */
  const { rivals, address }: Props = $props();
  const FEW = 6;
  type Shown = Rival["versions"][number] & Pick<Rival, "address" | "look">;
  const exact = ({ numbers }: Rival["versions"][number]) => strengthFor(numbers, shareFor);
  const shown = $derived(
    rivals.list.map(({ versions, ...rival }): Shown => ({
      ...rival,
      ...versions.reduce((best, each) => (exact(each) > exact(best) ? each : best)),
    })),
  );
  const worth = ({ perSecond, numbers: [first] }: Shown) =>
    perSecond === null ? 0 : strengthFor([{ number: perSecond, scale: first!.scale }], shareFor);
  /** The skill that all of them ask for. */
  const shared = $derived(
    shown.every(({ skill }) => skill === shown[0]!.skill) ? shown[0]!.skill : null,
  );
  /** What the best one is, as in the list of all weapons. */
  const isTimed = $derived(shown.some(({ perSecond }) => perSecond !== null));
  const columns = $derived([
    ...(isTimed ? [{ label: PER_SECOND }] : []),
    ...rivals.columns.map((label) => ({ label })),
    { label: "Needs" },
    { label: "Where to get it", isText: true },
  ]);
  const neededOf = ({ skill, minimum }: Shown) =>
    minimum <= 1 ? "No skill" : shared ? `${minimum}` : `${skill} ${minimum}`;
  const rowOf = (rival: Shown): TableRow => {
    const { address: at, name, href, look, slot, numbers, perSecond, way, more } = rival;
    const [first] = numbers;
    const isLack = Boolean(first?.scale && lackOf(first.scale));
    // What the skill is worth stands beside it, or a reader takes a weak number for the last word.
    const learned = first?.scale && isLack ? reached(first.number, first.scale, (one) => shareFor(one, first.scale!.minimum)) : null; // prettier-ignore
    return {
      id: `compare-${at}`,
      name,
      note: slot,
      look: look ?? "",
      href: at === address ? undefined : href,
      cells: [
        ...(isTimed ? [perSecond === null ? "" : reached(perSecond, first!.scale, shareFor)] : []),
        ...rivals.columns.map((_, index) => ({
          text: numbers[index] ? reached(numbers[index].number, numbers[index].scale, shareFor) : "None", // prettier-ignore
          note:
            index === 0 && learned !== null
              ? `${learned} with skill ${first!.scale!.minimum}`
              : null,
        })),
        { text: neededOf(rival), isLack, note: isLack ? ownSkill(first!.scale!) : null },
        { text: way, note: more },
      ],
    };
  };
  const sorted = $derived(
    shown.toSorted(
      (a, b) => worth(b) - worth(a) || exact(b) - exact(a) || a.name.localeCompare(b.name, "en"),
    ),
  );
  const first = $derived(sorted.filter((each, at) => each.address === address || at < FEW));
  const rest = $derived(sorted.filter((each) => !first.includes(each)));
</script>

{#snippet table(list: readonly Shown[])}
  <Table
    title="Name"
    {columns}
    groups={[{ id: "rivals", rows: list.map(rowOf) }]}
    chosen="compare-{address}"
  />
{/snippet}

{@render table(first)}
{#if rest.length > 0}<More count={rest.length} title="{rest.length} more">
    {@render table(rest)}
  </More>{/if}
