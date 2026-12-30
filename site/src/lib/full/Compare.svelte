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
  /** What else a player could take, each in its best version for the reader's character, and the best of them first. */
  const { rivals, address }: Props = $props();
  const FEW = 6;
  type Shown = Rival["versions"][number] & Pick<Rival, "address" | "look">;
  const exact = ({ numbers }: Rival["versions"][number]) =>
    numbers.reduce((sum, { number, scale }) => {
      const { times, plus } = scale ? shareFor(scale) : { times: 1, plus: 0 };
      return sum + number * times + plus;
    }, 0);
  const shown = $derived(
    rivals.list.map(({ versions, ...rival }): Shown => ({
      ...rival,
      ...versions.reduce((best, each) => (exact(each) > exact(best) ? each : best)),
    })),
  );
  /** The skill that all of them ask for. */
  const shared = $derived(
    shown.every(({ skill }) => skill === shown[0]!.skill) ? shown[0]!.skill : null,
  );
  const hasSpeed = $derived(new Set(shown.map(({ speed }) => speed)).size > 1);
  const columns = $derived([
    ...rivals.columns.map((label) => ({ label })),
    ...(hasSpeed ? [{ label: rivals.speedLabel }] : []),
    { label: "Needs" },
    { label: "Where to get it", isText: true },
  ]);
  const neededOf = ({ skill, minimum }: Shown) =>
    minimum <= 1 ? (shared ? "No skill" : (skill ?? "No skill")) : shared ? `${minimum}` : `${skill} ${minimum}`; // prettier-ignore
  const rowOf = (rival: Shown): TableRow => {
    const { address: at, name, href, look, slot, numbers, speed, way, more } = rival;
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
        ...rivals.columns.map((_, index) => ({
          text: numbers[index] ? reached(numbers[index].number, numbers[index].scale, shareFor) : "0", // prettier-ignore
          note:
            index === 0 && learned !== null
              ? `${learned} with skill ${first!.scale!.minimum}`
              : null,
        })),
        ...(hasSpeed ? [speed ?? ""] : []),
        { text: neededOf(rival), isLack },
        { text: way, note: more },
      ],
    };
  };
  const sorted = $derived(
    shown.toSorted((a, b) => exact(b) - exact(a) || a.name.localeCompare(b.name, "en")),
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
