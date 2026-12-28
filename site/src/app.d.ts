declare global {
  /** What a reader typed before the page listened, from the search key on. `app.html` keeps it. */
  function takeEarlyKeys(): string;

  namespace App {
    interface PageState {
      /** Whether the map lies over the whole page, as after "Show on the map" on a phone. */
      isMapOver?: boolean;
      /** How many steps back the world map lies, for a reader who went from there into an interior. */
      fromWorld?: number;
    }
    interface PageData {
      /** What the header shows, on every page of the site. */
      menu?: import("#lib/menu.ts").MenuParts;
      /** The picture that a chat shows beside a link to the page, when the page has one of its own. */
      preview?: { src: string; alt: string };
    }
  }
}

export {};
