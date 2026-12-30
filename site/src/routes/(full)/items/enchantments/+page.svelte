<script lang="ts">
  import Head from "#lib/components/Head.svelte";
  import { game, isDemo, titled } from "#lib/build.ts";
  import EnchantmentList from "#lib/full/EnchantmentList.svelte";
  import { enchantmentsPath } from "#lib/full/enchantments.ts";
  import Page from "#lib/full/Page.svelte";
  import Pieces from "#lib/full/Pieces.svelte";
  import { ruleUrl } from "#lib/full/statlinks.ts";
  import Title from "#lib/full/Title.svelte";

  const { data } = $props();
</script>

<Head
  title={titled("Enchantments")}
  description="All {data.enchantments
    .length} enchantments in {game}: what they do, how strong they are and which items have them."
  path={enchantmentsPath}
/>

<Page>
  <Title name="Enchantments" />
  <p>
    <Pieces
      pieces={[
        { text: "You can't " },
        { text: "enchant items", ...(isDemo ? {} : { href: ruleUrl("enchantments") }) },
        {
          text: ` yourself. If your skill is too low for an item, its enchantments only have ${data.below}% of their strength.`,
        },
      ]}
    />
  </p>
  <EnchantmentList enchantments={data.enchantments} />
</Page>

<style>
  p {
    max-width: var(--reading);
    margin-top: var(--space-3);
  }
</style>
