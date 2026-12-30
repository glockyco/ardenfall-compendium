<script lang="ts">
  import EnchantmentsPage from "#lib/full/EnchantmentsPage.svelte";

  const { data } = $props();
</script>

<EnchantmentsPage {...data} />
