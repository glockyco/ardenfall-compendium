<script lang="ts">
  import type { Greeting } from "./glossary.server.ts";

  /** A whole line of words that the site explains, each with what it means, and who says it. */
  const {
    greeting,
    isOnPicture = false,
  }: {
    greeting: Greeting;
    /** Whether it stands before a view that shows who says it. */
    isOnPicture?: boolean;
  } = $props();
  /** The comma or the full stop that belongs to a word of the greeting. */
  const after = (at: number) => {
    const next = greeting.words[at + 1];
    return next && !next.href ? next.text.trimEnd() : "";
  };
</script>

<div class="greeting">
  {#if greeting.figure && !isOnPicture}
    <div class="figure sun">
      <img
        src={greeting.figure.src}
        srcset={greeting.figure.srcset}
        sizes="(max-width: 40rem) 8rem, 15rem"
        alt=""
      />
    </div>
  {/if}
  <div>
    <blockquote>
      {#each greeting.words as { text, meaning, href }, at (at)}
        {#if href}<a {href}>{text}{after(at)}<small>{meaning}</small></a>{/if}
      {/each}
    </blockquote>
    <p class="by"><a href={greeting.by.href}>{greeting.by.name}</a></p>
  </div>
</div>

<style>
  .greeting {
    display: flex;
    align-items: center;
    gap: var(--space-4);
    margin: 0;
  }
  .figure {
    --sun: var(--sun-person);
    position: relative;
    flex: none;
    width: clamp(8rem, 20vw, 15rem);
    aspect-ratio: 1 / 1.1;
    overflow: hidden;
    border-radius: 0 0 999px 999px;
  }
  .figure::before {
    bottom: 0;
    left: 0;
    width: 100%;
  }
  .figure img {
    position: relative;
    width: 100%;
    height: 100%;
    object-fit: contain;
    object-position: 50% 100%;
    scale: 1.1;
    transform-origin: 50% 100%;
  }
  /* Beside something else, the longest word needs the room. */
  @media (min-width: 62.01rem) {
    .figure {
      width: clamp(8rem, 14vw, 15rem);
    }
  }
  /* The same on a narrow phone. */
  @media (max-width: 22.5rem) {
    .greeting {
      gap: var(--space-3);
    }
    .figure {
      width: 7rem;
    }
  }
  /* Each word stands above what it means, as in a textbook. */
  .greeting blockquote {
    display: flex;
    flex-wrap: wrap;
    gap: var(--space-2) var(--space-4);
    margin: 0;
  }
  /* As the game colors the words that it explains. */
  blockquote > a {
    color: var(--tone-plant);
    font: var(--font-poster);
    text-decoration: none;
  }
  blockquote > a:hover {
    color: var(--beam);
  }
  blockquote > a small {
    display: block;
    margin-top: var(--space-1);
    color: var(--ink);
    font: var(--font-text);
  }
  .by {
    margin-top: var(--space-3);
    font: var(--font-small);
  }
</style>
