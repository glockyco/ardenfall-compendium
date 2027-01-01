<script lang="ts">
  import { picture } from "#lib/pictures.ts";
  import ListRow from "../ListRow.svelte";
  import Part from "../Part.svelte";
  import Pin from "../Pin.svelte";
  import Rows from "../Rows.svelte";
  import type { ShownScreen } from "../screens.server.ts";
  import Tabs from "../Tabs.svelte";

  /** What a player sees in the game, with a mark at each thing that a rule explains. A tab loads its picture when it opens. */
  const { screens }: { screens: readonly ShownScreen[] } = $props();
  let now = $state<ShownScreen["id"]>("world");
  const screen = $derived(screens.find(({ id }) => id === now)!);
  const wide = $derived(picture(`screen-${now}`));
  const phone = $derived(picture(`screen-${now}-phone`));
</script>

<Part id="screen" title="What you see in the game">
  <div class="screen">
    <Tabs label="Screens" tabs={screens} {now} onChoose={(id) => (now = id)} />
    <div class="picture" style:--high={screen.phoneHeight}>
      {#key now}
        <picture>
          <source
            media="(max-width: 40rem)"
            srcset={phone.srcset}
            sizes="100vw"
            width="1"
            height="1"
          />
          <img
            src={wide.src}
            srcset={wide.srcset}
            sizes="min(100vw, 90rem)"
            width="16"
            height="9"
            alt={screen.alt}
            loading="lazy"
            decoding="async"
          />
        </picture>
      {/key}
      {#each screen.marks as { name, href, at, onPhone }, index (name)}
        <a
          {href}
          aria-label="{index + 1}. {name}"
          data-no-card
          style:--x="{at[0]}%"
          style:--y="{at[1]}%"
          style:--phone-x="{onPhone[0]}%"
          style:--phone-y="{onPhone[1]}%"
        >
          <Pin label={`${index + 1}`} />
        </a>
      {/each}
    </div>
  </div>
  <div data-no-card>
    <Rows>
      {#each screen.marks as { name, href, pieces }, index (name)}
        {#snippet mark()}<Pin label={`${index + 1}`} />{/snippet}
        <ListRow {name} {href} lines={[pieces]} {mark} />
      {/each}
    </Rows>
  </div>
</Part>

<style>
  .screen {
    margin-bottom: var(--space-3);
  }
  .picture {
    position: relative;
    background: var(--ground-deep);
  }
  img {
    display: block;
    width: 100%;
    height: auto;
    aspect-ratio: 16 / 9;
  }
  .picture a {
    position: absolute;
    top: var(--y);
    left: var(--x);
    border-radius: 1rem;
    /* It stands out from a light wall, too. */
    box-shadow: 0 0 0 2px var(--ground-deep);
    translate: -50% -50%;
    text-decoration: none;
  }
  @media (max-width: 40rem) {
    img {
      aspect-ratio: 1 / var(--high);
    }
    .picture a {
      top: var(--phone-y);
      left: var(--phone-x);
    }
  }
</style>
