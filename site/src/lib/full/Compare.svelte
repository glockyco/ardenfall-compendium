<script lang="ts">
  import { reached } from "./character/steps.ts";
  import { lackOf, shareFor } from "./character/learned.svelte.ts";
  import type { Rival, Rivals } from "./compare.server.ts";
  import More from "./More.svelte";
  import Table from "./Table.svelte";
  import type { TableRow } from "./table.ts";

  interface Props {
    rivals: Rivals;
    /** The item of the page, which stands among the others. */
    address: string;
  }
  /** What else a player could take, with the best for the reader's character first. */
  const { rivals, address }: Props = $props();
  const FEW = 6;
  /** The skill that all of them ask for. */
  const shared = $derived(
    rivals.list.every(({ skill }) => skill === rivals.list[0]!.skill)
      ? rivals.list[0]!.skill
      : null,
  );
  const columns = $derived([
    ...rivals.columns.map((label) => ({ label })),
    { label: shared ?? "Needs" },
    { label: "Where to get it", isText: true },
  ]);
  const neededOf = ({ skill, minimum }: Rival) =>
    minimum <= 1 ? (shared ? "None" : (skill ?? "None")) : shared ? `${minimum}` : `${skill} ${minimum}`; // prettier-ignore
  const exact = ({ numbers }: Rival) =>
    numbers.reduce((sum, { number, scale }) => {
      const { times, plus } = scale ? shareFor(scale) : { times: 1, plus: 0 };
      return sum + number * times + plus;
    }, 0);
  const rowOf = (rival: Rival): TableRow => {
    const { address: at, name, look, slot, numbers, way } = rival;
    const scale = numbers[0]?.scale;
    return {
      id: at,
      name,
      note: slot,
      look: look ?? "",
      href: at === address ? undefined : `/items/${at}`,
      cells: [
        ...rivals.columns.map((_, index) =>
          numbers[index] ? reached(numbers[index].number, numbers[index].scale, shareFor) : "0",
        ),
        { text: neededOf(rival), isLack: Boolean(scale && lackOf(scale)) },
        way,
      ],
    };
  };
  const sorted = $derived(
    rivals.list.toSorted((a, b) => exact(b) - exact(a) || a.name.localeCompare(b.name, "en")),
  );
  const first = $derived(sorted.filter((each, at) => each.address === address || at < FEW));
  const rest = $derived(sorted.filter((each) => !first.includes(each)));
</script>

{#snippet table(list: readonly Rival[])}
  <Table
    title="Name"
    {columns}
    groups={[{ id: "rivals", rows: list.map(rowOf) }]}
    chosen={address}
  />
{/snippet}

{@render table(first)}
{#if rest.length > 0}<More title="{rest.length} more">{@render table(rest)}</More>{/if}
