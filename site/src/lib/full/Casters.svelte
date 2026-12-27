<script lang="ts">
  import { lackOf, shareFor } from "./character/learned.svelte.ts";
  import type { Caster } from "./spells.server.ts";
  import Table from "./Table.svelte";
  import type { TableRow } from "./table.ts";
  import { scaleOf, strengthOf } from "./versions.ts";

  interface Props {
    list: readonly Caster[];
  }
  /** Everything that casts one spell, for the reader's character. */
  const { list }: Props = $props();
  /** Some spells have no number at all, and then all of them do the same. */
  const hasEffect = $derived(list.some(({ casts }) => strengthOf(casts, shareFor).text !== ""));
  const rowOf = ({ id, name, href, look, casts, mana, skill, way }: Caster): TableRow => {
    const scale = scaleOf(casts);
    return {
      id,
      name,
      look: look ?? "",
      href: href ?? undefined,
      cells: [
        ...(hasEffect ? [strengthOf(casts, shareFor).text] : []),
        mana.uses ? `${mana.needed} (${mana.uses})` : `${mana.needed}`,
        { text: skill === null ? "None" : `${skill}`, isLack: Boolean(scale && lackOf(scale)) },
        { text: way },
      ],
    };
  };
</script>

<Table
  title="Name"
  columns={[
    ...(hasEffect ? [{ label: "Effect", isText: true }] : []),
    { label: "Mana" },
    { label: "Skill" },
    { label: "Where to get it", isText: true },
  ]}
  groups={[{ id: "casters", rows: list.map(rowOf) }]}
  chosen={list.find(({ href }) => href === null)?.id}
/>
