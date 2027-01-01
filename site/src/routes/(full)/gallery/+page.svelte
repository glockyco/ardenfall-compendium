<script lang="ts">
  import GalleryPage from "#lib/full/GalleryPage.svelte";

  const { data } = $props();
</script>

<GalleryPage {data} />
