<script lang="ts">
  import Head from "#lib/components/Head.svelte";
  import { game, isDemo, titled } from "#lib/build.ts";
  import EnchantmentList from "#lib/full/EnchantmentList.svelte";
  import { enchantmentsPath } from "#lib/full/enchantments.ts";
  import Opening from "#lib/full/Opening.svelte";
  import Page from "#lib/full/Page.svelte";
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
  <Opening
    pieces={[
      { text: "Some weapons, armor and jewelry are enchanted. You can't " },
      { text: "enchant items", ...(isDemo ? {} : { href: ruleUrl("enchantments") }) },
      { text: " yourself." },
    ]}
  />
  <EnchantmentList enchantments={data.enchantments} purposes={data.purposes} />
  <p>
    If your skill is too low for an item, its enchantments only have {data.below}% of their
    strength.
  </p>
</Page>

<style>
  p {
    max-width: var(--reading);
    margin-top: var(--space-3);
  }
</style>
