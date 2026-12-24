<!-- The site's own name, set in its display typeface. The game's logo belongs to the studio, so it
     stays off the site. It belongs inside the h1 of home. -->
<span class="lockup">
  <span class="game">Ardenfall</span>
  <span class="site">Compendium</span>
</span>

<style>
  .lockup {
    display: block;
    container-type: inline-size;
    width: 100%;
    font-family: var(--display);
    line-height: 0.88;
    white-space: nowrap;
    text-shadow: 0 0.04em 0.3em rgb(34 12 16 / 55%);
  }
  .lockup > span {
    display: block;
  }
  /* The first letters of both lines stand over the edge of the text below. */
  .game {
    margin-left: 0.025em;
    font-size: 23cqi;
  }
  /* It ends before the tail of the f above, so it can stand close under the first line. */
  .site {
    margin-top: 0.08em;
    color: #ffc9a0;
    font-size: 10.4cqi;
  }
</style>
