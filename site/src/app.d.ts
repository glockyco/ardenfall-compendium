declare global {
  /** What a reader typed before the page listened, from the search key on. `app.html` keeps it. */
  function takeEarlyKeys(): string;

  namespace App {
    interface PageState {
      /** Whether the map lies over the whole page, as after "Show on the map" on a phone. */
      isMapOver?: boolean;
    }
    interface PageData {
      /** Where the pictures on the page come from. The footer shows it. */
      credit?: string | undefined;
    }
  }
}

export {};
