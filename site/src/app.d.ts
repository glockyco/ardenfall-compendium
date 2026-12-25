declare global {
  /** What a reader typed before the page listened, from the search key on. `app.html` keeps it. */
  function takeEarlyKeys(): string;

  namespace App {
    interface PageData {
      /** Where the pictures on the page come from. The footer shows it. */
      credit?: string | undefined;
    }
  }
}

export {};
