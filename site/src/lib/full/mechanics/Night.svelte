<script lang="ts">
  import { picture } from "#lib/pictures.ts";

  const views = [
    { name: "night-nothing", label: "Without light" },
    { name: "night-torch", label: "With a torch" },
  ].map((view) => ({ ...view, ...picture(view.name) }));
</script>

<ul>
  {#each views as { label, src, srcset } (label)}
    <li>
      <figure>
        <img
          {src}
          {srcset}
          sizes="(max-width: 40rem) 100vw, 36rem"
          width="1280"
          height="720"
          alt="Sinang Hollow at midnight"
          loading="lazy"
        />
        <figcaption>{label}</figcaption>
      </figure>
    </li>
  {/each}
</ul>

<style>
  ul {
    display: grid;
    grid-template-columns: repeat(auto-fit, minmax(min(20rem, 100%), 1fr));
    gap: var(--space-3);
  }
  img {
    width: 100%;
    height: auto;
    clip-path: var(--chipped);
  }
  figcaption {
    margin-top: var(--space-1);
    color: var(--ink-soft);
    font-size: var(--text-small);
  }
</style>
