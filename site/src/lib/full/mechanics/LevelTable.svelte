<script lang="ts">
  import { character } from "#lib/build.ts";
  import { derivedAt } from "../../../../../pipeline/src/rules/scaling.ts";
  import type { RuleDrawings } from "../gamerules.server.ts";
  import { valueOf } from "../character/learned.svelte.ts";
  import YourCharacter from "../character/YourCharacter.svelte";
  import Tables from "./Tables.svelte";

  /** What each level costs, and what the reader's character has there. */
  const { levels }: { levels: RuleDrawings["levels"] } = $props();
  const SHOWN = ["Health", "Mana", "Carry weight"];
  const rules = SHOWN.map((name) => character.derived.find((each) => each.name === name)!);
  const stats = [...new Set(rules.flatMap(({ attributes }) => attributes))];
  const rows = $derived(
    [undefined, ...levels].map((before, at) => ({
      id: `level-${at + 1}`,
      name: `Level ${at + 1}`,
      cells: [
        before ? before.xp.toLocaleString("en-US") : "",
        ...rules.map((rule) => `${derivedAt(rule, at + 1, valueOf)}`),
      ],
    })),
  );
</script>

<YourCharacter {stats} />
<Tables
  tables={[
    {
      title: "Level",
      columns: ["XP needed", ...SHOWN].map((label) => ({ label })),
      groups: [{ id: "all-levels", rows }],
    },
  ]}
  isShort
/>
