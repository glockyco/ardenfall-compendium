<script lang="ts">
  import Shot from "./Shot.svelte";

  const views = [
    { name: "night-nothing", caption: "Without light" },
    { name: "night-torch", caption: "With a torch" },
  ];
</script>

<ul>
  {#each views as { name, caption } (name)}
    <li>
      <Shot
        {name}
        {caption}
        alt="Sinang Hollow at midnight"
        width={1280}
        height={720}
        sizes="(max-width: 40rem) 100vw, 36rem"
      />
    </li>
  {/each}
</ul>

<style>
  ul {
    display: grid;
    grid-template-columns: repeat(auto-fit, minmax(min(20rem, 100%), 1fr));
    gap: var(--space-3);
  }
</style>
