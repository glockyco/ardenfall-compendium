<script lang="ts">
  import small from "#lib/assets/mark-40.webp";
  import middle from "#lib/assets/mark-80.webp";
  import large from "#lib/assets/mark-120.webp";
</script>

<!-- The mark of the site, always beside its name. `pictures.ts` draws it and the icons in `static`. -->
<img src={small} srcset="{middle} 2x, {large} 3x" alt="" width="40" height="40" />

<style>
  img {
    display: block;
    width: 2.5rem;
    height: 2.5rem;
  }
</style>
